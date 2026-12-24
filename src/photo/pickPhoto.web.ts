import { openPhoto } from './reader';
import type { Photo } from './types';

async function open(file: File): Promise<Photo> {
  const uri = URL.createObjectURL(file);
  try {
    return await openPhoto(uri);
  } catch (error) {
    URL.revokeObjectURL(uri);
    throw error;
  }
}

/** Only apps can be shared to. */
export const openShared = (): Promise<Photo> => Promise.reject(new Error('No picture was shared.'));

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
