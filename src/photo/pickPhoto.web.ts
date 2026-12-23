import type { Photo } from './types';

/** What the models were trained on. More detail would only be slower. */
const MAX_SIDE = 900;

async function open(file: File): Promise<Photo> {
  const uri = URL.createObjectURL(file);
  const image = new Image();
  image.src = uri;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(uri);
    throw new Error('That photo couldn’t be opened. Try a JPEG or PNG.');
  }
  const scale = MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { uri, pixels: context.getImageData(0, 0, canvas.width, canvas.height) };
}

/** Phones and tablets. Computers ignore the request for a camera and would show the file picker twice. */
export const hasCamera = () => window.matchMedia('(pointer: coarse)').matches;

/** Null if nothing was chosen. */
export function pickPhoto(from: 'camera' | 'library'): Promise<Photo | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    // Asked for separately, because some phones only offer the library otherwise.
    if (from === 'camera') input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    const finish = (result: Promise<Photo> | null) => {
      input.remove();
      if (result) result.then(resolve, reject);
      else resolve(null);
    };
    input.onchange = () => finish(input.files?.[0] ? open(input.files[0]) : null);
    input.oncancel = () => finish(null);
    document.body.append(input); // Safari ignores inputs that aren't on the page
    input.click();
  });
}
