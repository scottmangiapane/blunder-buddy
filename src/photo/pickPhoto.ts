import type { Photo } from './types';

/** The native camera and photo library will plug in here. */
export const hasCamera = () => true;

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function pickPhoto(from: 'camera' | 'library'): Promise<Photo | null> {
  throw new Error('Reading photos isn’t available in the mobile app yet.');
}
