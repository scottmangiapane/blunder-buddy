import { getSharedPayloads } from 'expo-sharing';
import { parseShared } from '../core/chesscom';
import { parseLichess } from '../core/lichess';

/** Sends a shared picture to the photo page, and shared text to the same page that the iOS Shortcut opens. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (new URL(path).hostname !== 'expo-sharing') return path;
    const shared = getSharedPayloads();
    const image = shared.find(({ shareType }) => shareType === 'image');
    const text = shared.filter((item) => item !== image).map(({ value }) => value ?? '').join('\n');
    // A link to the game itself is better than a picture of it.
    // The page gets the picture itself. The time makes each share start afresh, even of the same one.
    if (image && !parseShared(text) && !parseLichess(text)) return `/photo?shared=${Date.now()}`;
    return `/import#game=${encodeURIComponent(text)}`;
  } catch {
    return path;
  }
}
