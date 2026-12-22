import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { SAMPLE_PGN } from '../core/samples';
import { openGame } from '../state/currentGame';
import { color } from '../theme';
import { Button } from './Button';

export function PgnForm({ initialText = '', initialError = '' }) {
  const [text, setText] = useState(initialText);
  const [error, setError] = useState(initialError);

  const submit = (pgn: string) => {
    try {
      openGame(pgn);
      router.push('/review');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t open that game.');
    }
  };

  return (
    <View style={styles.form}>
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          setError('');
        }}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        placeholder={'Paste a PGN here\n\n1. e4 e5 2. Nf3 …'}
        placeholderTextColor={color.dim}
        aria-label="PGN"
        style={styles.input}
      />
      {!!error && <Text role="alert" style={styles.error}>{error}</Text>}
      <Button title="Review game" primary disabled={!text.trim()} onPress={() => submit(text)} />
      <Button title="Try a sample game" onPress={() => submit(SAMPLE_PGN)} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 12 },
  input: {
    minHeight: 180, padding: 14, borderRadius: 8, borderWidth: 1, borderColor: color.line,
    backgroundColor: color.surface, color: color.text, fontSize: 16, lineHeight: 22, textAlignVertical: 'top',
  },
  error: { color: color.danger, fontSize: 15, lineHeight: 21 },
});
