import type { HostCalls, HostEvents, Request } from './calls';

interface Waiting {
  resolve: (result: never) => void;
  reject: (error: Error) => void;
  onUpdate?: (update: never) => void;
}

type Send = (request: string) => void;

/** The app's end of the line to the web view, which may still be loading or have just been restarted. */
export class Host {
  private send: Send | null = null;
  private lastId = 0;
  private waiting = new Map<number, Waiting>();
  private queue: string[] = [];

  call<Name extends keyof HostCalls>(
    name: Name,
    args: Parameters<HostCalls[Name]>,
    onUpdate?: (update: never) => void,
  ): Promise<ReturnType<HostCalls[Name]>> {
    const id = ++this.lastId;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject, onUpdate });
      const request = JSON.stringify({ id, name, args, updates: !!onUpdate } satisfies Request);
      if (this.send) this.send(request);
      else this.queue.push(request);
    });
  }

  /** Asks without needing to know how it went. */
  tell<Name extends keyof HostCalls>(name: Name, args: Parameters<HostCalls[Name]>) {
    this.call(name, args).catch(() => {});
  }

  /** The web view has loaded. If it's not the first time, it crashed, and forgot what it was asked. */
  ready(send: Send) {
    this.closed();
    this.send = send;
    this.queue.splice(0).forEach(send);
  }

  /** The web view is gone, along with what it was asked. Anything asked from now on waits for the next one. */
  closed() {
    if (!this.send) return;
    this.send = null;
    const lost = [...this.waiting.values()];
    this.waiting.clear();
    lost.forEach(({ reject }) => reject(new Error('That was interrupted. Please try again.')));
  }

  events: Omit<HostEvents, 'onReady'> = {
    onUpdate: async (id, update) => this.waiting.get(id)?.onUpdate?.(update as never),
    onResult: async (id, result) => this.take(id)?.resolve(result as never),
    onFailure: async (id, message) => this.take(id)?.reject(new Error(message)),
  };

  private take(id: number) {
    const found = this.waiting.get(id);
    this.waiting.delete(id);
    return found;
  }
}

export const host = new Host();
