import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import { getSharedPayloads } from 'expo-sharing';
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
  return openImage(picked.assets[0].uri);
}

/** Opens the picture shared from another app. */
export async function openShared(): Promise<Photo> {
  const image = getSharedPayloads().find(({ shareType }) => shareType === 'image');
  if (!image) throw new Error('No picture was shared.');
  return openImage(image.value);
}

async function openImage(uri: string): Promise<Photo> {
  let image;
  try {
    image = await ImageManipulator.manipulate(uri).renderAsync();
  } catch {
    throw new Error('That photo couldn’t be opened. Try a JPEG or PNG.');
  }
  const { width, height } = image;
  if (Math.max(width, height) > MAX_SIDE) {
    image = await ImageManipulator.manipulate(image).resize(width > height ? { width: MAX_SIDE } : { height: MAX_SIDE }).renderAsync();
  }
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
  return { ...(await openPhoto(`data:image/jpeg;base64,${saved.base64}`)), uri: saved.uri };
}
