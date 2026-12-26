import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color, STACK_GAP, textStyle } from '../theme';
import { Header } from './Header';
import { Logo } from './Logo';

interface Props {
  title: string;
  intro: string;
  /** The home page has the logo by its title instead of a link to itself. */
  home?: boolean;
  children?: ReactNode;
}

export function Page({ title, intro, home, children }: Props) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView contentContainerStyle={[styles.content, home && { paddingTop: 48 }]} keyboardShouldPersistTaps="handled">
        {!home && <Header />}
        <View style={{ gap: 8 }}>
          <View style={styles.heading}>
            {home && <Logo size={52} />}
            <Text role="heading" style={styles.title}>{title}</Text>
          </View>
          <Text style={textStyle.intro}>{intro}</Text>
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Part of a page, under its own heading. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: STACK_GAP }}>
      <Text role="heading" aria-level={2} style={textStyle.title}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 20, paddingTop: 12, gap: 24 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { flexShrink: 1, color: color.text, fontSize: 32, fontWeight: '800' },
});
