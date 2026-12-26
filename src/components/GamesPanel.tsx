import { router, useIsFocused } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { pgnDate, shortDate } from '../core/dates';
import { messageOf } from '../core/errors';
import type { ListedGame } from '../core/lookup';
import type { Site } from '../core/players';
import { SAMPLE_PGN } from '../core/samples';
import { SIDE } from '../core/squares';
import type { Color } from '../core/types';
import {
  accounts, firstList, forgetGame, openShared, recentGames, rememberList, reopenGame, type ListName, type RecentGame,
} from '../state/games';
import { useKept } from '../state/kept';
import { asMine, PRACTICE_GAMES } from '../state/practice';
import { usePullToRefresh } from '../state/pullToRefresh';
import { useGameList } from '../state/useGameList';
import { usePuzzleSearch } from '../state/usePuzzleSearch';
import { STACK_GAP, textStyle } from '../theme';
import { Accounts, SITE_NAMES, SITES } from './Accounts';
import { Button } from './Button';
import { GameRow, GameRows } from './GameRow';
import { RetryError } from './RetryError';
import { Tabs } from './Tabs';

/** How many reviewed games to show to begin with. */
const FIRST = 10;

/** How many mistakes to find ahead of time, so that practice can start straight away. The practice page finds the rest. */
const READY = 5;

/** The person's games: the latest on each site they've connected, and the ones reviewed on this device. */
export function GamesPanel() {
  const connected = useKept(accounts);
  const hasReviews = useKept(recentGames).length > 0;
  const [picked, setPicked] = useState(firstList);
  const [managing, setManaging] = useState(false);
  const sites = SITES.filter((site) => connected[site]);
  const pick = (name: ListName) => {
    setPicked(name);
    setManaging(false);
    rememberList(name);
  };

  if (managing || (!sites.length && !hasReviews)) {
    return (
      <View style={styles.stack}>
        <Accounts onConnect={pick} />
        {managing ? <Button title="Done" onPress={() => setManaging(false)} small /> : <Sample />}
      </View>
    );
  }
  const list = picked === 'reviewed' || (picked && connected[picked]) ? picked : (sites[0] ?? 'reviewed');
  const player = list !== 'reviewed' && connected[list];
  const tabs: [ListName, string][] = [...sites.map((site): [ListName, string] => [site, SITE_NAMES[site]]), ['reviewed', 'Reviewed']];
  return (
    <View style={styles.stack}>
      {sites.length > 0 && <Button title="Practice your mistakes" primary onPress={() => router.push('/practice')} />}
      {sites.length > 0 && <Tabs label="Your games" tabs={tabs} on={list} onChange={pick} />}
      {player ? (
        <Latest key={`${list} ${player}`} site={list} player={player} onManage={() => setManaging(true)} />
      ) : (
        <Reviewed />
      )}
      {!sites.length && <Button title="Connect Chess.com or Lichess" onPress={() => setManaging(true)} />}
    </View>
  );
}

/** Which of the players has one of these names. */
function sideOf(white: string, black: string, names: string[]): Color | undefined {
  const isMe = (name: string) => names.some((n) => n.toLowerCase() === name.toLowerCase());
  return isMe(white) ? 'w' : isMe(black) ? 'b' : undefined;
}

function Sample() {
  return (
    <Text role="button" onPress={() => void openShared(SAMPLE_PGN).then(router.push)} style={textStyle.loneLink}>
      Try a sample game
    </Text>
  );
}

function ListHeading({ title, action, onPress }: { title: string; action: string; onPress: () => void }) {
  return (
    <View style={styles.heading}>
      <Text style={[textStyle.strong, { flexShrink: 1 }]} numberOfLines={1}>{title}</Text>
      <Text role="button" onPress={onPress} style={[textStyle.action, styles.action]}>{action}</Text>
    </View>
  );
}

function Latest({ site, player, onManage }: { site: Site; player: string; onManage: () => void }) {
  const active = useIsFocused();
  const { games, hasMore, loadingMore, failed, refresh, more } = useGameList(site, player, active);
  usePuzzleSearch(useMemo(() => games && asMine(games.slice(0, PRACTICE_GAMES), player), [games, player]), active, READY);
  const reviewed = useKept(recentGames);
  const [problem, setProblem] = useState('');

  usePullToRefresh(useCallback(async () => {
    setProblem('');
    try {
      await refresh();
    } catch (e) {
      setProblem(messageOf(e, 'Couldn’t check for new games.'));
    }
  }, [refresh]));

  const review = async (game: ListedGame) => {
    setProblem('');
    try {
      router.push(await openShared(game.pgn, player));
    } catch (e) {
      setProblem(messageOf(e, 'Couldn’t open that game.'));
    }
  };
  return (
    <View style={styles.stack}>
      <ListHeading title={player} action="Accounts" onPress={onManage} />
      {!!problem && <Text role="alert" style={textStyle.error}>{problem}</Text>}
      {!!games?.length && (
        <GameRows>
          {games.map((game) => (
            <GameRow
              key={game.id}
              white={game.white}
              black={game.black}
              result={game.result}
              fen={game.fen}
              accuracy={reviewed.find((r) => r.siteId === game.id)?.accuracy}
              me={sideOf(game.white.name, game.black.name, [player])}
              details={[`${game.speed[0].toUpperCase()}${game.speed.slice(1)}`, shortDate(new Date(game.time))]}
              onPress={() => void review(game)}
            />
          ))}
        </GameRows>
      )}
      {failed ? (
        <RetryError message={failed} onRetry={() => void (games ? more() : refresh())} />
      ) : !games ? (
        <Text role="status" style={textStyle.detail}>Getting your games…</Text>
      ) : hasMore ? (
        <Button title={loadingMore ? 'Getting more…' : 'Show more'} disabled={loadingMore} onPress={() => void more()} small />
      ) : (
        !games.length && <Text style={textStyle.detail}>There are no games to review yet.</Text>
      )}
    </View>
  );
}

function Reviewed() {
  const games = useKept(recentGames);
  const [editing, setEditing] = useState(false);
  const [all, setAll] = useState(false);
  const [names] = useState(() => Object.values(accounts.get()));
  if (!games.length) {
    return (
      <View style={styles.stack}>
        <Text style={textStyle.detail}>Games you review are kept here, on this device, so you can come back to them.</Text>
        <Sample />
      </View>
    );
  }
  const open = (id: string) => {
    reopenGame(id);
    router.push('/review');
  };
  const row = ({ id, fen, headers, accuracy }: RecentGame) => {
    const date = pgnDate(headers.Date);
    const [white, black] = [headers.White ?? SIDE.w, headers.Black ?? SIDE.b];
    return (
      <GameRow
        key={id}
        white={{ name: white, rating: headers.WhiteElo }}
        black={{ name: black, rating: headers.BlackElo }}
        result={headers.Result}
        fen={fen}
        accuracy={accuracy}
        me={sideOf(white, black, names)}
        details={[date && shortDate(date), !accuracy && 'Not finished']}
        onPress={() => open(id)}
        onRemove={editing ? () => forgetGame(id) : undefined}
      />
    );
  };
  return (
    <View style={styles.stack}>
      <ListHeading title="On this device" action={editing ? 'Done' : 'Edit'} onPress={() => setEditing(!editing)} />
      <GameRows>{games.slice(0, all ? undefined : FIRST).map(row)}</GameRows>
      {!all && games.length > FIRST && <Button title={`Show all ${games.length}`} onPress={() => setAll(true)} small />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: STACK_GAP },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Room to tap.
  action: { paddingVertical: 12, paddingLeft: 14 },
});
