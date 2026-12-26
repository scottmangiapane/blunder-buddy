import type { Game } from './types';

/**
 * The same for every copy of a game, however its PGN is written: the players, the day and the moves.
 * A 53-bit hash (cyrb53), so a mix-up among the few games on a device won't happen.
 */
export function gameId({ headers, startFen, moves }: Game): string {
  const text = [headers.White, headers.Black, headers.Date, startFen, ...moves.map((m) => m.uci)].join('|');
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
