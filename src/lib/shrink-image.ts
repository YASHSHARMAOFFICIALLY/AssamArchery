const MAX_SIDE = 1600;

// Forgotten together with the chosen file.
const shrunk = new WeakMap<File, Promise<File>>();

/**
 * Makes a phone photo small enough for a slow connection. Other files are returned unchanged. A form can call this
 * as soon as a photo is chosen: sending the form then uses the same result, and nobody waits for it.
 */
export function shrinkImage(file: File) {
  const result = shrunk.get(file) ?? shrink(file);
  shrunk.set(file, result);
  return result;
}

async function shrink(file: File) {
  if (!file.type.startsWith("image/")) return file;
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) return file;

  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return file;
  // JPEG has no transparency, so a see-through signature gets a white background.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  // An open photo takes about 50 MB of memory.
  picture.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
