import { describe, expect, it } from 'vitest';
import { parseGame } from '../src/core/pgn';

const fromFen = (fen: string, moves: string) => `[SetUp "1"]\n[FEN "${fen}"]\n\n${moves}`;

describe('PGN styles', () => {
  it.each<[string, string, string]>([
    ['side variations', '1. e4 (1. d4 d5 (1... Nf6 2. c4)) e5 2. Nf3 *', 'e4 e5 Nf3'],
    ['move symbols', '1. e4! $1 e5?! $6 2. Nf3 {good} 1/2-1/2', 'e4 e5 Nf3'],
    ['no spaces after numbers', '1.e4 e5 2.Nf3', 'e4 e5 Nf3'],
    ['castling with zeros', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. 0-0 *', 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O'],
    ['line comments', '1. e4 e5 ; a comment\n2. Nf3 *', 'e4 e5 Nf3'],
    ['only the first of two games', '[Event "a"]\n\n1. e4 e5 1-0\n\n[Event "b"]\n\n1. d4 d5 0-1', 'e4 e5'],
    ['promotion', fromFen('8/P3k3/8/8/8/8/4K3/8 w - - 0 1', '1. a8=Q Kd6 *'), 'a8=Q Kd6'],
    ['brackets in a name', '[White "a [b]"]\n\n1. e4 e5 *', 'e4 e5'],
    ['a result in a comment', '1. e4 {White hoped for 1-0 here} e5 2. Nf3 0-1 thanks!', 'e4 e5 Nf3'],
    ['a result in a line comment', '1. e4 ; not 1-0 yet\ne5 2. Nf3 *', 'e4 e5 Nf3'],
    ['a result in a header', '[Event "Won 1-0 today"]\n\n1. e4 e5 *', 'e4 e5'],
    ['a comment before the first move', '1. {[%clk 0:10:00]} {Hi} e4 e5 *', 'e4 e5'],
    ['a comment before any move', '[White "a {b}"]\n\n1. e4 {x} {1. d4 y} 1... {z} e5 2. {q} Nf3 *', 'e4 e5 Nf3'],
    ['a first move by a knight', 'Look: 1.Nf3 d5', 'Nf3 d5'],
    ['long moves', '1. e2-e4 e7-e5 2. Ng1-f3 *', 'e4 e5 Nf3'],
    ['a result right after a comment', '1. e4 e5 {White resigns}1-0 thanks!', 'e4 e5'],
  ])('reads %s', (_, pgn, moves) => {
    expect(parseGame(pgn).moves.map((m) => m.san).join(' ')).toBe(moves);
  });

  it('reads clocks beside engine comments', () => {
    const game = parseGame('1. e4 { [%eval 0.17] [%clk 0:10:00] } 1... c5 { [%eval 0.19] [%clk 0:09:58] } *');
    expect(game.moves.map((m) => m.clock)).toEqual(['0:10:00', '0:09:58']);
  });
  it('reads escaped quotes in headers', () => {
    expect(parseGame('[Event "The \\"Big\\" one"]\n[White "a"]\n\n1. e4 *').headers).toMatchObject({ Event: 'The \'Big\' one', White: 'a' });
  });
  it('knows a draw by repetition', () => {
    expect(parseGame('1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 *').end).toBe('draw');
  });
  it('refuses Chess960', () => {
    const fen = 'bqnbrnkr/pppppppp/8/8/8/8/PPPPPPPP/BQNBRNKR w HEhe - 0 1';
    expect(() => parseGame(`[Variant "Chess960"]\n${fromFen(fen, '1. e4 e5 *')}`)).toThrow(/variant/);
  });
});
