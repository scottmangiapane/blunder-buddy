import { describe, expect, it } from 'vitest';
import { problemWith, START_FEN, toFen } from '../src/core/position';
import { decode as decodeWith } from '../src/photo/decode';
import { type Corners, cropPieces, homography, mirrorPieces, pieceBoxes, type Pixels, project } from '../src/photo/geometry';
import { boardFit, settleCorners, snapCorners, tidyCorners, toGray } from '../src/photo/snap';

const CLASSES = '.bknpqrBKNPQR';
/** Scores that favor these pieces, written as seen in the photo. */
const scoresFor = (rows: string[], sure = 8) =>
  rows.flatMap((row) => [...row].flatMap((piece) => [...CLASSES].map((c) => (c === piece ? sure : 0))));
const START = ['rnbqkbnr', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'RNBQKBNR'];
const BOXES = Array.from({ length: 64 }, (_, i) => ({ x: i, y: 0, size: 1, shape: [0, 0, 1] as [number, number, number] }));
const decode = (scores: number[], light: boolean) => decodeWith(scores, light, BOXES);
const placement = (scores: number[], light = true) => toFen(decode(scores, light).setup).split(' ')[0];

describe('turning scores into a position', () => {
  const start = START_FEN.split(' ')[0];
  it('works from any side of the board', () => {
    expect(placement(scoresFor(START))).toBe(start);
    const fromBlack = START.map((r) => [...r].reverse().join('')).reverse();
    expect(decode(scoresFor(fromBlack), true).flipped).toBe(true);
    expect(placement(scoresFor(fromBlack))).toBe(start);
    // From the side, White's back row runs down the left or right of the photo.
    const fromSide = START.map((_, i) => START.map((r) => r[7 - i]).join(''));
    expect(placement(scoresFor(fromSide), false)).toBe(start);
  });
  it('makes sure each side has exactly one king', () => {
    const none = scoresFor(START.map((r) => r.replace(/k/, 'q').replace(/K/, 'Q')), 3);
    none[4 * 13 + 2] = 2; // the king is second best on e8
    none[60 * 13 + 8] = 2;
    expect(problemWith(decode(none, true).setup)).toBeNull();
    const many = scoresFor(['k..k....', '........', '........', '........', '........', '........', '........', 'K..K....']);
    expect(problemWith(decode(many, true).setup)).toBeNull();
  });
  it('never puts pawns on the end rows, or too many on the board', () => {
    const { setup } = decode(scoresFor(['k..p....', 'pppppppp', 'pppp....', '........', '........', '........', '........', 'K..P....']), true);
    expect(problemWith(setup)).toBeNull();
  });
  it('doubts a second queen, unless it’s clear', () => {
    const rows = ['q...k...', '........', '........', '...q....', '........', '........', '........', '....K...'];
    const queens = (sure: number) => {
      const scores = scoresFor(rows);
      scores[27 * 13 + CLASSES.indexOf('b')] = sure; // d5 could be a bishop
      const { a8, d5 } = decode(scores, true).setup.pieces;
      return [a8, d5];
    };
    expect(queens(7)).toEqual(['bq', 'bb']);
    expect(queens(2)).toEqual(['bq', 'bq']);
  });
  it('offers other pieces for each square, and knows where it is in the photo', () => {
    const scores = scoresFor(START);
    scores[0 * 13 + CLASSES.indexOf('q')] = 6; // a8 could be a queen
    scores[0 * 13 + CLASSES.indexOf('p')] = 7; // but never a pawn
    const { squares } = decode(scores, true);
    expect(squares.a8.guesses.slice(0, 2)).toEqual(['br', 'bq']);
    expect(squares.a8.guesses).not.toContain('bp');
    expect(squares.e4.guesses[0]).toBe('');
    expect([squares.a8.box.x, squares.h1.box.x]).toEqual([0, 63]);
    // From the side, a8 is in another corner of the photo.
    const fromSide = START.map((_, i) => START.map((r) => r[7 - i]).join(''));
    const side = decode(scoresFor(fromSide), false).squares;
    expect(side.h8).toMatchObject({ guesses: expect.arrayContaining(['br']), box: { x: 0 } });
  });
  it('marks doubtful squares, and gives the turn to whoever is in check', () => {
    const rows = ['....k...', '........', '........', '........', '....R...', '........', '........', '....K...'];
    const scores = scoresFor(rows);
    scores[36 * 13 + 11] = 7.5; // rook or queen?
    const { setup, unsure } = decode(scores, true);
    expect(unsure).toEqual(['e4']);
    expect(setup.turn).toBe('b');
  });
});

describe('finding the grid', () => {
  const truth: Corners = [[150, 90], [470, 100], [560, 400], [60, 390]];
  // Paints a checkerboard in perspective, with a border the same color as the dark squares.
  const photo: Pixels = { width: 640, height: 480, data: new Uint8ClampedArray(640 * 480 * 4) };
  const back = homography(truth);
  const invert = (x: number, y: number) => {
    let [u, v] = [4, 4];
    for (let i = 0; i < 12; i++) {
      const [px, py] = project(back, u, v);
      const [ax, ay] = project(back, u + 0.01, v);
      const [bx, by] = project(back, u, v + 0.01);
      const [a, b, c, d] = [(ax - px) * 100, (bx - px) * 100, (ay - py) * 100, (by - py) * 100];
      const det = a * d - b * c;
      u += ((x - px) * d - (y - py) * b) / det;
      v += ((y - py) * a - (x - px) * c) / det;
    }
    return [u, v];
  };
  for (let y = 0; y < 480; y++) {
    for (let x = 0; x < 640; x++) {
      const [u, v] = invert(x, y);
      const inside = u >= 0 && u < 8 && v >= 0 && v < 8;
      photo.data.fill(inside && (Math.floor(u) + Math.floor(v)) % 2 === 0 ? 220 : 70, (y * 640 + x) * 4, (y * 640 + x) * 4 + 3);
    }
  }
  const gray = toGray(photo);
  const worst = (corners: Corners) => Math.max(...corners.map(([x, y], i) => Math.hypot(x - truth[i][0], y - truth[i][1])));
  const shift = (corners: Corners, dx: number, dy: number) => corners.map(([x, y], i) => [x + dx + i * 3, y + dy - i * 4]) as Corners;

  it('tidies corners placed by hand, but keeps to the grid they mark', () => {
    const placed = (by: number) => [[-by, -by], [8 + by, -by], [8 + by, 8 + by], [-by, 8 + by]].map(([u, v]) => project(back, u, v)) as Corners;
    expect(worst(placed(0.4))).toBeGreaterThan(15);
    expect(worst(tidyCorners(gray, placed(0.4)))).toBeLessThan(5); // a square is about 45 wide
    const aSquareOut = [[1, 0], [9, 0], [9, 8], [1, 8]].map(([u, v]) => project(back, u, v)) as Corners;
    expect(tidyCorners(gray, aSquareOut)).toEqual(aSquareOut);
  });
  it('snaps rough corners into place and tells light from dark', () => {
    expect(worst(snapCorners(gray, shift(truth, 14, 12)))).toBeLessThan(3);
    expect(boardFit(gray, truth)).toBeGreaterThan(0.9);
  });
  it('recovers from being a whole square out', () => {
    for (const [dx, dy] of [[45, 2], [-45, 2], [2, 38], [2, -30]]) {
      expect(worst(settleCorners(gray, shift(truth, dx, dy)).corners)).toBeLessThan(4);
    }
  });
  it('mirrors the squares as if the photo had been mirrored', () => {
    const mirroredPhoto: Pixels = { ...photo, data: new Uint8ClampedArray(photo.data.length) };
    for (let y = 0; y < 480; y++) {
      for (let x = 0; x < 640; x++) mirroredPhoto.data.set(photo.data.subarray((y * 640 + x) * 4, (y * 640 + x) * 4 + 4), (y * 640 + 639 - x) * 4);
    }
    const [a, b, c, d] = truth.map(([x, y]) => [639 - x, y]) as Corners;
    const expected = cropPieces(mirroredPhoto, [b, a, d, c]);
    const mirrored = mirrorPieces(cropPieces(photo, truth));
    mirrored.shapes.forEach((value, i) => expect(value).toBeCloseTo(expected.shapes[i], 2));
    // Pixels are sampled in slightly different places.
    const apart = mirrored.pixels.reduce((sum, value, i) => sum + Math.abs(value - expected.pixels[i]), 0) / mirrored.pixels.length;
    expect(apart).toBeLessThan(0.02);
  });
  it('leaves room above the board for tall pieces when seen from an angle', () => {
    const boxes = pieceBoxes(truth, 640, 480);
    const [x, y] = project(back, 4.5, 4.5);
    const box = boxes[36];
    expect(x).toBeGreaterThan(box.x + box.size * 0.35);
    expect(x).toBeLessThan(box.x + box.size * 0.65);
    expect(y).toBeGreaterThan(box.y + box.size * 0.55);
  });
});
