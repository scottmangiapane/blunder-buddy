import { afterEach, describe, expect, it, vi } from 'vitest';

/** Loads a fresh copy, as a new page would, with this as both of the browser's stores. */
async function load(get: () => unknown) {
  vi.resetModules();
  for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { configurable: true, get });
  return import('../src/state/storage.web');
}

const originals = ['localStorage', 'sessionStorage'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
afterEach(() => {
  for (const [name, original] of originals) {
    if (original) Object.defineProperty(globalThis, name, original);
    else Reflect.deleteProperty(globalThis, name);
  }
});

describe('storage in a browser', () => {
  it('keeps things for this visit when storage is blocked', async () => {
    const { readForTab, writeForTab } = await load(() => {
      throw new Error('SecurityError');
    });
    expect(readForTab('game')).toBeNull();
    writeForTab('game', { pgn: '1. e4' });
    expect(readForTab('game')).toEqual({ pgn: '1. e4' });
  });

  it('gives the newest when storage is full, not what was there before', async () => {
    let full = true;
    const kept = new Map([['game', '"old"']]);
    const { read, readForTab, writeForTab } = await load(() => ({
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, raw: string) => {
        if (full) throw new Error('QuotaExceededError');
        kept.set(key, raw);
      },
    }));
    expect(readForTab('game')).toBe('old');
    writeForTab('game', 'new');
    expect(readForTab('game')).toBe('new');
    full = false;
    writeForTab('game', 'newer');
    expect([read('game'), kept.get('game')]).toEqual(['newer', '"newer"']);
  });
});
