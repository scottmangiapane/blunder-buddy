import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ListedPlayer } from '../core/lookup';
import type { Color } from '../core/types';
import { useWide } from '../state/useWide';
import { color } from '../theme';
import { Button } from './Button';
import { Swatch } from './Swatch';

/** Rows in one box, with lines between them. */
export function GameRows({ children }: { children: ReactNode }) {
  return (
    <View style={styles.rows}>
      {Children.map(children, (row, i) => <View style={i > 0 && styles.divided}>{row}</View>)}
    </View>
  );
}

interface Props {
  white: ListedPlayer;
  black: ListedPlayer;
  /** As in a PGN. */
  result?: string;
  /** Once it's been reviewed. */
  accuracy?: Record<Color, number | undefined>;
  /** The side of the person using this device, if known. */
  me?: Color;
  /** What to say about the game, after how it went for them. */
  details: (string | false | undefined)[];
  onPress: () => void;
  /** Shows a button to remove it. */
  onRemove?: () => void;
}

function outcome(result: string, me?: Color): string | undefined {
  if (result === '1/2-1/2') return 'Draw';
  if (!me || !/^(1-0|0-1)$/.test(result)) return undefined;
  return (result === '1-0') === (me === 'w') ? 'Won' : 'Lost';
}

/** A game in a list: a line for each player and one about the game, or all on one line where there's room. */
export function GameRow({ white, black, result = '*', accuracy, me, details, onPress, onRemove }: Props) {
  const wide = useWide();
  const [forWhite, forBlack] = result.replaceAll('1/2', '½').split('-');
  const detail = [outcome(result, me), ...details].filter(Boolean).join(' · ');
  const line = (side: Color, { name, rating }: ListedPlayer, score?: string) => (
    <View style={[styles.line, wide && styles.half]}>
      <Swatch side={side} />
      <Text style={styles.name} numberOfLines={1}>
        {name}{rating && !(wide && accuracy) && /\d/.test(rating) ? <Text style={styles.rating}> ({rating})</Text> : null}
      </Text>
      {accuracy?.[side] !== undefined && <Text style={styles.accuracy}>{accuracy[side].toFixed(1)}%</Text>}
      {!wide && !!forBlack && <Text style={styles.score}>{score}</Text>}
    </View>
  );
  const title = `${white.name} vs ${black.name}`;
  return (
    <View style={{ flexDirection: 'row' }}>
      <Pressable
        role="button"
        aria-label={`Review ${title}${detail && `, ${detail}`}`}
        onPress={onPress}
        style={({ pressed }) => [styles.game, wide && styles.wide, pressed && { backgroundColor: color.raised }]}
      >
        {line('w', white, forWhite)}
        {wide && <Text style={styles.result}>{forBlack ? `${forWhite}–${forBlack}` : 'vs'}</Text>}
        {line('b', black, forBlack)}
        {(wide || !!detail) && <Text style={[styles.detail, wide && styles.beside]} numberOfLines={1}>{detail}</Text>}
      </Pressable>
      {onRemove && <Button icon="erase" title={`Remove ${title}`} onPress={onRemove} style={styles.remove} />}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { borderRadius: 12, backgroundColor: color.surface, overflow: 'hidden' },
  divided: { borderTopWidth: 1, borderColor: color.bg },
  game: { flex: 1, minWidth: 0, gap: 3, paddingVertical: 11, paddingHorizontal: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  half: { flex: 1, minWidth: 0 },
  result: { width: 44, textAlign: 'center', color: color.text, fontSize: 15, fontWeight: '700' },
  // The same in every row, so that they line up.
  beside: { width: 184, textAlign: 'right' },
  name: { flex: 1, color: color.text, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  rating: { color: color.dim, fontWeight: '400' },
  accuracy: { color: color.accent, fontSize: 14, fontVariant: ['tabular-nums'] },
  score: { width: 18, textAlign: 'right', color: color.text, fontSize: 15, fontWeight: '700' },
  detail: { color: color.dim, fontSize: 14, lineHeight: 19 },
  remove: { width: 52, paddingHorizontal: 0, borderRadius: 0, backgroundColor: 'transparent' },
});
