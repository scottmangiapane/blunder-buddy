import { expect, it } from 'vitest';
import { clearLeader, countPlayers, knownPlayers, playsBlack, siteIdOf, siteOf, type PlayerCounts } from '../src/core/players';

const game = (White: string, Black: string, Site = 'Chess.com') => ({ White, Black, Site });
const after = (...games: ReturnType<typeof game>[]) => games.reduce<PlayerCounts>(countPlayers, {});

it('learns who uses the device from who keeps turning up', () => {
  const counts = after(game('dad', 'x'), game('y', 'dad'));
  expect(knownPlayers(counts)[0]).toBe('dad');
  expect(playsBlack(game('y', 'dad'), counts)).toBe(true);
  expect(playsBlack(game('dad', 'y'), counts)).toBe(false);
});
it('names someone only when they’re clearly ahead', () => {
  expect(clearLeader({})).toBeUndefined();
  expect(clearLeader(after(game('dad', 'x')))).toBeUndefined();
  expect(clearLeader(after(game('dad', 'x'), game('x', 'dad')))).toBeUndefined();
  expect(clearLeader(after(game('dad', 'x'), game('x', 'dad'), game('y', 'dad')))).toBe('dad');
});
it('uses the hint only to break a tie', () => {
  const first = game('Rocky9_11Paul', 'Hulusi-Tmgr');
  expect(playsBlack(first, after(first), 'hulusi-tmgr')).toBe(true);
  expect(playsBlack(first, after(first))).toBe(false);
  expect(playsBlack(first, after(first, game('Rocky9_11Paul', 'z')), 'hulusi-tmgr')).toBe(false);
});
it('knows which sites have usernames', () => {
  expect(siteOf(game('a', 'b'))).toBe('chesscom');
  expect(siteOf(game('a', 'b', 'https://lichess.org/game/q7ZvsdUF'))).toBe('lichess');
  expect(siteOf(game('Morphy', 'Duke', 'Paris'))).toBeUndefined();
  expect(siteOf({})).toBeUndefined();
});
it('finds the site’s own ID for a game', () => {
  expect(siteIdOf({ Site: 'Chess.com', Link: 'https://www.chess.com/game/live/190000000050' })).toBe('190000000050');
  expect(siteIdOf({ Site: 'https://lichess.org/game/q7ZvsdUF' })).toBe('q7ZvsdUF');
  expect(siteIdOf({ Site: 'https://lichess.org/q7ZvsdUF' })).toBe('q7ZvsdUF');
  expect(siteIdOf({ Site: 'Chess.com' })).toBeUndefined();
  expect(siteIdOf({ Site: 'Paris' })).toBeUndefined();
});
it('stays small', () => {
  const many = after(game('dad', 'a'), game('dad', 'b'), ...Array.from({ length: 40 }, (_, i) => game(`w${i}`, `b${i}`)));
  expect(knownPlayers(many)).toHaveLength(20);
  expect(knownPlayers(many)[0]).toBe('dad');
});
