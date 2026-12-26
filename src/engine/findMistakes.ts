import { MISTAKE_LOSS } from '../core/classify';
import { turnOf } from '../core/squares';
import type { Color, Evaluation, Game } from '../core/types';
import { endEval, forColor } from '../core/winrate';
import type { Engine, Limits } from './types';

/** Barely looks at each move. It misses few real mistakes, and whatever it finds is then checked. */
const QUICK: Limits = { nodes: 20_000, multiPv: 1 };
/** Enough lines for every move there can be that isn't a mistake, and one to compare them with. */
const CHECK: Limits = { nodes: 300_000, multiPv: 3, fresh: true };
const REPLY: Limits = { nodes: 150_000, multiPv: 1, fresh: true };

/** With more such moves than this there's nothing to find. */
const MAX_GOOD = 2;
/** Moves by either side to leave out, because so few mistakes are this early. */
const OPENING = 4;

export interface Mistake {
  /** How many moves were played before it. */
  ply: number;
  /** The position it was played in, and the one it led to. */
  before: Evaluation;
  after: Evaluation;
  /** How much better the best move was than this, and than the moves that would also have been mistakes. */
  clarity: number;
}

/** Someone's clear mistakes in a game, where only one or two moves weren't mistakes. */
export async function findMistakes(game: Game, me: Color, engines: Engine[]): Promise<Mistake[]> {
  const { moves, startFen, end } = game;
  const uci = moves.map((m) => m.uci);
  const pov = (e: { win: number }) => forColor(e.win, me);
  /** Whether it threw away something worth having. */
  const matters = (before: Evaluation, after: Evaluation) =>
    pov(before) - pov(after) > MISTAKE_LOSS && pov(before) >= 0.35 && pov(after) <= 0.8;
  const evaluate = async (ply: number, limits: Limits, engine: Engine): Promise<Evaluation> => {
    if (ply === moves.length && end) return endEval(end, moves[ply - 1].color);
    return engine.analyze({ startFen, moves: uci.slice(0, ply), turn: turnOf(ply ? moves[ply - 1].after : startFen) }, limits);
  };

  const mine = moves.flatMap((m, i) => (m.color === me && i >= OPENING ? [i] : []));
  const positions = [...new Set(mine.flatMap((i) => [i, i + 1]))];
  const quick: Evaluation[] = [];
  // Each engine gets one stretch of the game, because what it remembers helps with the next position.
  const stretch = Math.ceil(positions.length / engines.length);
  await Promise.all(engines.map(async (engine, n) => {
    for (const ply of positions.slice(n * stretch, (n + 1) * stretch)) quick[ply] = await evaluate(ply, QUICK, engine);
  }));

  const suspects = mine.filter((i) => quick[i].lines[0]?.pv[0] !== uci[i] && matters(quick[i], quick[i + 1]));
  const found: Mistake[] = [];
  await Promise.all(engines.map(async (engine) => {
    for (let ply = suspects.shift(); ply !== undefined; ply = suspects.shift()) {
      const before = await evaluate(ply, CHECK, engine);
      const after = await evaluate(ply + 1, REPLY, engine);
      const good = before.lines.filter((line) => pov(before) - pov(line) <= MISTAKE_LOSS);
      const next = before.lines[good.length];
      if (!matters(before, after) || good.length > MAX_GOOD || !next || good.some((line) => line.pv[0] === uci[ply])) continue;
      found.push({ ply, before, after, clarity: pov(before) - Math.max(pov(after), pov(next)) });
    }
  }));
  return found.sort((a, b) => a.ply - b.ply);
}
