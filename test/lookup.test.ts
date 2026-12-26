import { describe, expect, it, vi } from 'vitest';
import { get, withLatest, type GamePage, type ListedGame } from '../src/core/lookup';

const next = async (): Promise<GamePage> => ({ games: [] });
const page = (ids: string, more?: GamePage['next']): GamePage => ({ games: [...ids].map((id) => ({ id }) as ListedGame), next: more });
const ids = ({ games }: GamePage) => games.map((game) => game.id).join('');

describe('get', () => {
  it('gives up on an answer that never comes', async () => {
    vi.useFakeTimers();
    try {
      const silent = (signal: AbortSignal) => new Promise<Response>((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
      const result = expect(get('Lichess', silent, (r) => r.text())).rejects.toThrow('Couldn’t reach Lichess.');
      await vi.advanceTimersByTimeAsync(20_000);
      await result;
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('withLatest', () => {
  it('adds new games, and keeps older ones that were loaded', () => {
    const list = withLatest(page('cba', next), page('edc'));
    expect(ids(list)).toBe('edcba');
    expect(list.next).toBe(next);
  });
  it('changes nothing when there are no new games', () => {
    const before = page('cba', next);
    expect(withLatest(before, page('cb'))).toBe(before);
  });
  it('starts again when there may be games in between, or there were none', () => {
    expect(ids(withLatest(page('cba'), page('hgf')))).toBe('hgf');
    expect(ids(withLatest(page(''), page('a')))).toBe('a');
    expect(ids(withLatest(undefined, page('a')))).toBe('a');
  });
});
