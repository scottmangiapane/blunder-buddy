import { Image, Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { PhotoReading } from '../state/photoReading';
import { color, RADIUS } from '../theme';
import { ControlIcon } from './icons';
import { PIECES } from './pieces';

const NAMES: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const pieceName = (piece: string) => (piece ? `${piece[0] === 'w' ? 'White' : 'Black'} ${NAMES[piece[1]]}` : 'Empty');

const OPTION = 48;
const PADDING = 6;
const SPOT = OPTION * 2;
export const GUESSES = { width: SPOT * 2 + PADDING * 3, height: SPOT + PADDING * 2 };

interface Props {
  square: string;
  /** What's there now, or ''. */
  current: string;
  reading: PhotoReading;
  onChoose: (piece: string) => void;
}

/** A close-up of one square of the photo, and what the photo reader thinks could be on it. */
export function Guesses({ square, current, reading, onChoose }: Props) {
  const { guesses, box } = reading.squares[square];
  const scale = SPOT / box.size;
  const [leanX, leanY, side] = box.shape.map((n) => n * SPOT);
  const options = guesses.includes(current) ? guesses : [current, ...guesses.slice(0, 3)];
  return (
    <View role="group" aria-label={`What’s on ${square}?`} style={styles.card}>
      <View style={styles.closeUp}>
        <Image
          source={{ uri: reading.uri }}
          aria-label={`${square} in your photo`}
          style={{
            position: 'absolute', left: -box.x * scale, top: -box.y * scale,
            width: reading.width * scale, height: reading.height * scale,
          }}
        />
        {/* The square itself, since pieces on others can be in view. */}
        <View style={[styles.outline, { left: (SPOT - leanX - side) / 2, top: (SPOT - leanY - side) / 2, width: side, height: side }]} />
      </View>
      <View style={styles.options}>
        {options.map((piece) => (
          <Pressable
            key={piece}
            role="button"
            aria-label={pieceName(piece)}
            aria-pressed={piece === current}
            onPress={() => onChoose(piece)}
            style={[styles.option, piece === current && styles.current]}
          >
            {piece ? <SvgXml xml={PIECES[piece]} width={OPTION - 6} height={OPTION - 6} /> : <ControlIcon name="erase" color={color.onAccent} />}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', gap: PADDING, ...GUESSES, padding: PADDING, borderRadius: RADIUS.card,
    backgroundColor: color.raised, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.6)',
  },
  closeUp: { width: SPOT, height: SPOT, borderRadius: RADIUS.inner, overflow: 'hidden', backgroundColor: '#000' },
  outline: { position: 'absolute', borderWidth: 2, borderColor: color.accent, borderRadius: RADIUS.inner },
  options: { width: SPOT, height: SPOT, flexDirection: 'row', flexWrap: 'wrap', borderRadius: RADIUS.inner, overflow: 'hidden', backgroundColor: color.boardDark },
  option: { width: OPTION, height: OPTION, alignItems: 'center', justifyContent: 'center' },
  current: { backgroundColor: color.accent },
});
