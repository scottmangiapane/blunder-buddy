/** Board corners in the photo, clockwise from the top left. */
export type Corners = [Point, Point, Point, Point];
export type Point = [x: number, y: number];

/** Whether going round the corners always turns the same way, so the grid isn't folded over or flat. */
export function isBoardShaped(corners: Corners): boolean {
  return corners.every((a, i) => {
    const [b, c] = [corners[(i + 1) % 4], corners[(i + 2) % 4]];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 1000;
  });
}

/** RGBA pixels, as a canvas gives them. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** Where the corners start if the board can't be found. */
export const middle = ({ width: w, height: h }: { width: number; height: number }): Corners => [
  [w * 0.2, h * 0.2], [w * 0.8, h * 0.2], [w * 0.8, h * 0.8], [w * 0.2, h * 0.8],
];

/** Row by row. Maps board coordinates, 0 to 8 across and down, to the photo. */
type Matrix = number[];

export function homography(corners: Corners): Matrix {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners;
  const [dx1, dx2, sx] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, sy] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  return [
    (x1 - x0 + g * x1) / 8, (x3 - x0 + h * x3) / 8, x0,
    (y1 - y0 + g * y1) / 8, (y3 - y0 + h * y3) / 8, y0,
    g / 8, h / 8, 1,
  ];
}

export function project(m: Matrix, x: number, y: number, up: number[] = [0, 0, 0], z = 0): Point {
  const w = m[6] * x + m[7] * y + m[8] + up[2] * z;
  return [(m[0] * x + m[1] * y + m[2] + up[0] * z) / w, (m[3] * x + m[4] * y + m[5] + up[1] * z) / w];
}

/**
 * How the photo changes one square's width above the board. The board's shape gives away the camera's
 * angle and zoom, assuming the photo isn't cropped much.
 */
function upward(m: Matrix, width: number, height: number): number[] {
  const [cx, cy, size] = [width / 2, height / 2, Math.max(width, height)];
  const a = [0, 1].map((i) => [(m[i] - cx * m[6 + i]) / size, (m[3 + i] - cy * m[6 + i]) / size, m[6 + i]]);
  const [p, q] = a;
  const A = [p[0] * q[0] + p[1] * q[1], (p[0] ** 2 + p[1] ** 2 - q[0] ** 2 - q[1] ** 2) / 2];
  const B = [p[2] * q[2], (p[2] ** 2 - q[2] ** 2) / 2];
  // From straight above there is nothing to measure, so lean towards a typical phone camera.
  const [weight, typical] = [1e-8, 1 / 1.1 ** 2];
  const k = (weight * typical - A[0] * B[0] - A[1] * B[1]) / (A[0] ** 2 + A[1] ** 2 + weight);
  const f = 1 / Math.sqrt(Math.min(1 / 0.55 ** 2, Math.max(1 / 9, k)));
  const r = a.map((v) => [v[0] / f, v[1] / f, v[2]]);
  const scale = (Math.hypot(...r[0]) + Math.hypot(...r[1])) / 2;
  let n = [
    r[0][1] * r[1][2] - r[0][2] * r[1][1],
    r[0][2] * r[1][0] - r[0][0] * r[1][2],
    r[0][0] * r[1][1] - r[0][1] * r[1][0],
  ].map((v) => v / scale);
  if (n[2] > 0) n = n.map((v) => -v);
  return [n[0] * f * size + cx * n[2], n[1] * f * size + cy * n[2], n[2]];
}

export const CROP = 112;

export interface Box {
  x: number;
  y: number;
  size: number;
  /** Which way and how far the piece leans, then the square's size, all relative to the box. */
  shape: [number, number, number];
}

/** What the recognizer looks at, for all 64 squares. */
export interface Crops {
  pixels: Float32Array;
  shapes: Float32Array;
}

/** Where a square goes when the photo is mirrored. */
export const mirrorSquare = (i: number) => i - (i % 8) + 7 - (i % 8);

/** For each square, a box around whatever stands on it. */
export function pieceBoxes(corners: Corners, width: number, height: number): Box[] {
  const m = homography(corners);
  const up = upward(m, width, height);
  return Array.from({ length: 64 }, (_, i) => {
    const [col, row] = [i % 8, i >> 3];
    const base = project(m, col + 0.5, row + 0.5);
    const top = project(m, col + 0.5, row + 0.5, up, 1.7);
    const lean = [top[0] - base[0], top[1] - base[1]];
    const quad = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => project(m, col + x, row + y));
    const area = quad.reduce((sum, [x, y], j) => sum + x * quad[(j + 3) % 4][1] - y * quad[(j + 3) % 4][0], 0) / 2;
    const side = Math.sqrt(Math.abs(area));
    const size = 1.35 * side + 0.8 * Math.hypot(...lean);
    return {
      x: base[0] + lean[0] / 2 - size / 2,
      y: base[1] + lean[1] / 2 - size / 2,
      size,
      shape: [lean[0] / size, lean[1] / size, side / size],
    };
  });
}

/** The same squares, as if the photo had been mirrored. */
export function mirrorPieces({ pixels, shapes }: Crops): Crops {
  const mirrored = { pixels: new Float32Array(pixels.length), shapes: new Float32Array(shapes.length) };
  const square = pixels.length / 64;
  for (let i = 0; i < 64; i++) {
    const from = mirrorSquare(i);
    for (let at = 0; at < square; at += CROP) {
      const line = pixels.slice(from * square + at, from * square + at + CROP);
      mirrored.pixels.set(line.reverse(), i * square + at);
    }
    const [leanX, leanY, side] = shapes.subarray(from * 3);
    mirrored.shapes.set([-leanX, leanY, side], i * 3);
  }
  return mirrored;
}

/** The recognizer's input: per square, red, green, blue and a mask of the square itself. */
export function cropPieces(photo: Pixels, corners: Corners): Crops {
  const m = homography(corners);
  const plane = CROP * CROP;
  const pixels = new Float32Array(64 * 4 * plane);
  const shapes = new Float32Array(64 * 3);
  const { width, height, data } = photo;
  // Undoes the homography, to tell which square a pixel is on.
  const inv = [
    m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
  ];
  pieceBoxes(corners, width, height).forEach((box, i) => {
    shapes.set(box.shape, i * 3);
    const [col, row] = [i % 8, i >> 3];
    for (let v = 0; v < CROP; v++) {
      for (let u = 0; u < CROP; u++) {
        const x = box.x + (u * box.size) / CROP;
        const y = box.y + (v * box.size) / CROP;
        const at = i * 4 * plane + v * CROP + u;
        const w = inv[6] * x + inv[7] * y + inv[8];
        const bx = (inv[0] * x + inv[1] * y + inv[2]) / w;
        const by = (inv[3] * x + inv[4] * y + inv[5]) / w;
        if (bx >= col && bx <= col + 1 && by >= row && by <= row + 1) pixels[at + 3 * plane] = 1;
        const [x0, y0] = [Math.floor(x), Math.floor(y)];
        for (let k = 0; k < 4; k++) {
          const [px, py] = [x0 + (k & 1), y0 + (k >> 1)];
          if (px < 0 || py < 0 || px >= width || py >= height) continue; // black outside the photo
          const share = (k & 1 ? x - x0 : 1 - x + x0) * (k >> 1 ? y - y0 : 1 - y + y0);
          const from = (py * width + px) * 4;
          for (let c = 0; c < 3; c++) pixels[at + c * plane] += (share * data[from + c]) / 255;
        }
      }
    }
  });
  return { pixels, shapes };
}
