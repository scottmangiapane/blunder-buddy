import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { pgnDate, shortDate } from '../core/dates';
import { messageOf } from '../core/errors';
import type { ListedGame } from '../core/lookup';
import type { Site } from '../core/players';
import { SAMPLE_PGN } from '../core/samples';
import { SIDE } from '../core/squares';
import type { Color } from '../core/types';
import {
  accounts, firstList, forgetGame, likelyPlayer, openShared, rememberList, reopenGame, type ListName, type RecentGame,
} from '../state/games';
import { useGameList } from '../state/useGameList';
import { useRecentGames } from '../state/useRecentGames';
import { color, STACK_GAP, textStyle } from '../theme';
import { Button } from './Button';
import { GameRow, GameRows } from './GameRow';
import { RetryError } from './RetryError';
import { Tabs } from './Tabs';
import { UsernameForm } from './UsernameForm';

const SITES: Record<Site, string> = { chesscom: 'Chess.com', lichess: 'Lichess' };
const TABS: [ListName, string][] = [['chesscom', SITES.chesscom], ['lichess', SITES.lichess], ['reviewed', 'Reviewed']];
/** How many reviewed games to show to begin with. */
const FIRST = 10;

/** The person's games: the latest on each site, and the ones reviewed on this device. */
export function GamesPanel() {
  const [list, setList] = useState(firstList);
  const pick = (name: ListName) => {
    setList(name);
    rememberList(name);
  };
  return (
    <View style={styles.stack}>
      <Tabs label="Your games" tabs={TABS} on={list} onChange={pick} />
      {list === 'reviewed' ? <Reviewed /> : <OnSite key={list} site={list} />}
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

function OnSite({ site }: { site: Site }) {
  const [player, setPlayer] = useState(() => accounts()[site]);
  const [asking, setAsking] = useState(!player);
  const hasReviews = useRecentGames().length > 0;
  if (player && !asking) return <Latest key={player} site={site} player={player} onChange={setPlayer} onAsk={() => setAsking(true)} />;
  const submit = (name: string) => {
    setPlayer(name);
    setAsking(false);
  };
  return (
    <View style={styles.stack}>
      <Text style={textStyle.detail}>See your latest {SITES[site]} games here, ready to review. There’s nothing to sign in to.</Text>
      <UsernameForm site={SITES[site]} title="Show" initial={player ?? likelyPlayer(site)} onSubmit={submit} />
      {!hasReviews && <Sample />}
    </View>
  );
}

function Latest({ site, player, onChange, onAsk }: { site: Site; player: string; onChange: (player: string) => void; onAsk: () => void }) {
  const { games, hasMore, loadingMore, failed, retry, more } = useGameList(site, player, useIsFocused());
  const reviewed = useRecentGames();
  const [problem, setProblem] = useState('');

  if (failed?.unknown) {
    return (
      <View style={styles.stack}>
        <Text role="alert" style={textStyle.error}>{failed.message}</Text>
        <UsernameForm site={SITES[site]} title="Show" initial={player} onSubmit={onChange} />
      </View>
    );
  }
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
      <View style={styles.heading}>
        <Text style={styles.name} numberOfLines={1}>{player}</Text>
        <Text role="button" onPress={onAsk} style={[textStyle.action, styles.action]}>Change</Text>
      </View>
      {!!problem && <Text role="alert" style={textStyle.error}>{problem}</Text>}
      {!!games?.length && (
        <GameRows>
          {games.map((game) => (
            <GameRow
              key={game.id}
              white={game.white}
              black={game.black}
              result={game.result}
              accuracy={reviewed.find((r) => r.siteId === game.id)?.accuracy}
              me={sideOf(game.white.name, game.black.name, [player])}
              details={[`${game.speed[0].toUpperCase()}${game.speed.slice(1)}`, shortDate(new Date(game.time))]}
              onPress={() => void review(game)}
            />
          ))}
        </GameRows>
      )}
      {failed ? (
        <RetryError message={failed.message} onRetry={games ? () => void more() : retry} />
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
  const games = useRecentGames();
  const [editing, setEditing] = useState(false);
  const [all, setAll] = useState(false);
  const [names] = useState(() => Object.values(accounts()));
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
  const row = ({ id, headers, accuracy }: RecentGame) => {
    const date = pgnDate(headers.Date);
    const [white, black] = [headers.White ?? SIDE.w, headers.Black ?? SIDE.b];
    return (
      <GameRow
        key={id}
        white={{ name: white, rating: headers.WhiteElo }}
        black={{ name: black, rating: headers.BlackElo }}
        result={headers.Result}
        accuracy={accuracy}
        me={sideOf(white, black, names)}
        details={[date && shortDate(date), !accuracy && 'Review not finished']}
        onPress={() => open(id)}
        onRemove={editing ? () => forgetGame(id) : undefined}
      />
    );
  };
  return (
    <View style={styles.stack}>
      <View style={styles.heading}>
        <Text style={styles.name}>On this device</Text>
        <Text role="button" onPress={() => setEditing(!editing)} style={[textStyle.action, styles.action]}>{editing ? 'Done' : 'Edit'}</Text>
      </View>
      <GameRows>{games.slice(0, all ? undefined : FIRST).map(row)}</GameRows>
      {!all && games.length > FIRST && <Button title={`Show all ${games.length}`} onPress={() => setAll(true)} small />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: STACK_GAP },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { flexShrink: 1, color: color.text, fontSize: 16, fontWeight: '600' },
  // Room to tap.
  action: { paddingVertical: 11, paddingLeft: 14 },
});
