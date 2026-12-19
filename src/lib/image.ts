const MAX_AVATAR_EDGE = 320;
const MAX_DATA_URL_LENGTH = 450_000;

/**
 * Resize and JPEG-compress a selected patient photo in the browser so it fits
 * cleanly inside MongoDB Atlas without external object storage.
 */
export async function compressPatientPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a JPEG, PNG, WebP or GIF image.");
  }

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = Math.round((bitmap.width - side) / 2);
    const sy = Math.round((bitmap.height - side) / 2);
    const target = Math.min(side, MAX_AVATAR_EDGE);

    const canvas = document.createElement("canvas");
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not process image.");
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target);

    let dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.6);
    }
    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      throw new Error("Image is too large even after compression. Choose a smaller photo.");
    }
    return dataUrl;
  } finally {
    bitmap.close();
  }
}
