import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { shortDate } from '../core/dates';
import { messageOf } from '../core/errors';
import { LookupError, type GamePage, type ListedGame } from '../core/lookup';
import type { Site } from '../core/players';
import { lastAccount, likelyPlayer, listGames, openShared, type Account } from '../state/games';
import { color, STACK_GAP, textStyle } from '../theme';
import { Button } from '../components/Button';
import { Choice } from '../components/Choice';
import { GameRow } from '../components/GameRow';
import { RetryError } from '../components/RetryError';

const SITES: Record<Site, string> = { chesscom: 'Chess.com', lichess: 'Lichess' };

/** Lists someone's latest games, starting with whoever it was last time. */
export function GamePicker() {
  const [shown, setShown] = useState<Account | null>(lastAccount);
  const [site, setSite] = useState<Site>(shown?.site ?? 'chesscom');
  const [name, setName] = useState(() => likelyPlayer(site));
  const player = name.trim().replace(/^@/, '');

  const pick = (next: Site) => {
    if (next === site) return;
    const likely = likelyPlayer(next);
    setSite(next);
    setName(likely);
    setShown(likely ? { site: next, player: likely } : null);
  };
  const show = () => {
    if (player) setShown({ site, player });
  };

  return (
    <View style={{ gap: STACK_GAP }}>
      <View role="radiogroup" aria-label="Where you play" style={styles.row}>
        {(Object.keys(SITES) as Site[]).map((key) => (
          <Choice key={key} role="radio" title={SITES[key]} on={site === key} onPress={() => pick(key)} />
        ))}
      </View>
      <View style={styles.row}>
        <TextInput
          value={name}
          onChangeText={setName}
          onSubmitEditing={show}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          placeholder={`${SITES[site]} username`}
          placeholderTextColor={color.dim}
          aria-label={`${SITES[site]} username`}
          style={[textStyle.input, styles.name]}
        />
        <Button title="Show" primary disabled={!player} onPress={show} />
      </View>
      {shown && <Results key={`${shown.site} ${shown.player}`} account={shown} />}
    </View>
  );
}

function Results({ account }: { account: Account }) {
  const [games, setGames] = useState<ListedGame[]>([]);
  /** Gets the next games: the latest ones to begin with. */
  const [next, setNext] = useState<GamePage['next']>(() => () => listGames(account));
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState<{ message: string; retry: boolean } | null>(null);
  const [problem, setProblem] = useState('');

  const load = useCallback((get: NonNullable<GamePage['next']>) => {
    get().then(
      (page) => {
        setGames((before) => [...before, ...page.games]);
        setNext(() => page.next);
      },
      (e: unknown) => setFailed({
        message: messageOf(e, 'Couldn’t get those games.'),
        retry: !(e instanceof LookupError && e.remedy === 'player'),
      }),
    ).finally(() => setBusy(false));
  }, []);

  // Only the first page. `next` is a different function after that.
  useEffect(() => load(() => listGames(account)), [load, account]);

  const more = () => {
    if (!next || busy) return;
    setBusy(true);
    setFailed(null);
    load(next);
  };
  const review = async (game: ListedGame) => {
    try {
      router.push(await openShared(game.pgn, account.player));
    } catch (e) {
      setProblem(messageOf(e, 'Couldn’t open that game.'));
    }
  };

  return (
    <View style={{ gap: STACK_GAP }}>
      {!!problem && <Text role="alert" style={textStyle.error}>{problem}</Text>}
      {games.map((game) => (
        <GameRow
          key={game.id}
          white={game.white}
          black={game.black}
          result={game.result}
          detail={`${game.speed[0].toUpperCase()}${game.speed.slice(1)} · ${shortDate(new Date(game.time))}`}
          onPress={() => void review(game)}
        />
      ))}
      {busy ? (
        <Text role="status" style={textStyle.detail}>Getting games…</Text>
      ) : failed ? (
        failed.retry ? <RetryError message={failed.message} onRetry={more} /> : <Text role="alert" style={textStyle.error}>{failed.message}</Text>
      ) : next ? (
        <Button title="Show more" onPress={more} />
      ) : (
        !games.length && <Text style={textStyle.detail}>{account.player} has no games to review yet.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  name: { flex: 1, minWidth: 0 },
});
