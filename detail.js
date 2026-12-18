import * as T from "three";
import { profile, capImage } from "./profile";

// Keep the entire floor plan and collision model available. Only high-detail
// images and the CPI still life are streamed, once per approached gallery.
const pending = new Map();
export function onApproach(id, load, unload = null) {
  if (!pending.has(id)) pending.set(id, new Set());
  pending.get(id).add({ load, unload, active: false });
}

export function approach(room) {
  if (!room) return;
  const id = room.id;
  if (room.detail) return room.detail;
  const tasks = pending.get(id);
  if (!tasks?.size) return;
  const gen = (room._detailGen ??= 0);
  room.detail = Promise.all(
    [...tasks].map(async (task) => {
      if (task.active) return;
      try {
        await task.load();
        if ((room._detailGen ?? 0) !== gen) {
          if (task.unload) task.unload();
          return;
        }
        task.active = true;
      } catch (error) {
        console.warn("Keeping the distance view for " + id, error);
      }
    }),
  ).then(() => {
    if ((room._detailGen ?? 0) !== gen) return;
    if ([...tasks].some((t) => !t.active)) room.detail = null;
    else room.detailed = true;
  });
  return room.detail;
}

export function retreat(room) {
  if (!room) return;
  room._detailGen = (room._detailGen ?? 0) + 1;
  room.detail = null;
  room.detailed = false;
  const tasks = pending.get(room.id);
  if (!tasks?.size) return;
  for (const task of tasks) {
    if (task.active) {
      if (task.unload) {
        try {
          task.unload();
        } catch (error) {
          console.warn("Failed to unload detail for " + room.id, error);
        }
      }
      task.active = false;
    }
  }
}

const images = new T.ImageLoader();
export function original(chart) {
  if (!chart.imageUrl) return Promise.resolve(chart.source);
  return (chart.full ??= images
    .loadAsync(chart.imageUrl)
    .then((image) => {
      image.alt = chart.title;
      chart.source = image;
      return image;
    })
    .catch((error) => {
      chart.full = null;
      throw error;
    }));
}

let prints;
export async function printSource(chart) {
  if (import.meta.env.DEV) return original(chart);
  try {
    prints ??= fetch("./nearby/prints.json").then((r) => r.json());
    const url = (await prints)[chart.imageUrl];
    if (url) return await images.loadAsync(url);
  } catch {
    /* Fall back to the published print. */
  }
  return original(chart);
}

const textures = new T.TextureLoader();
export async function distantTexture(
  url,
  ids,
  maxDim = profile.maxTextureDim,
) {
  const loadFullTex = async () => {
    const tex = await textures.loadAsync(url);
    if (Number.isFinite(maxDim) && tex.image) {
      const capped = capImage(tex.image, maxDim);
      if (capped !== tex.image) {
        tex.image = capped;
        tex.needsUpdate = true;
      }
    }
    return tex;
  };
  if (import.meta.env.DEV) return loadFullTex();
  const file = url.split("/").pop().replace(".jpg", ".webp");
  let texture;
  try {
    texture = await textures.loadAsync("./nearby/" + file);
  } catch {
    return loadFullTex();
  }
  const lowImage = texture.image;
  let loading;
  const upgrade = () =>
    (loading ??= images
      .loadAsync(url)
      .then((image) => {
        // Preserve UV sets, repeat, wrapping and all material references.
        texture.dispose();
        texture.image = capImage(image, maxDim);
        texture.needsUpdate = true;
      })
      .catch((error) => {
        loading = null;
        throw error;
      }));
  const downgrade =
    ids.length === 1
      ? () => {
          loading = null;
          texture.dispose();
          texture.image = lowImage;
          texture.needsUpdate = true;
        }
      : null;
  texture.userData.upgrade = upgrade;
  for (const id of ids) onApproach(id, upgrade, downgrade);
  return texture;
}
