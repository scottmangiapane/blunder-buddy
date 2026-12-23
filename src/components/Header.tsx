import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color } from '../theme';
import { Logo } from './Logo';

export const HEADER_HEIGHT = 44;

interface Props {
  /** Leaves out the name, to make room for other text. */
  compact?: boolean;
  children?: ReactNode;
}

/** The top row of every page but the home page. The logo goes home, and Back returns from there. */
export function Header({ compact, children }: Props) {
  return (
    <View style={styles.row}>
      <Link href="/" push asChild>
        <Pressable aria-label="Blunder Buddy home" style={styles.home}>
          <Logo size={36} />
          {!compact && <Text style={styles.name}>Blunder Buddy</Text>}
        </Pressable>
      </Link>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: HEADER_HEIGHT },
  // At least 44 each way, to be easy to tap.
  home: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, minWidth: 44 },
  name: { color: color.text, fontSize: 18, fontWeight: '800' },
});
