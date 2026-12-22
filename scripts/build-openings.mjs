// Turns the lichess chess-openings TSVs (CC0) into a position -> [eco, name] lookup.
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';

const out = {};
for (const letter of 'abcde') {
  const rows = readFileSync(new URL(`../data/openings/${letter}.tsv`, import.meta.url), 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const chess = new Chess();
    for (const san of pgn.split(/\s+/)) if (!/^\d+\.+$/.test(san)) chess.move(san);
    // Must match positionKey() in src/core/openings.ts.
    out[chess.fen().split(' ').slice(0, 2).join(' ')] = [eco, name];
  }
}
writeFileSync(new URL('../src/core/openings.json', import.meta.url), JSON.stringify(out));
console.log(`${Object.keys(out).length} positions`);
