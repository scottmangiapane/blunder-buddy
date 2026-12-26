import Storage from 'expo-sqlite/kv-store';

// The mobile app. There are no tabs, so everything is kept in one place.
export function read<T>(key: string): T | null {
  try {
    const raw = Storage.getItemSync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Whether there was room. Always, on a phone. */
export function write(key: string, value: unknown): boolean {
  Storage.setItemSync(key, JSON.stringify(value));
  return true;
}
export const remove = (key: string) => void Storage.removeItemSync(key);

/** There are no tabs, so this never happens. */
export const onOtherTab: (key: string, listener: () => void) => void = () => {};

export const readForTab = read;
export const writeForTab = write;
