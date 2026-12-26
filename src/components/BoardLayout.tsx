import { type ComponentRef, type ReactNode, type Ref } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWide, WIDE } from '../state/useWide';
import { color, MARGIN, STACK_GAP } from '../theme';
import { EVAL_BAR_WIDTH } from './EvalBar';
import { Header, HEADER_HEIGHT, HeadingRow, type Heading } from './Header';

/** The width of what's beside the board. */
const PANEL = 400;
/** The biggest the board gets with everything else under it. */
const MAX_BOARD = 640;

/** `short` is when there's little room beside the board. `rows` is the height of everything on the board's side, in squares, if more than the board's 8. */
export function useBoardSize(rows = 8) {
  const { width, height } = useWindowDimensions();
  // Side by side needs enough height for a few moves under everything else; otherwise it all scrolls.
  const wide = width >= WIDE && height >= 560;
  const tall = (height - HEADER_HEIGHT - (wide ? 108 : 212)) * (8 / rows);
  const room = wide ? Math.min(tall, width - 480) : Math.min(width - EVAL_BAR_WIDTH, tall, MAX_BOARD);
  // Short windows, like a phone on its side, scroll instead of shrinking the board to nothing.
  return { wide, short: height < 720, size: 8 * Math.floor(Math.max(240, room) / 8) };
}

interface Props {
  wide: boolean;
  /** Of the panel beside the board. */
  height: number;
  heading: Heading;
  board: ReactNode;
  children?: ReactNode;
  /** Scrolls on its own beside the board, and with everything else on phones. */
  moves?: ReactNode;
  movesRef?: Ref<ComponentRef<typeof ScrollView>>;
  controls: ReactNode;
}

export function BoardLayout({ wide, height, heading, board, children, moves, movesRef, controls }: Props) {
  const insets = useSafeAreaInsets();
  /** The top bar has links instead of the heading. */
  const links = useWide();
  const row = <View style={styles.heading}><HeadingRow {...heading} /></View>;
  if (wide) {
    return (
      <View style={styles.page}>
        <Header heading={heading} />
        <View style={styles.wide}>
          {board}
          <View style={{ width: PANEL, height, gap: STACK_GAP }}>
            {row}
            {children}
            <ScrollView ref={movesRef} style={{ flex: 1 }}>
              {moves}
            </ScrollView>
            {controls}
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.page}>
      <Header heading={heading} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center', paddingTop: links ? 0 : 8 }}>
        {links && <View style={styles.top}>{row}</View>}
        {board}
        <View style={styles.sections}>
          {children}
          {moves}
        </View>
      </ScrollView>
      <View style={[styles.dock, { paddingBottom: Math.max(STACK_GAP, insets.bottom) }]}>{controls}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.bg },
  wide: { flex: 1, flexDirection: 'row', gap: 24, alignItems: 'center', justifyContent: 'center' },
  // As tall as a button, whether or not it has one.
  heading: { height: 44, flexDirection: 'row' },
  sections: { width: '100%', maxWidth: MAX_BOARD + EVAL_BAR_WIDTH, paddingHorizontal: MARGIN, paddingTop: 6, paddingBottom: 24, gap: STACK_GAP },
  top: { width: '100%', maxWidth: MAX_BOARD + EVAL_BAR_WIDTH, paddingHorizontal: MARGIN, paddingVertical: 6 },
  dock: { paddingHorizontal: MARGIN, paddingTop: STACK_GAP, borderTopWidth: 1, borderColor: color.line, backgroundColor: color.surface },
});
