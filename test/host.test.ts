import { describe, expect, it } from 'vitest';
import { Host } from '../src/host/host';

const POSITION = { startFen: 'x', moves: [], turn: 'w' as const };
const LIMITS = { nodes: 1, multiPv: 1 };

function setup() {
  const host = new Host();
  const sent: { id: number; name: string; args: unknown[]; updates: boolean }[] = [];
  return { host, sent, ready: () => host.ready((request) => sent.push(JSON.parse(request))) };
}

describe('Host', () => {
  it('holds requests until the web view has loaded', async () => {
    const { host, sent, ready } = setup();
    const photo = host.call('openPhoto', ['file.jpg']);
    expect(sent).toEqual([]);
    ready();
    expect(sent).toEqual([{ id: 1, name: 'openPhoto', args: ['file.jpg'], updates: false }]);
    await host.events.onResult(1, { width: 3, height: 4 });
    expect(await photo).toEqual({ width: 3, height: 4 });
  });

  it('keeps answers apart, and only asks for updates that are used', async () => {
    const { host, sent, ready } = setup();
    ready();
    const updates: unknown[] = [];
    const first = host.call('analyze', [1, POSITION, LIMITS], (update) => updates.push(update));
    const second = host.call('analyze', [2, POSITION, LIMITS]);
    expect(sent.map((request) => request.updates)).toEqual([true, false]);
    await host.events.onUpdate(1, 'deeper');
    await host.events.onFailure(2, 'Broken.');
    await host.events.onResult(1, 'done');
    await expect(second).rejects.toThrow('Broken.');
    expect([await first, updates]).toEqual(['done', ['deeper']]);
  });

  it('fails what was running when the web view restarts, and works again', async () => {
    const { host, sent, ready } = setup();
    ready();
    const lost = host.call('findBoard', []);
    ready();
    await expect(lost).rejects.toThrow('interrupted');
    void host.call('findBoard', []);
    expect(sent.map(({ id }) => id)).toEqual([1, 2]);
  });

  it('holds requests while the web view is closed', async () => {
    const { host, sent, ready } = setup();
    ready();
    const lost = host.call('findBoard', []);
    host.closed();
    await expect(lost).rejects.toThrow('interrupted');
    const next = host.call('findBoard', []);
    expect(sent.map(({ id }) => id)).toEqual([1]);
    ready();
    expect(sent.map(({ id }) => id)).toEqual([1, 2]);
    await host.events.onResult(2, 'found');
    expect(await next).toBe('found');
  });
});
