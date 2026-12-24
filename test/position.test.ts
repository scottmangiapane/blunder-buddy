import { describe, expect, it } from 'vitest';
import { checkFen, EMPTY, findFen, isPosition, parseSetup, place, positionLink, problemWith, relocate, rotate, sideOf, START_FEN, toFen } from '../src/core/position';

const ENDGAME = '8/5k2/8/8/3P4/8/4K3/8 b - - 12 60';

describe('finding a FEN', () => {
  it('copes with links, missing fields and surrounding text', () => {
    expect(findFen(`look: ${ENDGAME}, wow`)).toBe(ENDGAME);
    expect(findFen('8/5k2/8/8/3P4/8/4K3/8')).toBe('8/5k2/8/8/3P4/8/4K3/8 w - - 0 1');
    expect(findFen('8/5k2/8/8/3P4/8/4K3/8 b')).toBe('8/5k2/8/8/3P4/8/4K3/8 b - - 0 1');
    expect(findFen('8/5k2/8/8/3P4/8/4K3/8 was hard')).toBe('8/5k2/8/8/3P4/8/4K3/8 w - - 0 1');
    const encoded = encodeURIComponent(ENDGAME);
    expect(findFen(`https://www.chess.com/analysis?fen=${encoded}&x=1`)).toBe(ENDGAME);
    expect(findFen(`https://www.chess.com/analysis?fen=${encoded.replace(/%20/g, '+')}`)).toBe(ENDGAME);
    expect(findFen(`https://lichess.org/analysis/standard/${START_FEN.replace(/ /g, '_')}`)).toBe(START_FEN);
    expect(findFen(positionLink('setup', ENDGAME))).toBe(ENDGAME);
    expect(findFen(positionLink('setup', ENDGAME, 'w'))).toBe(ENDGAME);
  });
  it('remembers whose side the board is seen from', () => {
    expect(sideOf(positionLink('analyze', ENDGAME, 'w'))).toBe('w');
    expect(sideOf(positionLink('analyze', ENDGAME, 'b'))).toBe('b');
    expect(sideOf(positionLink('analyze', ENDGAME))).toBeUndefined();
  });
  it('takes text for a position only if there’s no game in it', () => {
    expect(isPosition(ENDGAME)).toBe(true);
    expect(isPosition(`https://www.chess.com/game/live/190478347090 ${ENDGAME}`)).toBe(false);
    expect(isPosition(`[FEN "${ENDGAME}"]\n\n1. d5`)).toBe(false);
    expect(isPosition('hello')).toBe(false);
  });
  it('ignores games, links and dates', () => {
    expect(findFen('1. e4 e5 2. Nf3 1/2-1/2')).toBeNull();
    expect(findFen('https://www.chess.com/game/live/190478347090 1/2/3/4/5')).toBeNull();
  });
});

describe('setting up', () => {
  it('round-trips', () => {
    for (const fen of [START_FEN, ENDGAME, 'rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 3']) {
      expect(toFen(parseSetup(fen))).toBe(fen);
    }
  });
  it('drops castling and en passant that the pieces rule out', () => {
    expect(toFen(relocate(parseSetup(START_FEN), 'h1', 'h4'))).toContain(' w Qkq ');
    expect(checkFen('4k3/8/8/8/8/8/8/4K3 w KQkq e6 0 1')).toBe('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  });
  it('keeps one king a side, and takes pieces off', () => {
    const two = place(place(EMPTY, 'e1', 'wk'), 'c3', 'wk');
    expect(two.pieces).toEqual({ c3: 'wk' });
    expect(relocate(two, 'c3', null).pieces).toEqual({});
    expect(relocate(two, 'c3', 'c3')).toBe(two);
  });
});

describe('impossible positions', () => {
  it.each([
    ['8/8/8/8/8/8/8/4K3 w - - 0 1', 'Black needs a king.'],
    ['4k3/8/8/8/8/8/8/K3K3 w - - 0 1', 'White can only have one king.'],
    ['P3k3/8/8/8/8/8/8/4K3 w - - 0 1', 'Pawns can’t be on the first or last rank.'],
    ['4k3/8/8/8/P7/P7/PPPPPPPP/4K3 w - - 0 1', 'White can’t have more than 8 pawns.'],
    ['4k3/8/8/8/N7/NNNNNNNN/PPPPPPPP/4K3 w - - 0 1', 'White can’t have more than 16 pieces.'],
    ['4k3/8/8/8/8/8/4R3/4K3 w - - 0 1', 'Black is in check, so it can’t be White’s turn.'],
    ['8/8/8/3kK3/8/8/8/8 w - - 0 1', 'Black is in check, so it can’t be White’s turn.'],
    ['4k3/8/8/8/8/8/8/4K4 w - - 0 1', 'That FEN is broken: rank 1 doesn’t have 8 squares.'],
  ])('%s', (fen, message) => {
    expect(() => checkFen(fen)).toThrow(message);
  });
  it('allows checks, mates and extra queens', () => {
    expect(problemWith(parseSetup('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1'))).toBeNull();
    expect(problemWith(parseSetup('R3k3/7R/8/8/8/8/8/4K3 b - - 0 1'))).toBeNull();
    expect(problemWith(parseSetup('4k3/8/8/8/8/QQQQQQQ1/PPPPPPPP/4K3 b - - 0 1'))).toBeNull();
  });
});

it('rotates a quarter clockwise', () => {
  const corner = place(EMPTY, 'a1', 'wr');
  const once = rotate(corner);
  expect(Object.keys(once.pieces)).toEqual(['a8']);
  expect(rotate(rotate(rotate(once))).pieces).toEqual(corner.pieces);
});
