import type { Evaluation, Line, Score } from '../core/types';
import { winChance } from '../core/winrate';
import type { Engine, Limits, Position } from './types';

export interface UciTransport {
  send(command: string): void;
  close(): void;
}

export interface InfoLine extends Line {
  depth: number;
  multipv: number;
}

export function parseInfo(line: string, turn: 'w' | 'b'): InfoLine | null {
  if (!line.startsWith('info ') || /\b(lower|upper)bound\b/.test(line)) return null;
  const score = line.match(/ score (cp|mate) (-?\d+)/);
  const pv = line.match(/ pv (.+)$/);
  const depth = line.match(/ depth (\d+)/);
  if (!score || !pv || !depth) return null;
  const value = Number(score[2]) * (turn === 'w' ? 1 : -1) || 0; // no -0
  const s: Score = { type: score[1] as 'cp' | 'mate', value };
  return {
    depth: Number(depth[1]),
    multipv: Number(line.match(/ multipv (\d+)/)?.[1] ?? 1),
    score: s,
    win: winChance(s),
    pv: pv[1].trim().split(/\s+/),
  };
}

/** A search stopped by node count can end mid-depth, so use the deepest one with every line. */
export function pickEvaluation(infos: InfoLine[]): Evaluation | null {
  const byDepth = new Map<number, Map<number, InfoLine>>();
  for (const info of infos) {
    if (!byDepth.has(info.depth)) byDepth.set(info.depth, new Map());
    byDepth.get(info.depth)!.set(info.multipv, info);
  }
  const width = Math.max(0, ...[...byDepth.values()].map((m) => m.size));
  const depth = Math.max(...[...byDepth].filter(([, m]) => m.size === width).map(([d]) => d));
  const found = byDepth.get(depth);
  const lines = [...(found?.values() ?? [])]
    .sort((a, b) => a.multipv - b.multipv)
    .map(({ score, win, pv }) => ({ score, win, pv }));
  if (!lines.length) return null;
  return { score: lines[0].score, win: lines[0].win, depth, lines };
}

export class UciEngine implements Engine {
  private transport: UciTransport;
  private ready: Promise<void>;
  private onLine: (line: string) => void = () => {};
  private onFail: (error: Error) => void = () => {};
  private failure?: Error;

  constructor(connect: (onLine: (line: string) => void, onError: (e: Error) => void) => UciTransport) {
    this.transport = connect(
      (line) => this.onLine(line),
      (error) => this.fail(error),
    );
    this.ready = this.request<void>(['uci'], (line, done) => line === 'uciok' && done()).then(() => {
      this.transport.send('setoption name Hash value 16');
    });
    this.ready.catch(() => {}); // surfaced by analyze()
  }

  async analyze(position: Position, limits: Limits, onUpdate?: (evaluation: Evaluation) => void): Promise<Evaluation> {
    await this.ready;
    const infos: InfoLine[] = [];
    let shown = 0;
    const moves = position.moves.length ? ` moves ${position.moves.join(' ')}` : '';
    return this.request<Evaluation>(
      [
        ...(limits.fresh ? ['ucinewgame'] : []),
        `setoption name MultiPV value ${limits.multiPv}`,
        `position fen ${position.startFen}${moves}`,
        `go nodes ${limits.nodes}`,
      ],
      (line, done, fail) => {
        const info = parseInfo(line, position.turn);
        if (info) infos.push(info);
        if (!line.startsWith('bestmove')) {
          const update = info && onUpdate && pickEvaluation(infos);
          if (update && update.depth > shown) {
            shown = update.depth;
            onUpdate(update);
          }
          return;
        }
        const result = pickEvaluation(infos);
        if (result) done(result);
        else fail(new Error('The engine returned no evaluation.'));
      },
    );
  }

  stop() {
    this.transport.send('stop');
  }

  dispose() {
    this.fail(new Error('Engine stopped.'));
    this.transport.close();
  }

  private request<T>(
    commands: string[],
    handle: (line: string, done: (value: T) => void, fail: (e: Error) => void) => void,
  ): Promise<T> {
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      this.onFail = reject;
      this.onLine = (line) => handle(line, resolve, reject);
      commands.forEach((c) => this.transport.send(c));
    });
  }

  private fail(error: Error) {
    this.failure ??= error;
    this.onFail(this.failure);
  }
}
