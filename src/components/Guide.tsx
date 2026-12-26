import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { color, RADIUS, STACK_GAP, textStyle } from '../theme';

/** Parts for the pages that explain how to use this on a phone. */
export function Steps({ title, steps }: { title: string; steps: string[] }) {
  return (
    <View style={styles.section}>
      <Text role="heading" aria-level={2} style={textStyle.heading}>{title}</Text>
      {steps.map((step, i) => (
        <View key={step} style={styles.step}>
          <Text style={styles.number}>{i + 1}</Text>
          <Text style={[textStyle.body, styles.text]}>{step}</Text>
        </View>
      ))}
    </View>
  );
}

/** A link that's the main thing to press. */
export const LinkButton = ({ title, href }: { title: string; href: string }) => <Link href={href} style={styles.button}>{title}</Link>;

const styles = StyleSheet.create({
  section: { gap: STACK_GAP },
  step: { flexDirection: 'row', gap: 12 },
  number: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: color.raised, color: color.text,
    fontSize: 14, fontWeight: '700', lineHeight: 26, textAlign: 'center',
  },
  text: { flex: 1 },
  button: {
    ...textStyle.strong, paddingVertical: 14, borderRadius: RADIUS.control, backgroundColor: color.accent, color: color.onAccent,
    textAlign: 'center',
  },
});
