import { type ComponentRef, type ReactNode, type Ref, useEffect } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color } from '../theme';
import { EVAL_BAR_WIDTH } from './EvalBar';

/** `rows` is the height of everything on the board's side, in squares, if more than the board's 8. */
export function useBoardSize(rows = 8) {
  const { width, height } = useWindowDimensions();
  // Side by side needs enough height for the summary and the moves; otherwise everything scrolls.
  const wide = width >= 900 && height >= 720;
  const tall = (height - (wide ? 150 : 260)) * (8 / rows);
  const room = wide ? Math.min(tall, width - 480) : Math.min(width - EVAL_BAR_WIDTH, tall, 640);
  // Short windows, like a phone on its side, scroll instead of shrinking the board to nothing.
  return { wide, size: 8 * Math.floor(Math.max(240, room) / 8) };
}

interface Keys {
  back: () => void;
  forward: () => void;
  first: () => void;
  last: () => void;
}

export function useArrowKeys({ back, forward, first, last }: Keys, active = true) {
  useEffect(() => {
    if (Platform.OS !== 'web' || !active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const action = { ArrowLeft: back, ArrowRight: forward, Home: first, End: last }[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back, forward, first, last, active]);
}

interface Props {
  wide: boolean;
  /** Of the panel beside the board. */
  height: number;
  header: ReactNode;
  board: ReactNode;
  children: ReactNode;
  /** Scrolls on its own beside the board, and with everything else on phones. */
  moves?: ReactNode;
  movesRef?: Ref<ComponentRef<typeof ScrollView>>;
  controls: ReactNode;
}

export function BoardLayout({ wide, height, header, board, children, moves, movesRef, controls }: Props) {
  const insets = useSafeAreaInsets();
  if (wide) {
    return (
      <View style={styles.wide}>
        {board}
        <View style={[styles.panel, { height }]}>
          {header}
          {children}
          <ScrollView ref={movesRef} style={{ flex: 1 }}>
            {moves}
          </ScrollView>
          {controls}
        </View>
      </View>
    );
  }
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center' }}>
        <View style={styles.top}>{header}</View>
        {board}
        <View style={styles.sections}>
          {children}
          {moves}
        </View>
      </ScrollView>
      <View style={[styles.dock, { paddingBottom: Math.max(10, insets.bottom) }]}>{controls}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  wide: { flex: 1, flexDirection: 'row', gap: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg },
  panel: { width: 400, gap: 12 },
  sections: { width: '100%', maxWidth: 666, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 24, gap: 14 },
  top: { width: '100%', maxWidth: 666, paddingHorizontal: 8, paddingVertical: 6 },
  dock: { paddingHorizontal: 14, paddingTop: 10, borderTopWidth: 1, borderColor: color.line, backgroundColor: color.surface },
});
