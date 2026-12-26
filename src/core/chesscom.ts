/** Finds games through Chess.com's public API, which lists them by player and month. */
import { get as lookUp, LookupError, PAGE_SIZE, type Fetch, type GamePage, type ListedGame } from './lookup';

const API = 'https://api.chess.com/pub/player';
const MAX_MONTHS = 12;
/** Known players are only guesses, so they get few requests before we ask instead: 8 at most. */
const MAX_GUESSES = 2;
const GUESS_MONTHS = 3;

interface SharedGame {
  id: string;
  daily: boolean;
  /** Against a bot. The API leaves these out. */
  bot: boolean;
  /** Only a hint: the wording around the link is Chess.com's to change. */
  players: string[];
  /** The one named by the link itself. */
  linkPlayer?: string;
}

/**
 * Finds a Chess.com game link anywhere in some text. Some links name a player ("?username=a"), and
 * some messages name both ("a vs b").
 */
export function parseShared(text: string): SharedGame | null {
  const link = text.match(/chess\.com\/((?:[\w-]+\/)*(?:game|live|daily)\/(?:[\w-]+\/)*)(\d{5,})/i);
  if (!link) return null;
  const names = text.replace(/https?:\/\/\S+/g, ' ').match(/([\w-]+)(?:\s*\(\d+\))?\s+vs?\.?\s+([\w-]+)/i);
  const rest = text.slice(link.index! + link[0].length);
  const linkPlayer = rest.match(/^[^\s?#]*\?(?:[^\s#]*&)?username=([\w-]+)/i)?.[1];
  return {
    id: link[2],
    daily: /daily/i.test(link[1]),
    bot: /computer/i.test(link[1]),
    players: [...(linkPlayer ? [linkPlayer] : []), ...(names ? [names[1], names[2]] : [])],
    linkPlayer,
  };
}

interface ApiPlayer {
  username: string;
  rating?: number;
  result: string;
}

interface ApiGame {
  url: string;
  pgn?: string;
  /** The final position. */
  fen?: string;
  rules: string;
  time_class: string;
  /** In seconds. */
  end_time: number;
  white: ApiPlayer;
  black: ApiPlayer;
}

const get = <T>(path: string, fetcher: Fetch) => lookUp('Chess.com', (signal) => fetcher(`${API}/${path}`, signal), (r) => r.json() as Promise<T>);

/** The months this player has games in, newest first, or null if there's no such player. */
async function monthsOf(player: string, fetcher: Fetch): Promise<string[] | null> {
  const list = await get<{ archives: string[] }>(`${encodeURIComponent(player.toLowerCase())}/games/archives`, fetcher);
  // Use only the date, so a response can't send us to another address.
  return list && list.archives.flatMap((month) => month.match(/\/(\d{4}\/\d{2})$/)?.[1] ?? []).reverse();
}

const gamesIn = async (player: string, month: string, fetcher: Fetch) =>
  (await get<{ games: ApiGame[] }>(`${encodeURIComponent(player.toLowerCase())}/games/${month}`, fetcher))?.games ?? [];

const idOf = (game: ApiGame) => game.url.split('/').pop() ?? '';

/** The game's PGN, null if this player's games don't include it, or undefined if there's no such player. */
async function findIn(
  player: string,
  shared: SharedGame,
  months: number,
  fetcher: Fetch,
): Promise<string | null | undefined> {
  const all = await monthsOf(player, fetcher);
  if (!all) return undefined;
  for (const month of all.slice(0, months)) {
    const games = await gamesIn(player, month, fetcher);
    const found = games.find((g) => idOf(g) === shared.id);
    if (found) {
      if (found.rules !== 'chess' || !found.pgn) {
        throw new LookupError('That game is a chess variant, which can’t be reviewed yet.');
      }
      return found.pgn;
    }
    // Live games are numbered in order, so an older one here means it isn't in earlier months.
    const isOlder = (g: ApiGame) => g.url.includes('/live/') && Number(idOf(g)) < Number(shared.id);
    if (!shared.daily && games.some(isOlder)) break;
  }
  return null;
}

interface Candidates {
  /** Typed in by the user for this game. */
  named?: string;
  /** Players from games opened before, likeliest first. */
  known?: string[];
}

export async function fetchSharedPgn(
  shared: SharedGame,
  { named, known = [] }: Candidates,
  fetcher: Fetch,
): Promise<string> {
  if (shared.bot) {
    throw new LookupError('Chess.com doesn’t share games against bots. Copy the game’s PGN and paste it here instead.');
  }
  const said = named ? [named] : shared.players;
  const tried = new Set<string>();
  let saidExists = false;
  for (const player of [...said, ...known.slice(0, MAX_GUESSES)]) {
    if (tried.has(player.toLowerCase())) continue;
    tried.add(player.toLowerCase());
    const isSaid = said.includes(player);
    const pgn = await findIn(player, shared, isSaid ? MAX_MONTHS : GUESS_MONTHS, fetcher);
    if (pgn) return pgn;
    if (pgn === null && isSaid) saidExists = true;
    // The user told us who played, so guessing at others won't help.
    if (named && saidExists) break;
  }
  if (named && !saidExists) throw new LookupError(`There’s no Chess.com player called ${named}.`, 'player');
  if (named) {
    throw new LookupError(
      `That game isn’t in ${named}’s recent games. If it just finished, try again in a minute.`,
      'player',
    );
  }
  if (saidExists) {
    throw new LookupError('Chess.com hasn’t listed that game yet. If it just finished, try again in a minute.', 'retry');
  }
  throw new LookupError('Enter the Chess.com username of either player to find this game.', 'player');
}

const describe = ({ username, rating }: ApiPlayer) => ({ name: username, rating: rating?.toString() });

const listed = (g: ApiGame): ListedGame => ({
  id: idOf(g),
  white: describe(g.white),
  black: describe(g.black),
  result: g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2',
  speed: g.time_class,
  time: g.end_time * 1000,
  fen: g.fen,
  pgn: g.pgn!,
});

/** Someone's latest games. Variants are left out. */
export async function listChesscomGames(player: string, fetcher: Fetch): Promise<GamePage> {
  const months = await monthsOf(player, fetcher);
  if (!months) throw new LookupError(`There’s no Chess.com player called ${player}.`, 'player');
  /** `ready` is games already fetched but not shown, because a month can have hundreds. */
  const page = async (ready: ListedGame[], left: string[]): Promise<GamePage> => {
    let used = 0;
    while (ready.length < PAGE_SIZE && used < Math.min(left.length, GUESS_MONTHS)) {
      const games = await gamesIn(player, left[used++], fetcher);
      const newest = games.filter((g) => g.rules === 'chess' && g.pgn).map(listed).sort((a, b) => b.time - a.time);
      ready = [...ready, ...newest];
    }
    const [rest, monthsLeft] = [ready.slice(PAGE_SIZE), left.slice(used)];
    return {
      games: ready.slice(0, PAGE_SIZE),
      next: rest.length || monthsLeft.length ? () => page(rest, monthsLeft) : undefined,
    };
  };
  return page([], months);
}
