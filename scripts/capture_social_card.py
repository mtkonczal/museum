"""Capture a museum hero view and composite the 1200x630 social card."""
import argparse
import base64
import os
import signal
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SCRATCH = Path(
    "/Users/mtkonczal/.gemini/antigravity/brain/96f1ec76-a864-4105-9afa-ef640036809a/scratch/social-candidates"
)
OUTPUT = ROOT / "public" / "social-card.jpg"

# World poses for each scene. GDP (turn=2, origin x=10, z=-14) transforms
# local [0.25, 1.72, 4.6] -> [9.75, 1.72, -18.6], looking at [0.45, 6.3, 25] -> [9.55, 6.3, -39.0].
GDP_POSE = ([9.75, 1.72, -18.6], [9.55, 6.3, -39.0])
COURT_POSE = ([0, 1.85, 8.8], [0, 2.35, -14])

CANDIDATES = {
    "court-center": COURT_POSE,
    "court-diagonal": ([11.5, 1.95, 8.8], [-7.5, 2.35, -9.5]),
    "court-stones": ([-6.2, 1.85, 9.2], [4.5, 2.35, -12]),
}

CARD_HTML = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }
      html,
      body {
        width: 1200px;
        height: 630px;
        overflow: hidden;
        background: #ffffff;
        -webkit-font-smoothing: antialiased;
      }
      .card {
        width: 1200px;
        height: 630px;
        display: flex;
        flex-direction: column;
        background: #ffffff;
      }
      .hero {
        width: 1200px;
        height: 536px;
        display: block;
        object-fit: cover;
      }
      .rule {
        width: 1200px;
        height: 3px;
        background: #0f5c66;
        flex-shrink: 0;
      }
      .strip {
        width: 1200px;
        height: 91px;
        padding: 0 36px;
        background: #ffffff;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-shrink: 0;
      }
      .titles {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      h1 {
        font-family: Georgia, serif;
        font-size: 30px;
        font-weight: 600;
        line-height: 1.15;
        color: #16191d;
      }
      p {
        font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
        font-size: 16px;
        font-weight: 400;
        line-height: 1.25;
        color: #4e5c5e;
      }
      .domain {
        font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
        font-size: 15px;
        font-weight: 500;
        line-height: 1.2;
        color: #0f5c66;
        white-space: nowrap;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <img class="hero" src="__HERO_SRC__" alt="__HERO_ALT__" />
      <div class="rule"></div>
      <div class="strip">
        <div class="titles">
          <h1>Working Macro Museum</h1>
          <p>Interactive 3D museum of U.S. macroeconomic data</p>
        </div>
        <span class="domain">museum.workingmacro.org</span>
      </div>
    </main>
  </body>
</html>
"""


def server_ready(url: str) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=1) as resp:
            return resp.status == 200
    except Exception:
        return False


def ensure_vite(port: int = 5173):
    url = f"http://localhost:{port}/"
    if server_ready(url):
        return None
    proc = subprocess.Popen(
        ["npx", "vite", "--port", str(port), "--strictPort"],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    deadline = time.time() + 30
    while time.time() < deadline:
        if proc.poll() is not None:
            raise RuntimeError(f"Vite exited early with code {proc.returncode}")
        if server_ready(url):
            return proc
        time.sleep(0.25)
    os.killpg(proc.pid, signal.SIGTERM)
    raise RuntimeError("Timed out waiting for Vite dev server")


def stop_vite(proc):
    if proc is None:
        return
    try:
        os.killpg(proc.pid, signal.SIGTERM)
        proc.wait(timeout=5)
    except Exception:
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except Exception:
            pass


def capture_poses(
    poses: dict[str, tuple[list[float], list[float]]],
    out_dir: Path,
    port: int = 5173,
    hash_frag: str = "",
):
    out_dir.mkdir(parents=True, exist_ok=True)
    proc = ensure_vite(port)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome")
            page = browser.new_page(
                viewport={"width": 1200, "height": 536},
                device_scale_factor=2,
                reduced_motion="reduce",
            )
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on(
                "console",
                lambda msg: errors.append(msg.text) if msg.type == "error" else None,
            )
            frag = f"#{hash_frag}" if hash_frag else ""
            page.goto(f"http://localhost:{port}/?audit{frag}", wait_until="domcontentloaded")
            page.wait_for_function(
                "document.body.dataset.ready === 'true' && document.body.dataset.warm === 'true'",
                timeout=90000,
            )
            page.wait_for_timeout(600)
            page.add_style_tag(
                content="header, nav, footer, #moveHint, #loading { display: none !important; }"
            )
            for name, (pos, target) in poses.items():
                page.evaluate(
                    """async ([pos, target]) => {
                        const { camera } = window.__museum;
                        camera.position.set(pos[0], pos[1], pos[2]);
                        camera.lookAt(target[0], target[1], target[2]);
                        camera.updateMatrixWorld();
                        for (let i = 0; i < 3; i++) {
                            await new Promise((resolve) => requestAnimationFrame(resolve));
                        }
                    }""",
                    [pos, target],
                )
                page.screenshot(path=str(out_dir / f"{name}.png"))
                print(f"Captured {out_dir / (name + '.png')}", flush=True)
            browser.close()
            if errors:
                raise RuntimeError(f"Browser errors during capture: {errors}")
    finally:
        stop_vite(proc)


def build_social_card(output: Path = OUTPUT, port: int = 5173, scene: str = "gdp"):
    pose = GDP_POSE if scene == "gdp" else COURT_POSE
    hash_frag = "gdp" if scene == "gdp" else ""
    alt = "GDP & PCE Gallery" if scene == "gdp" else "Water Court"
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        capture_poses({scene: pose}, tmp_dir, port=port, hash_frag=hash_frag)
        hero_bytes = (tmp_dir / f"{scene}.png").read_bytes()
        hero_data_uri = "data:image/png;base64," + base64.b64encode(hero_bytes).decode(
            "ascii"
        )
        card_png = tmp_dir / "social-card.png"

        with sync_playwright() as p:
            browser = p.chromium.launch(channel="chrome")
            page = browser.new_page(
                viewport={"width": 1200, "height": 630},
                device_scale_factor=1,
            )
            page.set_content(
                CARD_HTML.replace("__HERO_SRC__", hero_data_uri).replace(
                    "__HERO_ALT__", alt
                )
            )
            page.wait_for_load_state("load")
            page.screenshot(path=str(card_png))
            browser.close()

        output.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                "node",
                "-e",
                (
                    'import("sharp").then(async ({ default: sharp }) => {'
                    f'await sharp({repr(str(card_png))})'
                    '.jpeg({ quality: 92, chromaSubsampling: "4:4:4", mozjpeg: true })'
                    f'.toFile({repr(str(output))});'
                    "});"
                ),
            ],
            cwd=ROOT,
            check=True,
        )
        size_kb = output.stat().st_size / 1024
        print(f"Wrote {output} ({size_kb:.1f} KB)", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--candidates",
        action="store_true",
        help="Capture 3 candidate poses to scratch",
    )
    parser.add_argument(
        "--scene",
        choices=("gdp", "court"),
        default="gdp",
        help="Scene to capture for the social card (default: gdp)",
    )
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--port", type=int, default=5173)
    args = parser.parse_args()

    if args.candidates:
        capture_poses(CANDIDATES, SCRATCH, port=args.port)
    else:
        build_social_card(output=args.output, port=args.port, scene=args.scene)


if __name__ == "__main__":
    main()
