/** How many games opened on this device each player on a site was in, least likely "me" first. */
export type PlayerCounts = Record<string, number>;

type Headers = Record<string, string>;

export type Site = 'chesscom' | 'lichess';

/** Where a game was played, if it's somewhere that people have usernames. */
export function siteOf({ Site: site = '' }: Headers): Site | undefined {
  if (/chess\.com/i.test(site)) return 'chesscom';
  return /lichess\.org/i.test(site) ? 'lichess' : undefined;
}

/** The site's own ID for a game, which is the end of its address. Chess.com and Lichess put that in different places. */
export function siteIdOf(headers: Headers): string | undefined {
  const site = siteOf(headers);
  const address = site === 'lichess' ? headers.Site : site && headers.Link;
  return address?.match(/([a-z\d]+)\/?$/i)?.[1];
}

export function countPlayers(counts: PlayerCounts, headers: Headers): PlayerCounts {
  const next = new Map(Object.entries(counts));
  for (const name of [headers.White, headers.Black]) {
    if (!name) continue;
    const count = (next.get(name) ?? 0) + 1;
    next.delete(name); // so the newest go last
    next.set(name, count);
  }
  const ranked = [...next].reverse().sort((a, b) => b[1] - a[1]).slice(0, 20);
  return Object.fromEntries(ranked.reverse());
}

/** Likeliest first. */
export const knownPlayers = (counts: PlayerCounts) => Object.keys(counts).reverse();

/** Whoever is in more games than anyone else. Nobody after only one game, because it could be either player. */
export function clearLeader(counts: PlayerCounts): string | undefined {
  const [first, second] = knownPlayers(counts);
  return counts[first] > (counts[second] ?? 1) ? first : undefined;
}

/**
 * Whether to open the game from Black's side. Whoever has been in more games is taken to be the
 * person using this device. If that's a tie, `hint` is a name from the link or typed in.
 */
export function playsBlack({ White = '', Black = '' }: Headers, counts: PlayerCounts, hint?: string): boolean {
  const [white, black] = [counts[White] ?? 0, counts[Black] ?? 0];
  if (white !== black) return black > white;
  return !!hint && hint.toLowerCase() === Black.toLowerCase();
}
