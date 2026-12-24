import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { messageOf } from '../core/errors';
import { LookupError } from '../core/chesscom';
import { hasPgn } from '../core/pgn';
import { findFen } from '../core/position';
import { openShared } from '../state/currentGame';
import { color, STACK_GAP, textStyle } from '../theme';
import { Button } from './Button';

/** Asks who played, for a link that can't be found from the players seen so far. */
export function PlayerForm({ text, reason, replace }: { text: string; reason: string; replace?: boolean }) {
  const [name, setName] = useState('');
  const [error, setError] = useState(reason);
  const [busy, setBusy] = useState(false);
  const player = name.trim().replace(/^@/, '');

  const submit = async () => {
    if (!player || busy) return;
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
      <TextInput
        value={name}
        onChangeText={setName}
        onSubmitEditing={() => void submit()}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        placeholder="Chess.com username"
        placeholderTextColor={color.dim}
        aria-label="Chess.com username"
        style={styles.input}
      />
      <Button title={busy ? 'Finding your game…' : 'Find game'} primary disabled={busy || !player} onPress={() => void submit()} />
    </View>
  );
}

export function PgnForm({ initialText = '', initialError = '' }) {
  const [asking, setAsking] = useState('');
  const [text, setText] = useState(initialText);
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  const isPosition = !hasPgn(text) && !!findFen(text);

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
          placeholder="Chess.com link, PGN or FEN"
          placeholderTextColor={color.dim}
          aria-label="Game"
          style={[styles.input, styles.paste]}
        />
        {!asking && <Button title={busy ? 'Finding…' : isPosition ? 'Analyze' : 'Review'} primary disabled={busy || !text.trim()} onPress={() => void submit(text)} />}
      </View>
      {!!error && <Text role="alert" style={textStyle.error}>{error}</Text>}
      {!!asking && <PlayerForm text={text} reason={asking} />}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: STACK_GAP },
  row: { flexDirection: 'row', gap: 8 },
  input: {
    height: 50, paddingHorizontal: 14, paddingVertical: 13, borderRadius: 8, borderWidth: 1, borderColor: color.line,
    backgroundColor: color.surface, color: color.text, fontSize: 16, lineHeight: 22, textAlignVertical: 'top',
  },
  paste: { flex: 1, minWidth: 0 },
});
