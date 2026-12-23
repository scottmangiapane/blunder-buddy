import { decode, type Reading } from './decode';
import { type Corners, CROP, cropPieces, isBoardShaped, pieceBoxes, type Pixels } from './geometry';
import { runModel } from './models';
import { boardFit, settleCorners, toGray } from './snap';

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

/** Where the corners start if the board can't be found. */
export const middle = ({ width: w, height: h }: Pixels): Corners => [
  [w * 0.2, h * 0.2], [w * 0.8, h * 0.2], [w * 0.8, h * 0.8], [w * 0.2, h * 0.8],
];

/** Finds the board's corners. `sure` is false when they probably need adjusting. */
export async function findBoard(photo: Pixels): Promise<{ corners: Corners; sure: boolean }> {
  const { pixels, toPhoto } = finderInput(photo);
  const out = await runModel('find', [{ data: pixels, dims: [1, 3, FIND, FIND] }]);
  const guess = [0, 1, 2, 3].map((i) => toPhoto(out[i * 2], out[i * 2 + 1])) as Corners;
  if (!isBoardShaped(guess)) return { corners: middle(photo), sure: false };
  const { corners, fit } = settleCorners(toGray(photo), guess);
  return Math.abs(fit) > 0.5 ? { corners, sure: true } : { corners: guess, sure: false };
}

export async function readPieces(photo: Pixels, corners: Corners): Promise<Reading> {
  const { pixels, shapes } = cropPieces(photo, corners);
  const topLeftLight = boardFit(toGray(photo), corners) >= 0;
  const scores = await runModel('read', [
    { data: pixels, dims: [64, 4, CROP, CROP] },
    { data: shapes, dims: [64, 3] },
  ]);
  return decode(scores, topLeftLight, pieceBoxes(corners, photo.width, photo.height));
}
