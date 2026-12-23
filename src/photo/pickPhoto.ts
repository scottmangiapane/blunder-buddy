import type { Photo } from './types';

/** The native camera and photo library will plug in here. */
export async function pickPhoto(): Promise<Photo | null> {
  throw new Error('Reading photos isn’t available in the mobile app yet.');
}
