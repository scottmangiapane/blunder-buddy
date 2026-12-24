import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { openPhoto } from './reader';
import type { Photo } from './types';

/** Plenty for looking at closely, and small enough to hand to the web view. */
const MAX_SIDE = 1600;

export const hasCamera = () => true;

/** Null if nothing was chosen. */
export async function pickPhoto(from: 'camera' | 'library'): Promise<Photo | null> {
  if (from === 'camera' && !(await requestCameraPermissionsAsync()).granted) {
    throw new Error('Allow Blunder Buddy to use the camera in your phone’s settings, or choose a photo instead.');
  }
  const picked = await (from === 'camera' ? launchCameraAsync() : launchImageLibraryAsync());
  if (picked.canceled) return null;
  const { uri, width, height } = picked.assets[0];
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) context.resize(width > height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const saved = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
  return { ...(await openPhoto(`data:image/jpeg;base64,${saved.base64}`)), uri: saved.uri };
}
