import { Pressable, StyleSheet, Text } from 'react-native';
import { PRESSED, textStyle } from '../theme';

/** A button that's only a word or two, for the end of a heading. It can be pressed from well outside the text. */
export function TextButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable role="button" aria-label={title} onPress={onPress} style={({ pressed }) => [styles.button, pressed && PRESSED]}>
      <Text style={textStyle.action}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 56 high, but only takes up 44. The sides reach into the page's margin.
  button: { paddingVertical: 18, marginVertical: -6, paddingHorizontal: 14, marginRight: -14 },
});
