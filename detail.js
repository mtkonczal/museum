import * as T from "three";

// Keep the entire floor plan and collision model available. Only high-detail
// images and the CPI still life are streamed, once per approached gallery.
const pending = new Map();
export function onApproach(id, load) {
  if (!pending.has(id)) pending.set(id, new Set());
  pending.get(id).add(load);
}

export function approach(room) {
  if (!room) return;
  const id = room.id;
  if (room.detail) return room.detail;
  const tasks = pending.get(id);
  if (!tasks?.size) return;
  room.detail = Promise.all(
    [...tasks].map(async (task) => {
      try {
        await task();
        tasks.delete(task);
      } catch (error) {
        console.warn("Keeping the distance view for " + id, error);
      }
    }),
  ).then(() => {
    if (tasks.size) room.detail = null;
    else room.detailed = true;
  });
  return room.detail;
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
export async function distantTexture(url, ids) {
  if (import.meta.env.DEV) return textures.loadAsync(url);
  const file = url.split("/").pop().replace(".jpg", ".webp");
  let texture;
  try {
    texture = await textures.loadAsync("./nearby/" + file);
  } catch {
    return textures.loadAsync(url);
  }
  let loading;
  const upgrade = () =>
    (loading ??= images
      .loadAsync(url)
      .then((image) => {
        // Preserve UV sets, repeat, wrapping and all material references.
        texture.dispose();
        texture.image = image;
        texture.needsUpdate = true;
      })
      .catch((error) => {
        loading = null;
        throw error;
      }));
  texture.userData.upgrade = upgrade;
  for (const id of ids) onApproach(id, upgrade);
  return texture;
}
