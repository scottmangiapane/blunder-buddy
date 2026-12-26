import { useCallback, useState, type ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PullContext, type Refresh } from '../state/pullToRefresh';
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
  const [refresh, setRefresh] = useState<Refresh | null>(null);
  // Wrapped, because setting state to a function would call it.
  const provide = useCallback((next: Refresh | null) => setRefresh(() => next), []);
  const [refreshing, setRefreshing] = useState(false);
  const pull = () => {
    if (!refresh) return;
    setRefreshing(true);
    void refresh().finally(() => setRefreshing(false));
  };
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Header heading={title ? { title } : undefined} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: MARGIN + bottom }]}
        keyboardShouldPersistTaps="handled"
        // Browsers have their own. It's turned off instead of left out, because adding it later would start the page again.
        refreshControl={Platform.OS === 'web' ? undefined : (
          <RefreshControl
            enabled={!!refresh}
            refreshing={refreshing}
            onRefresh={pull}
            colors={[color.accent]}
            tintColor={color.accent}
            progressBackgroundColor={color.surface}
          />
        )}
      >
        <View style={{ gap: 8 }}>
          {wide && !!title && <Text role="heading" style={textStyle.pageTitle}>{title}</Text>}
          <Text style={textStyle.intro}>{intro}</Text>
        </View>
        <PullContext.Provider value={provide}>{children}</PullContext.Provider>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', padding: MARGIN, gap: 24 },
});
