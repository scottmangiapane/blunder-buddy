import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { color, textStyle } from '../theme';
import { Button } from './Button';

interface Props {
  /** The name of the site it's for. */
  site: string;
  initial?: string;
  title: string;
  /** For the button, when its title isn't clear on its own. */
  label?: string;
  busy?: boolean;
  onSubmit: (player: string) => void;
}

/** Asks for a username on one of the sites. */
export function UsernameForm({ site, initial = '', title, label, busy, onSubmit }: Props) {
  const [name, setName] = useState(initial);
  const player = name.trim().replace(/^@/, '');
  const submit = () => {
    if (player && !busy) onSubmit(player);
  };
  return (
    <View style={styles.row}>
      <TextInput
        value={name}
        onChangeText={setName}
        onSubmitEditing={submit}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        placeholder={`${site} username`}
        placeholderTextColor={color.dim}
        aria-label={`${site} username`}
        style={[textStyle.input, styles.name]}
      />
      <Button title={title} label={label} primary disabled={busy || !player} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  name: { flex: 1, minWidth: 0 },
});
