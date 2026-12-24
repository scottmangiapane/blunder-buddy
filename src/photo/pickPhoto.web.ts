import type { Picked } from './types';

/** Only apps can be shared to. */
export const sharedPhoto = (): Promise<Picked> => Promise.reject(new Error('No picture was shared.'));

/** Phones and tablets. Computers ignore the request for a camera and would show the file picker twice. */
export const hasCamera = () => window.matchMedia('(pointer: coarse)').matches;

/** Null if nothing was chosen. */
export function pickPhoto(from: 'camera' | 'library'): Promise<Picked | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    // Asked for separately, because some phones only offer the library otherwise.
    if (from === 'camera') input.setAttribute('capture', 'environment');
    input.style.display = 'none';
    input.onchange = input.oncancel = () => {
      input.remove();
      const file = input.files?.[0];
      const uri = file && URL.createObjectURL(file);
      resolve(uri ? { uri, source: uri } : null);
    };
    document.body.append(input); // Safari ignores inputs that aren't on the page
    input.click();
  });
}
