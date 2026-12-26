import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ListedPlayer } from '../core/lookup';
import type { Color } from '../core/types';
import { useWide } from '../state/useWide';
import { color, RADIUS, textStyle } from '../theme';
import { Button } from './Button';
import { MiniBoard } from './MiniBoard';
import { Swatch } from './Swatch';

/** One above the other, or two side by side where there's room. */
export function GameRows({ children }: { children: ReactNode }) {
  const wide = useWide();
  const rows = Children.toArray(children);
  return (
    <View style={styles.rows}>
      {rows.map((row, i) => <View key={i} style={[styles.row, wide && styles.half]}>{row}</View>)}
      {/* Keeps the last one from filling the whole width. */}
      {wide && rows.length % 2 === 1 && <View style={styles.half} />}
    </View>
  );
}

interface Props {
  white: ListedPlayer;
  black: ListedPlayer;
  /** As in a PGN. */
  result?: string;
  /** The final position. */
  fen?: string;
  /** Once it's been reviewed, which takes the place of the ratings. */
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

/** A game in a list: how it ended, a line for each player, and one about the game. */
export function GameRow({ white, black, result = '*', fen, accuracy, me, details, onPress, onRemove }: Props) {
  const [forWhite, forBlack] = result.replaceAll('1/2', '½').split('-');
  const detail = [outcome(result, me), ...details].filter(Boolean).join(' · ');
  const line = (side: Color, { name, rating }: ListedPlayer, score?: string) => (
    <View style={styles.line}>
      <Swatch side={side} />
      <Text style={styles.name} numberOfLines={1}>
        {name}{rating && !accuracy && /\d/.test(rating) ? <Text style={styles.rating}> ({rating})</Text> : null}
      </Text>
      {accuracy?.[side] !== undefined && <Text style={styles.accuracy}>{accuracy[side].toFixed(1)}%</Text>}
      {!!forBlack && <Text style={styles.score}>{score}</Text>}
    </View>
  );
  const title = `${white.name} vs ${black.name}`;
  return (
    <View style={{ flexDirection: 'row' }}>
      <Pressable
        role="button"
        aria-label={`Review ${title}${detail && `, ${detail}`}`}
        onPress={onPress}
        style={({ pressed }) => [styles.game, pressed && { backgroundColor: color.raised }]}
      >
        <MiniBoard fen={fen} size={72} flipped={me === 'b'} />
        <View style={styles.about}>
          {line('w', white, forWhite)}
          {line('b', black, forBlack)}
          {!!detail && <Text style={textStyle.small} numberOfLines={1}>{detail}</Text>}
        </View>
      </Pressable>
      {onRemove && <Button icon="erase" title={`Remove ${title}`} onPress={onRemove} style={styles.remove} />}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexBasis: '100%', borderRadius: RADIUS.card, backgroundColor: color.surface, overflow: 'hidden' },
  half: { flexBasis: '45%', flexGrow: 1 },
  game: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
  about: { flex: 1, minWidth: 0, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { ...textStyle.label, flex: 1 },
  rating: { color: color.dim, fontWeight: '400' },
  accuracy: { ...textStyle.small, color: color.accent, fontVariant: ['tabular-nums'] },
  score: { ...textStyle.label, width: 18, textAlign: 'right', fontWeight: '700' },
  remove: { width: 52, paddingHorizontal: 0, borderRadius: 0, backgroundColor: 'transparent' },
});
