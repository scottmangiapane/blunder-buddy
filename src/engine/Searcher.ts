import { otherSide, turnOf } from '../core/squares';
import type { Evaluation } from '../core/types';
import { endOf } from '../core/variation';
import { endEval } from '../core/winrate';
import type { Engine, Limits, Position } from './types';

export interface Job {
  key: string;
  fen: string;
  position: Position;
  limits: Limits;
}

export interface Found {
  /** The deepest so far. */
  evaluation: Evaluation;
  /** From the first search to finish here. Moves are graded by this, so that waiting longer doesn't change a grade. */
  graded?: Evaluation;
  /** The largest search finished here. 0 while the first is still running. */
  nodes: number;
}

export type Results = Record<string, Found>;

/** The first few depths flash past and are often wrong. */
const MIN_DEPTH = 8;

interface Listener {
  onResults: (results: Results) => void;
  /** Null when a new attempt starts. */
  onError: (error: unknown) => void;
}

/**
 * Works through a list of positions with one engine, which starts when it's first needed. The list can
 * be replaced at any time: a search that's no longer first is cut short, and nothing finished is redone.
 */
export class Searcher {
  private engine: Engine | null = null;
  private jobs: Job[] = [];
  private current: Job | null = null;
  private alive = true;

  constructor(
    private results: Results,
    private createEngine: () => Engine,
    private listener: Listener,
  ) {}

  /** Most important first. The same position can be listed twice, to come back to it with more nodes. */
  want(jobs: Job[]) {
    this.jobs = jobs;
    if (!this.current) void this.run();
    else if (!this.isFirst(this.current)) this.engine?.stop();
  }

  dispose() {
    this.alive = false;
    this.engine?.dispose();
  }

  private next() {
    return this.jobs.find(({ key, limits }) => (this.results[key]?.nodes ?? 0) < limits.nodes);
  }

  private isFirst({ key, limits }: Job) {
    const next = this.next();
    return next?.key === key && next.limits.nodes === limits.nodes;
  }

  private save(key: string, evaluation: Evaluation, nodes: number) {
    const old = this.results[key];
    const best = old && old.evaluation.depth > evaluation.depth ? old.evaluation : evaluation;
    this.results = { ...this.results, [key]: { evaluation: best, graded: old?.graded ?? (nodes ? evaluation : undefined), nodes: Math.max(nodes, old?.nodes ?? 0) } };
    this.listener.onResults(this.results);
  }

  private async run() {
    this.current = this.next() ?? null;
    if (!this.current) return;
    this.listener.onError(null);
    try {
      for (; this.current; this.current = this.next() ?? null) {
        const job: Job = this.current;
        const end = endOf(job.fen);
        if (end) {
          this.save(job.key, endEval(end, otherSide(turnOf(job.fen))), Infinity);
          continue;
        }
        this.engine ??= this.createEngine();
        const result = await this.engine.analyze(job.position, job.limits, (evaluation) => {
          if (this.alive && this.isFirst(job) && evaluation.depth >= MIN_DEPTH) this.save(job.key, evaluation, 0);
        });
        if (!this.alive) return;
        // Cut short, so it's worth showing but not counted as done.
        this.save(job.key, result, this.isFirst(job) ? job.limits.nodes : 0);
      }
    } catch (error) {
      this.engine?.dispose();
      this.engine = null; // the next list starts a new one
      this.current = null;
      if (this.alive) this.listener.onError(error);
    }
  }
}
