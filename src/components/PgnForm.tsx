import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { messageOf } from '../core/errors';
import { LookupError } from '../core/chesscom';
import { hasPgn } from '../core/pgn';
import { findFen } from '../core/position';
import { SAMPLE_PGN } from '../core/samples';
import { openShared } from '../state/currentGame';
import { color } from '../theme';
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
      <Text role="alert" style={styles.ask}>{error}</Text>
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
        style={[styles.input, styles.single]}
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
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setError('');
          setAsking('');
        }}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        placeholder="Paste a Chess.com game link, a PGN or a FEN"
        placeholderTextColor={color.dim}
        aria-label="Game"
        style={styles.input}
      />
      {!!error && <Text role="alert" style={styles.error}>{error}</Text>}
      {asking ? (
        <PlayerForm text={text} reason={asking} />
      ) : (
        <Button title={busy ? 'Finding your game…' : isPosition ? 'Analyze position' : 'Review game'} primary disabled={busy || !text.trim()} onPress={() => submit(text)} />
      )}
      <Button title="Read a board from a photo" disabled={busy} onPress={() => router.push('/photo')} />
      <Button title="Set up a position" disabled={busy} onPress={() => router.push('/setup')} />
      <Button title="Try a sample game" disabled={busy} onPress={() => submit(SAMPLE_PGN)} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  input: {
    minHeight: 180, padding: 14, borderRadius: 8, borderWidth: 1, borderColor: color.line,
    backgroundColor: color.surface, color: color.text, fontSize: 16, lineHeight: 22, textAlignVertical: 'top',
  },
  single: { minHeight: 50 },
  ask: { color: color.text, fontSize: 16, lineHeight: 23 },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
});
