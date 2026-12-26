import { useEffect, useState } from 'react';
import { messageOf } from '../core/errors';
import type { Site } from '../core/players';
import { accounts } from './games';
import { asMine, PRACTICE_GAMES, type MyGame } from './practice';
import { latestGames } from './useGameList';

async function find(): Promise<MyGame[]> {
  const connected = Object.entries(accounts.get()).filter((entry): entry is [Site, string] => !!entry[1]);
  const lists = await Promise.all(connected.map(async ([site, player]) => asMine(await latestGames(site, player, PRACTICE_GAMES), player)));
  return lists.flat().sort((a, b) => b.time - a.time).slice(0, PRACTICE_GAMES);
}

/** The person's latest games from every site they've connected, newest first, found again each time it's `active`. */
export function useMyGames(active: boolean) {
  const [games, setGames] = useState<MyGame[]>();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active) return;
    let wanted = true;
    find().then(
      (found) => wanted && setGames(found),
      (e: unknown) => wanted && setError(messageOf(e, 'Couldn’t get your games.')),
    );
    return () => {
      wanted = false;
    };
  }, [active, attempt]);
  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  return { games, error, retry };
}
