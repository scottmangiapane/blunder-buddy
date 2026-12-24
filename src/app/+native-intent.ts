import { getSharedPayloads } from 'expo-sharing';

/** Sends whatever was shared from another app to the same page that the iOS Shortcut opens. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (new URL(path).hostname !== 'expo-sharing') return path;
    const text = getSharedPayloads().map(({ value }) => value ?? '').join('\n');
    return `/import#game=${encodeURIComponent(text)}`;
  } catch {
    return path;
  }
}
