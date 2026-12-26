import { Platform } from 'react-native';
import type { Fetch } from '../core/lookup';

/**
 * Lichess takes Android's usual name, "okhttp", for a crawler, and hides players' games from it. Browsers have
 * a name of their own, and Lichess refuses requests from them that change it.
 */
const NAME: Record<string, string> = Platform.OS === 'web' ? {} : { 'User-Agent': 'BlunderBuddy/1.0' };

export const request: Fetch = (url, signal, headers) =>
  fetch(url, { signal, headers: url.startsWith('https://lichess.org/') ? { ...headers, ...NAME } : headers });
