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

export const write = (key: string, value: unknown) => Storage.setItemSync(key, JSON.stringify(value));

export const readForTab = read;
export const writeForTab = write;
