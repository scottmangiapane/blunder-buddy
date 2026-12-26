/** What looking up games on Chess.com and Lichess has in common. */

type Remedy = 'retry' | 'player';

export class LookupError extends Error {
  /** What could make it work: trying again later, or naming one of the players. */
  readonly remedy?: Remedy;
  constructor(message: string, remedy?: Remedy) {
    super(message);
    this.remedy = remedy;
  }
}

type Reply = Pick<Response, 'ok' | 'status' | 'json' | 'text'>;
export type Fetch = (url: string, signal: AbortSignal, headers?: Record<string, string>) => Promise<Reply>;

/** How long to wait for a whole answer. Behind a VPN, a phone that's offline would wait forever. */
const TIME_LIMIT = 20_000;

/** Null if there's no such thing. `site` is the name to use in errors. */
export async function get<T>(
  site: string,
  request: (signal: AbortSignal) => Promise<Reply>,
  parse: (reply: Reply) => Promise<T>,
): Promise<T | null> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), TIME_LIMIT);
  try {
    const response = await request(limit.signal);
    if (response.status === 404 || response.status === 410) return null;
    if (response.ok) return await parse(response);
  } catch {
    // Offline, cut off partway, or something in between answered with a page of its own.
    throw new LookupError(`Couldn’t reach ${site}. Check your connection and try again.`, 'retry');
  } finally {
    clearTimeout(timer);
  }
  throw new LookupError(`${site} isn’t answering right now. Try again in a minute.`, 'retry');
}

export interface ListedPlayer {
  name: string;
  rating?: string;
}

/** A game in a list of someone's games. */
export interface ListedGame {
  id: string;
  white: ListedPlayer;
  black: ListedPlayer;
  /** As in a PGN. */
  result: string;
  speed: string;
  /** When it was played, in milliseconds. */
  time: number;
  /** The final position, if the site gave it. */
  fen?: string;
  pgn: string;
}

/** Newest first. `next` gets the ones before these, if there are any. */
export interface GamePage {
  games: ListedGame[];
  next?: () => Promise<GamePage>;
}

export const PAGE_SIZE = 10;

/** Adds a new look at someone's latest games to the ones already listed, keeping any older ones that were loaded. */
export function withLatest(before: GamePage | undefined, latest: GamePage): GamePage {
  const added = before ? latest.games.findIndex((game) => game.id === before.games[0]?.id) : -1;
  if (!before || added < 0) return latest; // there may be games between them
  return added ? { ...before, games: [...latest.games.slice(0, added), ...before.games] } : before;
}
