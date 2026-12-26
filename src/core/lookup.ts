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
export type Fetch = (url: string, headers?: Record<string, string>) => Promise<Reply>;

/** Null if there's no such thing. `site` is the name to use in errors. */
export async function get<T>(
  site: string,
  request: () => Promise<Reply>,
  parse: (reply: Reply) => Promise<T>,
): Promise<T | null> {
  try {
    const response = await request();
    if (response.status === 404 || response.status === 410) return null;
    if (response.ok) return await parse(response);
  } catch {
    // Offline, cut off partway, or something in between answered with a page of its own.
    throw new LookupError(`Couldn’t reach ${site}. Check your connection and try again.`, 'retry');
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
