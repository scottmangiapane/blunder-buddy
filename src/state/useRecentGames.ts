import { useSyncExternalStore } from 'react';
import { onRecentGames, recentGames, type RecentGame } from './games';

const NONE: RecentGame[] = [];

/** The games reviewed on this device, newest first. None while prerendering. */
export const useRecentGames = () => useSyncExternalStore(onRecentGames, recentGames, () => NONE);
