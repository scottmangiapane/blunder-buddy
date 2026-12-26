import { gameAccuracy } from '../core/accuracy';
import { fetchSharedPgn, listChesscomGames, parseShared } from '../core/chesscom';
import { reviewGame } from '../core/classify';
import { gameId } from '../core/gameId';
import { fetchLichessPgn, listLichessGames, parseLichess } from '../core/lichess';
import type { GamePage } from '../core/lookup';
import { hasPgn, parseGame } from '../core/pgn';
import { checkFen, isPosition, positionLink } from '../core/position';
import { countPlayers, knownPlayers, playsBlack, siteIdOf, siteOf, type PlayerCounts, type Site } from '../core/players';
import type { Color, Evaluation, Game, MoveReview } from '../core/types';
import { kept } from './kept';
import { read, readForTab, remove, write, writeForTab } from './storage';
import { request } from './request';

/** The ID of the game being reviewed. */
const CURRENT = 'blunder-buddy:current';
/** What the list of recent reviews shows, newest first. Each game is saved separately, because they're big. */
const RECENT = 'blunder-buddy:recent';
const MAX_RECENT = 50;
const LAST_LIST = 'blunder-buddy:last-list';
const PLAYERS: Record<Site, string> = { chesscom: 'blunder-buddy:players', lichess: 'blunder-buddy:lichess-players' };
const keyOf = (id: string) => `blunder-buddy:game:${id}`;

interface Saved {
  pgn: string;
  /** Once the review is finished. */
  evals?: Evaluation[];
  /** A player named by the link or the user, who may be the person using this device. */
  hint?: string;
}

export interface RecentGame {
  id: string;
  /** The site's own ID for it, if it came from one. */
  siteId?: string;
  /** The final position. Older ones don't have it. */
  fen?: string;
  /** Only the ones that the list shows. */
  headers: Record<string, string>;
  /** Once the review is finished. */
  accuracy?: Record<Color, number | undefined>;
}

const LISTED = ['White', 'Black', 'WhiteElo', 'BlackElo', 'Result', 'Date'];

export const recentGames = kept<RecentGame[]>(RECENT, []);

/** The username on each site of the person using this device, for the sites they've connected. */
export const accounts = kept<Partial<Record<Site, string>>>('blunder-buddy:accounts', {});

const playerCounts = (site?: Site) => (site && read<PlayerCounts>(PLAYERS[site])) ?? {};

/** Makes this the game to show, and the first in the list. Makes room by forgetting the oldest. */
function keep(game: Game, { evals, hint }: Omit<Saved, 'pgn'>) {
  const id = gameId(game);
  const before = read<Saved>(keyOf(id));
  const saved: Saved = { pgn: game.pgn, evals: evals ?? before?.evals, hint: hint ?? before?.hint };
  const accuracy = saved.evals && gameAccuracy(game, reviewGame(game, saved.evals, null).moves as MoveReview[]);
  const headers = Object.fromEntries(LISTED.flatMap((name) => (game.headers[name] ? [[name, game.headers[name]]] : [])));
  recentGames.update((before) => {
    const list = [{ id, siteId: siteIdOf(game.headers), fen: game.moves.at(-1)!.after, headers, accuracy }, ...before.filter((g) => g.id !== id)];
    const forgetOldest = () => remove(keyOf(list.pop()!.id));
    while (list.length > MAX_RECENT) forgetOldest();
    while (!write(keyOf(id), saved) && list.length > 1) forgetOldest();
    return list;
  });
  writeForTab(CURRENT, id);
}

export function forgetGame(id: string) {
  remove(keyOf(id));
  recentGames.update((list) => list.filter((g) => g.id !== id));
}

/** Makes a game from the list the one to show. */
export const reopenGame = (id: string) => writeForTab(CURRENT, id);

/** The game in some text, looked up if it's only a link, and which player the link or the user named. */
async function findGame(text: string, player?: string): Promise<{ game: Game; hint?: string }> {
  if (!hasPgn(text)) {
    const chesscom = parseShared(text);
    if (chesscom) {
      const { chesscom: account } = accounts.get();
      const known = new Set([...(account ? [account] : []), ...knownPlayers(playerCounts('chesscom'))]);
      const pgn = await fetchSharedPgn(chesscom, { named: player, known: [...known] }, request);
      return { game: parseGame(pgn), hint: player ?? chesscom.linkPlayer };
    }
    const lichess = parseLichess(text);
    if (lichess) {
      const game = parseGame(await fetchLichessPgn(lichess.id, request));
      return { game, hint: lichess.side && game.headers[lichess.side === 'w' ? 'White' : 'Black'] };
    }
  }
  return { game: parseGame(text), hint: player };
}

/**
 * Gets the page to open for a PGN, any text with a Chess.com or Lichess game link, or a FEN. Games are saved
 * for the review screen; a position is all in the link. Throws an Error with a readable message.
 */
export async function openShared(text: string, player?: string): Promise<'/review' | `/analyze#${string}`> {
  if (isPosition(text)) return positionLink('analyze', checkFen(text));
  const { game, hint } = await findGame(text, player);
  const site = siteOf(game.headers);
  if (site && !read(keyOf(gameId(game)))) write(PLAYERS[site], countPlayers(playerCounts(site), game.headers));
  keep(game, { hint });
  return '/review';
}

export function currentGame(): { game: Game; evals: Evaluation[]; flipped: boolean } | null {
  const id = readForTab<string>(CURRENT);
  const saved = id && read<Saved>(keyOf(id));
  if (!saved) return null;
  try {
    const game = parseGame(saved.pgn);
    const flipped = playsBlack(game.headers, playerCounts(siteOf(game.headers)), saved.hint);
    return { game, evals: saved.evals ?? [], flipped };
  } catch {
    return null;
  }
}

/** Makes this the game to show, with its evaluations once they're all known. */
export const saveGame = (game: Game, evals?: Evaluation[]) => keep(game, { evals });

/** Who might be using this device, going by the games opened on it. */
export const likelyPlayer = (site: Site): string => knownPlayers(playerCounts(site))[0] ?? '';

/** Someone's latest games. */
export const listGames = (site: Site, player: string): Promise<GamePage> =>
  (site === 'lichess' ? listLichessGames : listChesscomGames)(player, request);

export const saveAccount = (site: Site, player: string) => accounts.update((all) => ({ ...all, [site]: player }));

/** Forgets the username, including that it's likely to be theirs. The games they reviewed stay. */
export function disconnect(site: Site) {
  const player = accounts.get()[site]?.toLowerCase();
  accounts.update((all) => ({ ...all, [site]: undefined }));
  write(PLAYERS[site], Object.fromEntries(Object.entries(playerCounts(site)).filter(([name]) => name.toLowerCase() !== player)));
}

/** The lists on the home page: the latest games on each connected site, and the reviewed ones. */
export type ListName = Site | 'reviewed';

/** The list to start with: the last one they looked at, if they have it. */
export function firstList(): ListName | undefined {
  const { chesscom, lichess } = accounts.get();
  const last = read<ListName>(LAST_LIST);
  if (last === 'reviewed' || (last && accounts.get()[last])) return last;
  if (chesscom) return 'chesscom';
  if (lichess) return 'lichess';
  return recentGames.get().length ? 'reviewed' : undefined;
}
export const rememberList = (name: ListName) => void write(LAST_LIST, name);
