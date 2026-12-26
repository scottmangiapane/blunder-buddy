import { useCallback, useEffect, useState } from 'react';
import { messageOf } from '../core/errors';
import { LookupError, type GamePage } from '../core/lookup';
import type { Site } from '../core/players';
import { listGames } from './games';

/** Coming back to the list after this long checks for new games. */
const FRESH = 60_000;

interface List extends GamePage {
  time: number;
}
/** Kept until the app or the browser's page is closed, so that going home doesn't start again. */
const lists = new Map<string, List>();

interface Failure {
  message: string;
  /** There's nobody by that name, so trying again won't help. */
  unknown: boolean;
}

/** Someone's latest games. `active` is false while another page is on top. The site and player can't change. */
export function useGameList(site: Site, player: string, active: boolean) {
  const key = `${site} ${player.toLowerCase()}`;
  const [list, setList] = useState(() => lists.get(key));
  const [failed, setFailed] = useState<Failure | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const show = useCallback((next: List) => {
    lists.set(key, next);
    setList(next);
    setFailed(null);
  }, [key]);
  const fail = (e: unknown) =>
    setFailed({ message: messageOf(e, 'Couldn’t get those games.'), unknown: e instanceof LookupError && e.remedy === 'player' });

  const refresh = useCallback(() => {
    listGames(site, player).then((page) => {
      const before = lists.get(key);
      const same = before && before.games[0]?.id === page.games[0]?.id;
      // If there's nothing new, keeps any older games that were loaded.
      show({ ...(same ? before : page), time: Date.now() });
    }, (e: unknown) => {
      if (!lists.has(key)) fail(e); // otherwise there's still a list to show
    });
  }, [site, player, key, show]);

  useEffect(() => {
    if (active && Date.now() - (lists.get(key)?.time ?? 0) > FRESH) refresh();
  }, [active, key, refresh]);

  const retry = () => {
    setFailed(null);
    refresh();
  };
  const more = async () => {
    if (!list?.next || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await list.next();
      show({ games: [...list.games, ...page.games], next: page.next, time: list.time });
    } catch (e) {
      fail(e);
    } finally {
      setLoadingMore(false);
    }
  };
  return { games: list?.games, hasMore: !!list?.next, loadingMore, failed, retry, more };
}
