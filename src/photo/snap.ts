import { type Corners, homography, type Pixels, project } from './geometry';

interface Gray {
  width: number;
  height: number;
  data: Float32Array;
}

/** Brightness, slightly blurred so that wood grain and noise matter less. */
export function toGray({ width, height, data }: Pixels): Gray {
  let from = new Float32Array(width * height);
  for (let i = 0; i < from.length; i++) from[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  const kernel = [-3, -2, -1, 0, 1, 2, 3].map((d) => Math.exp(-(d * d) / (2 * 1.2 ** 2)));
  const total = kernel.reduce((a, b) => a + b);
  for (const [stepX, stepY] of [[1, 0], [0, 1]]) {
    const to = new Float32Array(from.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0;
        for (let k = -3; k <= 3; k++) {
          const px = Math.min(width - 1, Math.max(0, x + k * stepX));
          const py = Math.min(height - 1, Math.max(0, y + k * stepY));
          sum += kernel[k + 3] * from[py * width + px];
        }
        to[y * width + x] = sum / total;
      }
    }
    from = to;
  }
  return { width, height, data: from };
}

/** The photo's brightness at a board position. Runs millions of times, so it avoids making arrays. */
function brightness({ width, height, data }: Gray, m: number[], u: number, v: number): number {
  const w = m[6] * u + m[7] * v + m[8];
  const x = Math.min(width - 1.001, Math.max(0, (m[0] * u + m[1] * v + m[2]) / w));
  const y = Math.min(height - 1.001, Math.max(0, (m[3] * u + m[4] * v + m[5]) / w));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const at = y0 * width + x0;
  const fx = x - x0;
  const fy = y - y0;
  return (
    (data[at] * (1 - fx) + data[at + 1] * fx) * (1 - fy) + (data[at + width] * (1 - fx) + data[at + width + 1] * fx) * fy
  );
}

/** Points along the lines between squares, and which side of each should be lighter. */
const EDGES = Array.from({ length: 7 * 96 }, (_, i) => {
  const line = 1 + Math.floor(i / 96);
  const along = ((i % 96) + 0.5) / 12;
  return { line, along, sign: (line + Math.floor(along)) % 2 ? -1 : 1 };
});

/**
 * How well a checkerboard fits these corners. Near 1 or -1 is a match: positive when the top left
 * square is light, as it is when seen from White's or Black's side.
 */
export function boardFit(gray: Gray, corners: Corners, reach = 0.12, edges = EDGES): number {
  const m = homography(corners);
  let sum = 0;
  for (const { line, along, sign } of edges) {
    const across = brightness(gray, m, line + reach, along) - brightness(gray, m, line - reach, along);
    const down = brightness(gray, m, along, line + reach) - brightness(gray, m, along, line - reach);
    sum += sign * (Math.tanh(across / 25) + Math.tanh(down / 25));
  }
  return sum / (edges.length * 2);
}

/** Enough to compare grids without lining them up exactly. */
const FEW_EDGES = EDGES.filter((_, i) => i % 5 === 0);
const COARSE = [[0.25, 12]];
const FINE = [[0.25, 12], [0.12, 6], [0.06, 3]];

/** Nudges rough corners until the lines between squares line up with the photo. */
export function snapCorners(gray: Gray, rough: Corners, passes = FINE, edges = EDGES): Corners {
  let corners = rough;
  for (const [reach, first] of passes) {
    let best = Math.abs(boardFit(gray, corners, reach, edges));
    for (let step = first; step >= (edges === EDGES ? 0.4 : 3); ) {
      let better: Corners | null = null;
      for (let i = 0; i < 8; i++) {
        for (const by of [step, -step]) {
          const moved = corners.map((p) => [...p]) as Corners;
          moved[i >> 1][i % 2] += by;
          const fit = Math.abs(boardFit(gray, moved, reach, edges));
          if (fit > best + 1e-5) [best, better] = [fit, moved];
        }
      }
      if (better) corners = better;
      else step /= 2;
    }
  }
  return corners;
}

/** The same grid, moved by whole squares and grown on every side. */
function shift(corners: Corners, dx: number, dy: number, grow = 0): Corners {
  const m = homography(corners);
  const [x0, y0, x1, y1] = [dx - grow, dy - grow, 8 + dx + grow, 8 + dy + grow];
  return [project(m, x0, y0), project(m, x1, y0), project(m, x1, y1), project(m, x0, y1)];
}

const NEARBY = [0, -1, 1].flatMap((dx) => [0, -1, 1].map((dy) => [dx, dy]));
/** A grid that fits this well is lined up with the squares, though it can still be a square out. */
const LINED_UP = 0.7;
/** Below this there's probably no board there. */
export const FOUND = 0.5;

/** Snaps the finder's guess, which can be a square out. */
export function settleCorners(gray: Gray, guess: Corners): { corners: Corners; fit: number } {
  const snap = (rough: Corners) => {
    const corners = snapCorners(gray, rough);
    return { corners, fit: boardFit(gray, corners) };
  };
  let found = snap(guess);
  if (Math.abs(found.fit) <= LINED_UP) {
    const starts = NEARBY.flatMap(([dx, dy]) => [0, -0.5, 0.5].map((grow) => shift(guess, dx, dy, grow)));
    const rough = starts.map((start) => {
      const corners = snapCorners(gray, start, COARSE, FEW_EDGES);
      return { corners, fit: Math.abs(boardFit(gray, corners, 0.25)) };
    });
    found = rough
      .sort((a, b) => b.fit - a.fit)
      .slice(0, 4)
      .map(({ corners }) => snap(corners))
      .reduce((a, b) => (Math.abs(b.fit) > Math.abs(a.fit) ? b : a));
  }
  const fits = NEARBY.map(([dx, dy]) => Math.abs(boardFit(gray, shift(found.corners, dx, dy))));
  const best = fits.indexOf(Math.max(...fits));
  return best === 0 ? found : snap(shift(found.corners, NEARBY[best][0], NEARBY[best][1]));
}

/**
 * Lines up corners placed by hand, which are rarely exact. If one would move a whole square, that's
 * a different grid from the one asked for, so they're left alone.
 */
export function tidyCorners(gray: Gray, placed: Corners): Corners {
  const { corners, fit } = settleCorners(gray, placed);
  const m = homography(placed);
  const close = [[0, 0], [8, 0], [8, 8], [0, 8]].every(([u, v], i) => {
    const [x, y] = placed[i];
    const inner = project(m, Math.abs(u - 1), Math.abs(v - 1)); // the other end of the corner square's diagonal
    const square = Math.hypot(inner[0] - x, inner[1] - y) / Math.SQRT2;
    return Math.hypot(corners[i][0] - x, corners[i][1] - y) < square;
  });
  return close && Math.abs(fit) > FOUND ? corners : placed;
}
