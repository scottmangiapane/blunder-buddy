import { closeModels, preloadModels } from './models';
import type { Reading } from './decode';
import type { Corners, Pixels } from './geometry';
import { findBoard as find, readPieces as read } from './readBoard';
import { tidyCorners as tidy, toGray } from './snap';
import type { FoundBoard, Size } from './types';

/** What the models were trained on. More detail would only be slower. */
const MAX_SIDE = 900;

/** The photo being read. There's only ever one: the last to be asked for, however long each takes to open. */
let pixels: Promise<Pixels> | null = null;

const current = async () => {
  if (!pixels) throw new Error('Choose the photo again.');
  return pixels;
};

async function open(uri: string): Promise<Pixels> {
  const image = new Image();
  image.src = uri;
  try {
    await image.decode();
  } catch {
    throw new Error('That photo couldn’t be opened. Try a JPEG or PNG.');
  }
  const scale = MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

export async function openPhoto(source: string): Promise<Size> {
  pixels = open(source);
  const { width, height } = await pixels;
  return { width, height };
}

export const findBoard = async (): Promise<FoundBoard> => find(await current());

export const tidyCorners = async (placed: Corners) => tidy(toGray(await current()), placed);

export const readPieces = async (corners: Corners): Promise<Reading> => read(await current(), corners);

/** Starts loading the models before they're needed. */
export const preloadReader = preloadModels;

/** Frees the memory. */
export function closeReader() {
  pixels = null;
  closeModels();
}
