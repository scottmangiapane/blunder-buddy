import { useSyncExternalStore } from 'react';
import { onOtherTab, read, write } from './storage';

/** Something saved on the device that pages show, and that they see change. */
export interface Kept<T> {
  /** The same object until it changes. */
  get: () => T;
  /** Reads it again first, in case another tab has written since. */
  update: (change: (now: T) => T) => void;
  subscribe: (listener: () => void) => () => void;
  empty: T;
}

export function kept<T>(key: string, empty: T): Kept<T> {
  let value: T | null = null;
  const listeners = new Set<() => void>();
  const changed = () => {
    value = null;
    listeners.forEach((listener) => listener());
  };
  onOtherTab(key, changed);
  const fresh = () => read<T>(key) ?? empty;
  return {
    get: () => (value ??= fresh()),
    update: (change) => {
      write(key, change(fresh()));
      changed();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    empty,
  };
}

/** Empty while prerendering. */
export const useKept = <T>({ subscribe, get, empty }: Kept<T>) => useSyncExternalStore(subscribe, get, () => empty);
