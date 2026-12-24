import { closeModels, preloadModels } from './models';
import type { Reading } from './decode';
import { type Corners, isBoardShaped, type Pixels } from './geometry';
import { findBoard as find, readPieces as read } from './readBoard';
import { boardFit, snapCorners as snap, toGray } from './snap';
import type { FoundBoard, Photo } from './types';

/** What the models were trained on. More detail would only be slower. */
const MAX_SIDE = 900;

/** The photo being read. There's only ever one. */
let pixels: Pixels | null = null;

const current = () => {
  if (!pixels) throw new Error('Choose the photo again.');
  return pixels;
};

export async function openPhoto(uri: string): Promise<Photo> {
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
  pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  return { uri, width: canvas.width, height: canvas.height };
}

export const findBoard = (): Promise<FoundBoard> => find(current());

/** Moves corners placed by hand onto the board's edges, if they're close. */
export async function snapCorners(rough: Corners): Promise<FoundBoard> {
  const gray = toGray(current());
  const corners = snap(gray, rough);
  const sure = isBoardShaped(corners) && Math.abs(boardFit(gray, corners)) > 0.6;
  return { corners: sure ? corners : rough, sure };
}

export const readPieces = (corners: Corners): Promise<Reading> => read(current(), corners);

/** Starts loading the models before they're needed. */
export const preloadReader = preloadModels;

/** Frees the memory. */
export function closeReader() {
  pixels = null;
  closeModels();
}
