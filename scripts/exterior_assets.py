"""Fetch and pack CC0 exterior assets (sky, bark, leaf sprigs, dappled shadow).

Sources (all CC0 1.0):
  - Poly Haven: kloofendal_48d_partly_cloudy_puresky (tonemapped equirectangular)
  - ambientCG: Bark007 (1K-JPG, Color + NormalGL)
  - ambientCG: LeafSet015 (1K-PNG, Color + Opacity + NormalGL) — fallback args supported

Outputs (all .webp, zero .png so cold-load PNG check stays clean):
  - public/exterior/sky-day.webp        (2048x1024 RGB)
  - public/exterior/bark-color.webp     (512x512 RGB, tiled seamlessly)
  - public/exterior/bark-normal.webp    (512x512 RGB, OpenGL +Y normal)
  - public/exterior/leaves-color.webp   (1024x1024 RGBA, 2x2 sprig atlas, RGB-dilated)
  - public/exterior/leaves-normal.webp  (512x512 RGB, 2x2 sprig atlas, rotated OpenGL normals)
  - public/exterior/dappled-shadow.webp (512x512 RGBA, soft canopy shadow mask)
"""
import argparse
import io
import json
import math
import zipfile
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "exterior"
CACHE = Path("/tmp/exterior-cache")
UA = "WorkingMacroMuseum-AssetFetcher/1.0 (+https://museum.workingmacro.org)"


def fetch_bytes(url: str, cache_name: str | None = None) -> bytes:
    if cache_name:
        CACHE.mkdir(parents=True, exist_ok=True)
        cached = CACHE / cache_name
        if cached.exists() and cached.stat().st_size > 1000:
            print(f"  [cache] {cached}")
            return cached.read_bytes()
    print(f"  [fetch] {url}")
    req = Request(url, headers={"User-Agent": UA})
    with urlopen(req, timeout=120) as resp:
        data = resp.read()
    if cache_name:
        (CACHE / cache_name).write_bytes(data)
    return data


def build_sky(sky_id: str) -> dict:
    info = json.loads(
        fetch_bytes(f"https://api.polyhaven.com/files/{sky_id}", f"{sky_id}.json")
    )
    if "tonemapped" in info and "url" in info["tonemapped"]:
        sky_url = info["tonemapped"]["url"]
        ext = Path(sky_url).suffix or ".jpg"
    elif "hdri" in info and "2k" in info["hdri"] and "hdr" in info["hdri"]["2k"]:
        sky_url = info["hdri"]["2k"]["hdr"]["url"]
        ext = ".hdr"
    else:
        raise RuntimeError(f"No usable URL in Poly Haven response keys: {list(info.keys())}")

    raw = fetch_bytes(sky_url, f"{sky_id}{ext}")
    if ext == ".hdr":
        raise RuntimeError("HDR decoding without OpenEXR/imageio is not implemented; pick a sky with tonemapped.")
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    img = img.resize((2048, 1024), Image.Resampling.LANCZOS)

    arr = np.asarray(img, dtype=np.float32)
    # Find the brightest sun region in the upper hemisphere (rows 40..470)
    upper = arr[40:470, :, :]
    lum = 0.2126 * upper[:, :, 0] + 0.7152 * upper[:, :, 1] + 0.0722 * upper[:, :, 2]
    # Smooth slightly so a single cloud highlight doesn't beat the sun disc
    lum_smooth = ndimage.gaussian_filter(lum, sigma=6)
    max_y, max_x = np.unravel_index(np.argmax(lum_smooth), lum_smooth.shape)
    sun_u = max_x / img.width
    sun_v = (max_y + 40) / img.height
    sun_phi = sun_u * 2.0 * math.pi  # equirectangular azimuth in [0, 2pi)

    out_path = OUT / "sky-day.webp"
    img.save(out_path, "WEBP", quality=84, method=6)
    print(
        f"  -> {out_path.relative_to(ROOT)} ({out_path.stat().st_size:,} B) "
        f"sun peak at u={sun_u:.4f}, v={sun_v:.4f} (phi={sun_phi:.4f} rad)"
    )
    return {"sky_id": sky_id, "sun_u": round(sun_u, 4), "sun_v": round(sun_v, 4), "sun_phi": round(sun_phi, 4)}


def find_zip_member(zf: zipfile.ZipFile, keywords: list[str], exclude: list[str] = ()) -> str:
    for name in zf.namelist():
        low = name.lower()
        if not (low.endswith(".jpg") or low.endswith(".png")):
            continue
        if all(k.lower() in low for k in keywords) and not any(e.lower() in low for e in exclude):
            return name
    raise KeyError(f"Could not match {keywords} in {zf.namelist()}")


def build_bark(bark_id: str) -> None:
    url = f"https://ambientcg.com/get?file={bark_id}_1K-JPG.zip"
    zbytes = fetch_bytes(url, f"{bark_id}_1K-JPG.zip")
    with zipfile.ZipFile(io.BytesIO(zbytes)) as zf:
        print(f"  {bark_id} zip entries: {zf.namelist()}")
        color_name = find_zip_member(zf, ["color"])
        normal_name = find_zip_member(zf, ["normalgl"], exclude=["normaldx"])
        color = Image.open(io.BytesIO(zf.read(color_name))).convert("RGB")
        normal = Image.open(io.BytesIO(zf.read(normal_name))).convert("RGB")

    # Keep bark ridges isotropic at native 512x512 and wrap vertically via RepeatWrapping
    # (saves half the bytes with zero detail loss vs stacking 2x vertically).
    c_out = color.resize((512, 512), Image.Resampling.LANCZOS)
    n_out = normal.resize((512, 512), Image.Resampling.LANCZOS)

    # Darken slightly and warm away excess moss-green so bark reads as rich warm
    # brown-gray linden bark against honed travertine and bronze.
    carr = np.asarray(c_out, dtype=np.float32)
    lum = 0.299 * carr[:, :, 0] + 0.587 * carr[:, :, 1] + 0.114 * carr[:, :, 2]
    carr = np.stack([
        lum * 0.82 + (carr[:, :, 0] - lum) * 0.55 + 14.0,
        lum * 0.74 + (carr[:, :, 1] - lum) * 0.38 + 6.0,
        lum * 0.64 + (carr[:, :, 2] - lum) * 0.45 - 2.0,
    ], axis=-1)
    c_out = Image.fromarray(np.clip(carr, 0, 255).astype(np.uint8))

    cp = OUT / "bark-color.webp"
    np_path = OUT / "bark-normal.webp"
    c_out.save(cp, "WEBP", quality=78, method=6)
    n_out.save(np_path, "WEBP", quality=86, method=6)
    print(f"  -> {cp.relative_to(ROOT)} ({cp.stat().st_size:,} B)")
    print(f"  -> {np_path.relative_to(ROOT)} ({np_path.stat().st_size:,} B)")


def rgb_to_hsv_np(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    diff = mx - mn
    h = np.zeros_like(mx)
    mask = diff > 1e-6
    rm = mask & (mx == r)
    gm = mask & (mx == g)
    bm = mask & (mx == b)
    h[rm] = ((g[rm] - b[rm]) / diff[rm]) % 6.0
    h[gm] = (b[gm] - r[gm]) / diff[gm] + 2.0
    h[bm] = (r[bm] - g[bm]) / diff[bm] + 4.0
    h /= 6.0
    s = np.where(mx > 1e-6, diff / np.maximum(mx, 1e-6), 0.0)
    return h, s, mx


def hsv_to_rgb_np(h: np.ndarray, s: np.ndarray, v: np.ndarray) -> np.ndarray:
    h6 = (h % 1.0) * 6.0
    i = np.floor(h6).astype(np.int32) % 6
    f = h6 - np.floor(h6)
    p = v * (1.0 - s)
    q = v * (1.0 - f * s)
    t = v * (1.0 - (1.0 - f) * s)
    out = np.zeros((*h.shape, 3), dtype=np.float32)
    for k, (rr, gg, bb) in enumerate(
        [(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)]
    ):
        m = i == k
        out[:, :, 0] = np.where(m, rr, out[:, :, 0])
        out[:, :, 1] = np.where(m, gg, out[:, :, 1])
        out[:, :, 2] = np.where(m, bb, out[:, :, 2])
    return out


def recolor_summer_green(rgb_u8: np.ndarray, alpha_u8: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """Keep photographic leaf veining while nudging hues into healthy summer linden green."""
    rgb = rgb_u8.astype(np.float32) / 255.0
    opaque = alpha_u8 > 128
    if opaque.sum() < 50:
        return rgb_u8
    h, s, v = rgb_to_hsv_np(rgb)
    mean_h = float(np.median(h[opaque]))
    # Warm summer linden green sits around hue 0.21..0.255 (76..92 deg)
    target_h = rng.uniform(0.215, 0.255)
    # Shift hue into natural sunlit green while keeping organic leaf-to-leaf variation
    if mean_h < 0.18 or mean_h > 0.34:
        h = (h + (target_h - mean_h)) % 1.0
        # Compress hue spread slightly so dark-reddish leaf veins don't turn blue-mint
        dh_rel = ((h - target_h + 0.5) % 1.0) - 0.5
        h = (target_h + dh_rel * 0.42) % 1.0
        s = np.clip(s * 0.88 + 0.10, 0.26, 0.68)
    else:
        dh = target_h - mean_h
        h = (h + dh * 0.55) % 1.0
        s = np.clip(s * rng.uniform(0.90, 1.08), 0.26, 0.68)
    v = np.clip(v * rng.uniform(0.82, 1.02), 0.08, 0.78)
    return np.clip(hsv_to_rgb_np(h, s, v) * 255.0, 0, 255).astype(np.uint8)


def rotate_normal_patch(norm_rgb_u8: np.ndarray, angle_deg: float, flip_x: bool) -> np.ndarray:
    """Rotate OpenGL (+Y up) tangent-space normal vectors to match image flip & CCW rotation."""
    n = norm_rgb_u8.astype(np.float32) / 255.0 * 2.0 - 1.0
    if flip_x:
        n = n[:, ::-1, :].copy()
        n[:, :, 0] = -n[:, :, 0]
    rad = math.radians(angle_deg)
    c, s = math.cos(rad), math.sin(rad)
    nx = n[:, :, 0] * c - n[:, :, 1] * s
    ny = n[:, :, 0] * s + n[:, :, 1] * c
    nz = np.maximum(n[:, :, 2], 0.05)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_rot = np.stack([nx * inv_len, ny * inv_len, nz * inv_len], axis=-1)
    n_u8 = np.clip((n_rot * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    pil_n = Image.fromarray(n_u8, "RGB")
    if flip_x:
        pass  # already flipped above
    return np.asarray(
        pil_n.rotate(angle_deg, resample=Image.Resampling.BILINEAR, expand=True, fillcolor=(128, 128, 255))
    )


def dilate_rgb(rgba_u8: np.ndarray) -> np.ndarray:
    """Fill every transparent pixel with RGB of the nearest opaque leaf pixel to prevent mip fringes."""
    out = rgba_u8.copy()
    alpha = out[:, :, 3]
    mask = alpha > 40
    if not np.any(mask) or np.all(mask):
        return out
    _, indices = ndimage.distance_transform_edt(~mask, return_indices=True)
    for c in range(3):
        ch = out[:, :, c]
        out[:, :, c] = np.where(mask, ch, ch[indices[0], indices[1]])
    return out


def extract_leaves(color_rgba: np.ndarray, normal_rgb: np.ndarray) -> list[dict]:
    alpha = color_rgba[:, :, 3]
    binary = alpha > 90
    labeled, count = ndimage.label(binary)
    slices = ndimage.find_objects(labeled)
    leaves = []
    min_area = 2400
    for idx in range(1, count + 1):
        sl = slices[idx - 1]
        if sl is None:
            continue
        ys, xs = sl
        area = int((labeled[ys, xs] == idx).sum())
        h = ys.stop - ys.start
        w = xs.stop - xs.start
        if area < min_area or h < 48 or w < 36:
            continue
        pad = 6
        y0 = max(0, ys.start - pad)
        y1 = min(color_rgba.shape[0], ys.stop + pad)
        x0 = max(0, xs.start - pad)
        x1 = min(color_rgba.shape[1], xs.stop + pad)
        sub_mask = (labeled[y0:y1, x0:x1] == idx)
        c_patch = color_rgba[y0:y1, x0:x1].copy()
        c_patch[:, :, 3] = np.where(sub_mask, c_patch[:, :, 3], 0)
        n_patch = normal_rgb[y0:y1, x0:x1].copy()
        n_patch = np.where(sub_mask[:, :, None], n_patch, np.array([128, 128, 255], dtype=np.uint8))
        # Determine natural stem->tip orientation using alpha moments (heavier base or longer axis)
        # Keep leaves pointing roughly UP (+Y in OpenGL = -Y in image coords)
        leaves.append({"color": c_patch, "normal": n_patch, "area": area, "w": x1 - x0, "h": y1 - y0})
    leaves.sort(key=lambda d: -d["area"])
    return leaves


def paste_leaf(
    dst_color: np.ndarray,
    dst_normal: np.ndarray,
    leaf: dict,
    cx: float,
    cy: float,
    target_h: float,
    angle_deg: float,
    flip_x: bool,
    rng: np.random.Generator,
) -> None:
    scale = target_h / max(leaf["h"], 1)
    nw = max(8, int(round(leaf["w"] * scale)))
    nh = max(8, int(round(leaf["h"] * scale)))
    c_arr = leaf["color"].copy()
    c_arr[:, :, :3] = recolor_summer_green(c_arr[:, :, :3], c_arr[:, :, 3], rng)
    c_img = Image.fromarray(c_arr, "RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
    if flip_x:
        c_img = c_img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    c_rot = np.asarray(
        c_img.rotate(angle_deg, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=(0, 0, 0, 0))
    )

    n_img = Image.fromarray(leaf["normal"], "RGB").resize((nw, nh), Image.Resampling.LANCZOS)
    n_rot = rotate_normal_patch(np.asarray(n_img), angle_deg, flip_x)

    rh, rw = c_rot.shape[:2]
    H, W = dst_color.shape[:2]
    x0 = int(round(cx - rw / 2))
    y0 = int(round(cy - rh / 2))
    sx0 = max(0, -x0)
    sy0 = max(0, -y0)
    dx0 = max(0, x0)
    dy0 = max(0, y0)
    sx1 = min(rw, W - x0)
    sy1 = min(rh, H - y0)
    if sx1 <= sx0 or sy1 <= sy0:
        return
    dx1 = dx0 + (sx1 - sx0)
    dy1 = dy0 + (sy1 - sy0)

    src_c = c_rot[sy0:sy1, sx0:sx1].astype(np.float32)
    src_a = src_c[:, :, 3:4] / 255.0
    dst_slice = dst_color[dy0:dy1, dx0:dx1].astype(np.float32)
    dst_a = dst_slice[:, :, 3:4] / 255.0
    out_a = src_a + dst_a * (1.0 - src_a)
    safe_a = np.maximum(out_a, 1e-5)
    out_rgb = (src_c[:, :, :3] * src_a + dst_slice[:, :, :3] * dst_a * (1.0 - src_a)) / safe_a
    dst_color[dy0:dy1, dx0:dx1, :3] = np.clip(out_rgb, 0, 255).astype(np.uint8)
    dst_color[dy0:dy1, dx0:dx1, 3:4] = np.clip(out_a * 255.0, 0, 255).astype(np.uint8)

    n_mask = src_a[:, :, 0] > 0.45
    dst_n = dst_normal[dy0:dy1, dx0:dx1]
    src_n = n_rot[sy0:sy1, sx0:sx1]
    dst_normal[dy0:dy1, dx0:dx1] = np.where(n_mask[:, :, None], src_n, dst_n)


def build_leaves(leaf_id: str) -> list[np.ndarray]:
    url = f"https://ambientcg.com/get?file={leaf_id}_1K-PNG.zip"
    zbytes = fetch_bytes(url, f"{leaf_id}_1K-PNG.zip")
    with zipfile.ZipFile(io.BytesIO(zbytes)) as zf:
        print(f"  {leaf_id} zip entries: {zf.namelist()}")
        color_name = find_zip_member(zf, ["color"])
        normal_name = find_zip_member(zf, ["normalgl"], exclude=["normaldx"])
        color_img = Image.open(io.BytesIO(zf.read(color_name))).convert("RGBA")
        normal_img = Image.open(io.BytesIO(zf.read(normal_name))).convert("RGB")
        try:
            op_name = find_zip_member(zf, ["opacity"])
            op_img = Image.open(io.BytesIO(zf.read(op_name))).convert("L")
            color_img.putalpha(op_img)
        except KeyError:
            pass

    color_np = np.asarray(color_img)
    normal_np = np.asarray(normal_img)
    leaves = extract_leaves(color_np, normal_np)
    # Prefer clean single leaves over overlapping clusters so no baked shadow blobs repeat
    single_leaves = [lf for lf in leaves if 0.55 <= lf["w"] / max(lf["h"], 1) <= 0.88]
    if len(single_leaves) >= 3:
        leaves = single_leaves
    print(f"  using {len(leaves)} clean leaves from {leaf_id}")
    if len(leaves) < 3:
        raise RuntimeError(f"Too few leaves ({len(leaves)}) segmented from {leaf_id}")

    # Save raw sheet thumbnail for quick inspection
    sheet_path = CACHE / f"{leaf_id}_sheet.png"
    if not sheet_path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        color_img.resize((512, 512), Image.Resampling.LANCZOS).save(sheet_path)

    atlas_c = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    atlas_n = Image.new("RGB", (1024, 1024), (128, 128, 255))
    rng = np.random.default_rng(1941)
    sprig_alphas = []

    # Build 4 distinct 512x512 multi-leaf linden sprigs
    for q in range(4):
        qx, qy = (q % 2) * 512, (q // 2) * 512
        tile_c_img = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
        draw = ImageDraw.Draw(tile_c_img)

        # Organic curving central twig from bottom (base of sprig) to top
        curve = rng.uniform(-26, 26)
        stem_pts = []
        for s in range(13):
            t = s / 12.0
            sx = 256 + curve * math.sin(t * math.pi) + rng.uniform(-3, 3)
            sy = 492 - t * 392
            stem_pts.append((sx, sy))
        for s in range(len(stem_pts) - 1):
            w = max(2, int(round(10 * (1.0 - s / 13.0) + 2)))
            draw.line([stem_pts[s], stem_pts[s + 1]], fill=(84, 68, 44, 255), width=w)

        # Lateral petioles
        petioles = []
        for s in range(1, 11):
            side = -1 if (s + q) % 2 == 0 else 1
            t = s / 11.0
            bx, by = stem_pts[s]
            reach = rng.uniform(52, 118) * (1.0 - 0.48 * t * t)
            ang = math.radians(side * rng.uniform(34, 68) - 90)
            px = bx + math.cos(ang) * reach
            py = by + math.sin(ang) * reach
            draw.line([(bx, by), (px, py)], fill=(86, 78, 46, 255), width=max(2, int(5 - 2 * t)))
            petioles.append((px, py, side, t))

        tile_c = np.asarray(tile_c_img).copy()
        tile_n = np.full((512, 512, 3), [128, 128, 255], dtype=np.uint8)

        # Paste back/lower leaves first, upper/front leaves last
        for px, py, side, t in petioles:
            leaf = leaves[int(rng.integers(0, min(len(leaves), 14)))]
            target_h = rng.uniform(118, 168) * (1.06 - 0.25 * t)
            # Rotate leaf outward along petiole direction
            angle = -side * rng.uniform(22, 68) + rng.uniform(-12, 12)
            flip_x = bool(rng.integers(0, 2))
            # Offset leaf slightly outward from petiole tip so twig shows naturally
            rad = math.radians(-angle - 90)
            lx = px + math.cos(rad) * target_h * 0.28
            ly = py + math.sin(rad) * target_h * 0.28
            paste_leaf(tile_c, tile_n, leaf, lx, ly, target_h, angle, flip_x, rng)

        # Extra interior filler leaves so crowns read lush without solid blobs
        for _ in range(3):
            leaf = leaves[int(rng.integers(0, min(len(leaves), 14)))]
            s_idx = int(rng.integers(3, 9))
            bx, by = stem_pts[s_idx]
            side = -1 if rng.random() < 0.5 else 1
            paste_leaf(
                tile_c,
                tile_n,
                leaf,
                bx + side * rng.uniform(18, 52),
                by + rng.uniform(-22, 22),
                rng.uniform(96, 136),
                -side * rng.uniform(10, 46),
                bool(rng.integers(0, 2)),
                rng,
            )

        # Terminal tip leaf
        tx, ty = stem_pts[-1]
        paste_leaf(
            tile_c,
            tile_n,
            leaves[int(rng.integers(0, min(len(leaves), 10)))],
            tx + rng.uniform(-10, 10),
            ty - 24,
            rng.uniform(112, 140),
            rng.uniform(-18, 18),
            bool(rng.integers(0, 2)),
            rng,
        )

        # Keep clean transparent margin inside quadrant so atlas tiles never bleed
        tile_c[:6, :, 3] = 0
        tile_c[-6:, :, 3] = 0
        tile_c[:, :6, 3] = 0
        tile_c[:, -6:, 3] = 0
        sprig_alphas.append(tile_c[:, :, 3].copy())

        # Dilate RGB into transparent pixels to avoid mipmap halos
        tile_c_dilated = dilate_rgb(tile_c)
        atlas_c.paste(Image.fromarray(tile_c_dilated, "RGBA"), (qx, qy))
        atlas_n.paste(Image.fromarray(tile_n, "RGB"), (qx, qy))

    atlas_n_small = atlas_n.resize((512, 512), Image.Resampling.LANCZOS)
    # Re-normalize normal map after resize
    nn = np.asarray(atlas_n_small, dtype=np.float32) / 255.0 * 2.0 - 1.0
    nn_len = np.maximum(np.sqrt(np.sum(nn * nn, axis=-1, keepdims=True)), 1e-5)
    nn_u8 = np.clip((nn / nn_len * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    atlas_n_small = Image.fromarray(nn_u8, "RGB")

    cp = OUT / "leaves-color.webp"
    np_path = OUT / "leaves-normal.webp"
    atlas_c.save(cp, "WEBP", quality=86, method=6)
    atlas_n_small.save(np_path, "WEBP", quality=92, method=6)
    print(f"  -> {cp.relative_to(ROOT)} ({cp.stat().st_size:,} B)")
    print(f"  -> {np_path.relative_to(ROOT)} ({np_path.stat().st_size:,} B)")
    return sprig_alphas


def build_dappled_shadow(sprig_alphas: list[np.ndarray]) -> None:
    size = 512
    canvas = Image.new("L", (size, size), 0)
    rng = np.random.default_rng(2026)

    for i in range(28):
        ang = rng.uniform(0, 2 * math.pi)
        # Organic irregular cluster distribution leaving airy sky-light holes
        r = (rng.random() ** 0.65) * 145
        cx = 256 + math.cos(ang) * r
        cy = 256 + math.sin(ang) * r
        s_img = Image.fromarray(sprig_alphas[i % len(sprig_alphas)], "L")
        sc = rng.uniform(0.24, 0.40)
        s_img = s_img.resize((int(512 * sc), int(512 * sc)), Image.Resampling.BILINEAR)
        s_img = s_img.rotate(rng.uniform(0, 360), resample=Image.Resampling.BILINEAR, expand=True)
        # Combine softly via max/screen so overlapping leaves deepen shadow gently
        px = int(cx - s_img.width / 2)
        py = int(cy - s_img.height / 2)
        layer = Image.new("L", (size, size), 0)
        layer.paste(s_img, (px, py))
        la = np.asarray(layer, dtype=np.float32) * 0.46
        ca = np.asarray(canvas, dtype=np.float32)
        canvas = Image.fromarray(np.clip(ca + la * (1.0 - ca / 255.0), 0, 255).astype(np.uint8))

    canvas = canvas.filter(ImageFilter.GaussianBlur(radius=4.5))
    arr = np.asarray(canvas, dtype=np.float32)
    yy, xx = np.mgrid[0:size, 0:size]
    dist = np.hypot(xx - 256.0, yy - 256.0) / 256.0
    # Smooth radial fade to zero before border
    fade = np.clip((0.94 - dist) / 0.28, 0.0, 1.0)
    fade = fade * fade * (3.0 - 2.0 * fade)
    alpha = np.clip(arr * fade * 0.92, 0, 255).astype(np.uint8)

    # Dark cool-olive shadow tint with alpha mask
    rgba = np.zeros((size, size, 4), dtype=np.uint8)
    rgba[:, :, 0] = 28
    rgba[:, :, 1] = 24
    rgba[:, :, 2] = 18
    rgba[:, :, 3] = alpha
    out_path = OUT / "dappled-shadow.webp"
    Image.fromarray(rgba, "RGBA").save(out_path, "WEBP", quality=85, method=6)
    print(f"  -> {out_path.relative_to(ROOT)} ({out_path.stat().st_size:,} B)")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sky", default="kloofendal_48d_partly_cloudy_puresky")
    parser.add_argument("--bark", default="Bark007")
    parser.add_argument("--leaf", default="LeafSet015")
    args = parser.parse_args()

    OUT.mkdir(parents=True, exist_ok=True)
    print("Building sky...")
    sky_meta = build_sky(args.sky)
    print("Building bark...")
    build_bark(args.bark)
    print("Building leaves...")
    alphas = build_leaves(args.leaf)
    print("Building dappled shadow...")
    build_dappled_shadow(alphas)

    total = sum(p.stat().st_size for p in OUT.glob("*.webp"))
    print(f"\nDone. Total public/exterior/*.webp = {total:,} bytes ({total/1024:.1f} KB)")
    print("Sky metadata:", json.dumps(sky_meta))


if __name__ == "__main__":
    main()
