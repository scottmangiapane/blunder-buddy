import { decode, type Reading } from './decode';
import { type Corners, CROP, cropPieces, type Crops, isBoardShaped, middle, mirrorPieces, mirrorSquare, pieceBoxes, type Pixels } from './geometry';
import { runModel } from './models';
import { boardFit, FOUND, settleCorners, toGray } from './snap';
import type { FoundBoard } from './types';

const FIND = 256;
const PADDING = 0.12;

/** The whole photo, shrunk and centered with room around it, since corners can be out of frame. */
export function finderInput({ width, height, data }: Pixels) {
  const scale = (FIND * (1 - 2 * PADDING)) / Math.max(width, height);
  const [left, top] = [(FIND - width * scale) / 2, (FIND - height * scale) / 2];
  const pixels = new Float32Array(3 * FIND * FIND);
  for (let v = 0; v < FIND; v++) {
    for (let u = 0; u < FIND; u++) {
      // Averages the part of the photo that each pixel covers.
      const x0 = Math.max(0, Math.round((u - 0.5 - left) / scale));
      const x1 = Math.min(width, Math.max(x0 + 1, Math.round((u + 0.5 - left) / scale)));
      const y0 = Math.max(0, Math.round((v - 0.5 - top) / scale));
      const y1 = Math.min(height, Math.max(y0 + 1, Math.round((v + 0.5 - top) / scale)));
      if (u < left - 0.5 || v < top - 0.5 || x0 >= width || y0 >= height) continue;
      const count = (x1 - x0) * (y1 - y0) * 255;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          for (let c = 0; c < 3; c++) pixels[(c * FIND + v) * FIND + u] += data[(y * width + x) * 4 + c] / count;
        }
      }
    }
  }
  const toPhoto = (x: number, y: number): [number, number] => [(x * FIND - left) / scale, (y * FIND - top) / scale];
  return { pixels, toPhoto };
}

/** Finds the board's corners. */
export async function findBoard(photo: Pixels): Promise<FoundBoard> {
  const { pixels, toPhoto } = finderInput(photo);
  const out = await runModel('find', [{ data: pixels, dims: [1, 3, FIND, FIND] }]);
  const guess = [0, 1, 2, 3].map((i) => toPhoto(out[i * 2], out[i * 2 + 1])) as Corners;
  if (!isBoardShaped(guess)) return { corners: middle(photo), sure: false };
  const { corners, fit } = settleCorners(toGray(photo), guess);
  return Math.abs(fit) > FOUND ? { corners, sure: true } : { corners: guess, sure: false };
}

const recognize = ({ pixels, shapes }: Crops) =>
  runModel('read', [
    { data: pixels, dims: [64, 4, CROP, CROP] },
    { data: shapes, dims: [64, 3] },
  ]);

export async function readPieces(photo: Pixels, corners: Corners): Promise<Reading> {
  const crops = cropPieces(photo, corners);
  const mirrored = mirrorPieces(crops);
  const topLeftLight = boardFit(toGray(photo), corners) >= 0;
  // Averaging this with a second look, at the mirror image, makes fewer mistakes.
  const [first, second] = [await recognize(crops), await recognize(mirrored)];
  const classes = first.length / 64;
  const scores = first.map((score, at) => (score + second[mirrorSquare(Math.floor(at / classes)) * classes + (at % classes)]) / 2);
  return decode(scores, topLeftLight, pieceBoxes(corners, photo.width, photo.height));
}
