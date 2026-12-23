// Lists every position in some games, for drawing: node positions.mjs <games.pgn> <positions.json>
import fs from 'node:fs';
import { Chess } from 'chess.js';

const [, , input, output] = process.argv;
const games = fs.readFileSync(input, 'utf8').split(/\n(?=\[Event )/).filter((pgn) => pgn.trim());
const positions = games.flatMap((pgn) => {
  const chess = new Chess();
  chess.loadPgn(pgn);
  return chess.history({ verbose: true }).map((move) => move.after.split(' ')[0]);
});
fs.writeFileSync(output, JSON.stringify(positions));
console.log(positions.length, 'positions');
