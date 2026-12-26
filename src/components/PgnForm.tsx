import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { messageOf } from '../core/errors';
import { LookupError } from '../core/lookup';
import { isPosition } from '../core/position';
import { openShared } from '../state/games';
import { color, STACK_GAP, textStyle } from '../theme';
import { Button } from './Button';
import { UsernameForm } from './UsernameForm';

/** Asks who played, for a link that can't be found from the players seen so far. */
export function PlayerForm({ text, reason, replace }: { text: string; reason: string; replace?: boolean }) {
  const [error, setError] = useState(reason);
  const [busy, setBusy] = useState(false);

  const submit = async (player: string) => {
    setBusy(true);
    try {
      const page = await openShared(text, player);
      if (replace) router.replace(page);
      else router.push(page);
    } catch (e) {
      setError(messageOf(e, 'Couldn’t open that game.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <Text role="alert" style={textStyle.body}>{error}</Text>
      <UsernameForm site="Chess.com" title={busy ? 'Finding…' : 'Find game'} busy={busy} onSubmit={(player) => void submit(player)} />
    </View>
  );
}

export function PgnForm({ initialText = '', initialError = '' }) {
  const [asking, setAsking] = useState('');
  const [text, setText] = useState(initialText);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  const submit = async (shared: string) => {
    if (busy || !shared.trim()) return;
    setBusy(true);
    setError('');
    setAsking('');
    try {
      router.push(await openShared(shared));
    } catch (e) {
      if (e instanceof LookupError && e.remedy === 'player') setAsking(e.message);
      else setError(messageOf(e, 'Couldn’t open that game.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={(t) => {
            setText(t);
            setError('');
            setAsking('');
          }}
          // Takes a whole PGN, but looks like one line, and Enter sends it.
          multiline
          blurOnSubmit
          onSubmitEditing={() => void submit(text)}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          placeholder="Game link, PGN or FEN"
          placeholderTextColor={color.dim}
          aria-label="Game"
          style={[textStyle.input, styles.paste]}
        />
        {!asking && <Button title={busy ? 'Finding…' : isPosition(text) ? 'Analyze' : 'Review'} primary disabled={busy || !text.trim()} onPress={() => void submit(text)} />}
      </View>
      {!!error && <Text role="alert" style={textStyle.error}>{error}</Text>}
      {!!asking && <PlayerForm text={text} reason={asking} />}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: STACK_GAP },
  row: { flexDirection: 'row', gap: 8 },
  paste: { flex: 1, minWidth: 0 },
});
