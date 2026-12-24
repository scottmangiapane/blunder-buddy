import { EMPTY, problemWith, type Setup } from '../core/position';
import type { Box } from './geometry';
import { squareName } from '../core/squares';

/** The recognizer's classes, in order. */
const CLASSES = ['', 'bb', 'bk', 'bn', 'bp', 'bq', 'br', 'wb', 'wk', 'wn', 'wp', 'wq', 'wr'];
/** Below this, a square is marked for checking. */
const SURE = 0.8;

/** How many of each a side usually has at most. Pawns can become more, so the photo can still overrule this. */
const USUAL: Record<string, number> = { q: 1, r: 2, b: 2, n: 2 };
/** How much likelier than the alternative an extra one has to be, as a logarithm. About 20 times. */
const OVERRULES = 3;

/** How many pieces to offer for a square. */
const OFFERED = 4;

export interface SquareReading {
  /** What could be here, likeliest first. '' is empty. */
  guesses: string[];
  /** Where it is in the photo. */
  box: Box;
}

export interface Reading {
  setup: Setup;
  /** Squares worth checking, least certain first. */
  unsure: string[];
  /** By square name. */
  squares: Record<string, SquareReading>;
  /** Whether the photo was taken from Black's side. */
  flipped: boolean;
}

function softmax(scores: ArrayLike<number>, from: number): number[] {
  const row = Array.from({ length: CLASSES.length }, (_, i) => scores[from + i]);
  const top = Math.max(...row);
  const e = row.map((v) => Math.exp(v - top));
  const total = e.reduce((a, b) => a + b);
  return e.map((v) => v / total);
}

/**
 * Turns scores for the 64 squares, as seen in the photo, into a position. Uses the rules of chess to
 * settle doubts: one king each, no pawns on the end rows, and no more than 8 pawns or 16 pieces.
 */
export function decode(scores: ArrayLike<number>, topLeftLight: boolean, boxes: Box[]): Reading {
  const odds = Array.from({ length: 64 }, (_, i) => softmax(scores, i * CLASSES.length));
  // A dark top left square means the photo was taken from the side of the board.
  const inPhoto = (i: number) => (topLeftLight ? i : (7 - (i % 8)) * 8 + (i >> 3));
  const turned = odds.map((_, i) => odds[inPhoto(i)]);

  const allowed = turned.map((o, i) => o.map((v, c) => ((i < 8 || i > 55) && CLASSES[c][1] === 'p' ? 0 : v)));
  const choice = allowed.map((o) => o.indexOf(Math.max(...o)));
  const second = (i: number, banned: (c: number) => boolean) =>
    allowed[i].reduce((best, v, c) => (!banned(c) && (best < 0 || v > allowed[i][best]) ? c : best), -1);

  for (const side of ['w', 'b']) {
    const king = CLASSES.indexOf(`${side}k`);
    const best = allowed.reduce((a, o, i) => {
      const gain = Math.log(o[king] + 1e-9) - Math.log(o[second(i, (c) => c === king)] + 1e-9);
      return gain > a.gain ? { i, gain } : a;
    }, { i: 0, gain: -Infinity }).i;
    choice.forEach((c, i) => {
      if (c === king && i !== best) choice[i] = second(i, (k) => CLASSES[k][1] === 'k');
    });
    choice[best] = king;
    const trim = (max: number, counts: (c: number) => boolean, banned: (c: number) => boolean) => {
      const found = choice.flatMap((c, i) => (counts(c) ? [i] : [])).sort((a, b) => allowed[b][choice[b]] - allowed[a][choice[a]]);
      for (const i of found.slice(max)) choice[i] = second(i, banned);
    };
    const pawn = CLASSES.indexOf(`${side}p`);
    trim(8, (c) => c === pawn, (c) => c === pawn || CLASSES[c][1] === 'k');
    // Of the pieces a side has too many of, changes the least certain one to something it can still have.
    const count = (c: number) => choice.filter((k) => k === c).length;
    const usual = (c: number) => (CLASSES[c][0] === side ? (USUAL[CLASSES[c][1]] ?? 8) : 64);
    for (;;) {
      const extras = choice.flatMap((c, i) => {
        if (c === king || count(c) <= usual(c)) return [];
        const instead = second(i, (k) => CLASSES[k][1] === 'k' || count(k) >= usual(k));
        return [{ i, instead, gain: Math.log(allowed[i][c] + 1e-9) - Math.log(allowed[i][instead] + 1e-9) }];
      });
      const [extra] = extras.sort((a, b) => a.gain - b.gain);
      if (!extra || extra.gain > OVERRULES) break;
      choice[extra.i] = extra.instead;
    }
    trim(15, (c) => CLASSES[c][0] === side && c !== king, (c) => CLASSES[c][0] === side || CLASSES[c][1] === 'k');
  }

  // Whoever's pieces are nearer the camera is assumed to have taken the photo.
  const nearness = choice.reduce((sum, c, i) => sum + (c ? (CLASSES[c][0] === 'w' ? 1 : -1) * ((i >> 3) - 3.5) : 0), 0);
  const flipped = nearness < 0;
  const nameOf = (i: number) => {
    const [col, row] = [i % 8, i >> 3];
    return flipped ? squareName(7 - col, 7 - row) : squareName(col, row);
  };
  const pieces = Object.fromEntries(choice.flatMap((c, i) => (c ? [[nameOf(i), CLASSES[c]]] : [])));
  const unsure = choice
    .map((c, i) => ({ square: nameOf(i), sure: turned[i][c] }))
    .filter(({ sure }) => sure < SURE)
    .sort((a, b) => a.sure - b.sure)
    .map(({ square }) => square);

  const squares = Object.fromEntries(allowed.map((o, i): [string, SquareReading] => {
    const ranked = CLASSES.map((_, c) => c).filter((c) => o[c] > 0).sort((a, b) => o[b] - o[a]);
    return [nameOf(i), { guesses: ranked.slice(0, OFFERED).map((c) => CLASSES[c]), box: boxes[inPhoto(i)] }];
  }));
  const setup: Setup = { ...EMPTY, pieces };
  // A photo can't show whose turn it is, unless someone is in check.
  const blackToMove = problemWith(setup) !== null && problemWith({ ...setup, turn: 'b' }) === null;
  return { setup: blackToMove ? { ...setup, turn: 'b' } : setup, unsure, squares, flipped };
}
