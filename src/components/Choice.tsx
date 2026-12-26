import { Pressable, StyleSheet, Text } from 'react-native';
import { color, RADIUS, textStyle } from '../theme';

/** One of a few things to pick from, side by side. */
export function Choice({ title, on, role, onPress }: { title: string; on: boolean; role: 'radio' | 'checkbox'; onPress: () => void }) {
  return (
    <Pressable role={role} aria-label={title} aria-checked={on} onPress={onPress} style={[styles.choice, on && styles.on]}>
      <Text style={[textStyle.label, on && { color: color.accent }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choice: {
    flexGrow: 1, flexBasis: '45%', minHeight: 44, paddingHorizontal: 8, borderRadius: RADIUS.control, borderWidth: 1, borderColor: color.line,
    alignItems: 'center', justifyContent: 'center',
  },
  on: { backgroundColor: color.raised, borderColor: color.accent },
});
