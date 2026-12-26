import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, RADIUS, textStyle } from '../theme';

interface Props<Name extends string> {
  label: string;
  tabs: [name: Name, title: string][];
  on: Name;
  onChange: (name: Name) => void;
}

/** Switches between a few lists that share a space. */
export function Tabs<Name extends string>({ label, tabs, on, onChange }: Props<Name>) {
  return (
    <View role="tablist" aria-label={label} style={styles.tabs}>
      {tabs.map(([name, title]) => (
        <Pressable
          key={name}
          role="tab"
          aria-label={title}
          aria-selected={name === on}
          onPress={() => onChange(name)}
          style={[styles.tab, name === on && styles.on]}
        >
          <Text style={[styles.text, name === on && { color: color.text }]} numberOfLines={1}>{title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', padding: 4, borderRadius: RADIUS.card, backgroundColor: color.surface },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.control },
  on: { backgroundColor: color.raised },
  text: { ...textStyle.label, color: color.dim },
});
