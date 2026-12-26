import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { messageOf } from '../core/errors';
import { withLatest, type GamePage, type ListedGame } from '../core/lookup';
import type { Site } from '../core/players';
import { listGames, saveAccount } from './games';

/** Coming back to the list after this long checks for new games, from another page or another app. */
const FRESH = 60_000;

interface List extends GamePage {
  time: number;
}
/** Kept until the app or the browser's page is closed, so that going home doesn't start again. */
const lists = new Map<string, List>();
const keyOf = (site: Site, player: string) => `${site} ${player.toLowerCase()}`;

/** Checks that there's such a player, and saves them as the person using this device. */
export async function connect(site: Site, player: string) {
  const page = await listGames(site, player);
  lists.set(keyOf(site, player), { ...page, time: Date.now() });
  saveAccount(site, player);
}

/** Someone's latest games, as many as `count` if there are that many. Uses the list that's being shown if it can. */
export async function latestGames(site: Site, player: string, count: number): Promise<ListedGame[]> {
  const list = lists.get(keyOf(site, player));
  let page: GamePage = list && Date.now() - list.time < FRESH ? list : await listGames(site, player);
  let { games } = page;
  while (games.length < count && page.next) {
    page = await page.next();
    games = [...games, ...page.games];
  }
  return games.slice(0, count);
}

/** Someone's latest games. `active` is false while another page is on top. The site and player can't change. */
export function useGameList(site: Site, player: string, active: boolean) {
  const key = keyOf(site, player);
  const [list, setList] = useState(() => lists.get(key));
  const [failed, setFailed] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);

  const show = useCallback((next: List) => {
    lists.set(key, next);
    setList(next);
    setFailed('');
  }, [key]);
  const fail = (e: unknown) => setFailed(messageOf(e, 'Couldn’t get those games.'));

  /** Only throws if there's still a list to show. */
  const refresh = useCallback(async () => {
    if (!lists.has(key)) setFailed('');
    try {
      const latest = await listGames(site, player);
      show({ ...withLatest(lists.get(key), latest), time: Date.now() });
    } catch (e) {
      if (lists.has(key)) throw e;
      fail(e);
    }
  }, [site, player, key, show]);

  useEffect(() => {
    if (!active) return;
    const check = () => {
      if (Date.now() - (lists.get(key)?.time ?? 0) > FRESH) refresh().catch(() => {}); // the old list will do
    };
    check();
    const listener = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => listener.remove();
  }, [active, key, refresh]);

  const more = async () => {
    if (!list?.next || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await list.next();
      const now = lists.get(key)!;
      // New games may have been added meanwhile. If the whole list was replaced, these don't follow on from it.
      if (now.next === list.next) show({ ...now, games: [...now.games, ...page.games], next: page.next });
    } catch (e) {
      fail(e);
    } finally {
      setLoadingMore(false);
    }
  };
  return { games: list?.games, hasMore: !!list?.next, loadingMore, failed, refresh, more };
}
