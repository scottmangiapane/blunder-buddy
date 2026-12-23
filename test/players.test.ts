import { expect, it } from 'vitest';
import { countPlayers, knownPlayers, playsBlack, type PlayerCounts } from '../src/core/players';

const game = (White: string, Black: string, Site = 'Chess.com') => ({ White, Black, Site });
const after = (...games: ReturnType<typeof game>[]) => games.reduce<PlayerCounts>(countPlayers, {});

it('learns who uses the device from who keeps turning up', () => {
  const counts = after(game('dad', 'x'), game('y', 'dad'));
  expect(knownPlayers(counts)[0]).toBe('dad');
  expect(playsBlack(game('y', 'dad'), counts)).toBe(true);
  expect(playsBlack(game('dad', 'y'), counts)).toBe(false);
});
it('uses the hint only to break a tie', () => {
  const first = game('Rocky9_11Paul', 'Hulusi-Tmgr');
  expect(playsBlack(first, after(first), 'hulusi-tmgr')).toBe(true);
  expect(playsBlack(first, after(first))).toBe(false);
  expect(playsBlack(first, after(first, game('Rocky9_11Paul', 'z')), 'hulusi-tmgr')).toBe(false);
});
it('ignores other sites and stays small', () => {
  expect(after(game('Morphy', 'Duke', 'Paris'))).toEqual({});
  const many = after(game('dad', 'a'), game('dad', 'b'), ...Array.from({ length: 40 }, (_, i) => game(`w${i}`, `b${i}`)));
  expect(knownPlayers(many)).toHaveLength(20);
  expect(knownPlayers(many)[0]).toBe('dad');
});
