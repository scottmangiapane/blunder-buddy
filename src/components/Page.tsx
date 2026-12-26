import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWide } from '../state/useWide';
import { color, MARGIN, PAGE_WIDTH, textStyle } from '../theme';
import { Header } from './Header';

interface Props {
  /** The home page has none. */
  title?: string;
  intro: string;
  children?: ReactNode;
}

/** Any page without a board: one column that scrolls under the top bar. */
export function Page({ title, intro, children }: Props) {
  const wide = useWide();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Header heading={title ? { title } : undefined} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: MARGIN + bottom }]} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          {wide && !!title && <Text role="heading" style={textStyle.pageTitle}>{title}</Text>}
          <Text style={textStyle.intro}>{intro}</Text>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', padding: MARGIN, gap: 24 },
});
