import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { EMPTY, parseSetup, positionLink, possibleCastling, problemWith, rotate, rotateSquare, type Setup, START_FEN, toFen } from '../core/position';
import type { Color } from '../core/types';
import type { PhotoReading } from '../state/photoReading';
import { color } from '../theme';
import { BoardLayout, useBoardSize } from '../components/BoardLayout';
import { Button } from '../components/Button';
import { EDIT_ROWS, EditBoard, editHeight } from '../components/EditBoard';

const CASTLING: [right: string, name: string][] = [
  ['K', 'White short (O-O)'], ['Q', 'White long (O-O-O)'], ['k', 'Black short (O-O)'], ['q', 'Black long (O-O-O)'],
];

function Choice({ title, on, role, onPress }: { title: string; on: boolean; role: 'radio' | 'checkbox'; onPress: () => void }) {
  return (
    <Pressable role={role} aria-label={title} aria-checked={on} onPress={onPress} style={[styles.choice, on && styles.on]}>
      <Text style={[styles.choiceText, on && { color: color.onAccent }]}>{title}</Text>
    </Pressable>
  );
}

interface Props {
  initial: Setup;
  /** Whose side to see the board from, if the link says. */
  side?: Color;
  /** Set when the position was read from a photo. */
  reading: PhotoReading | null;
}

export function SetupScreen({ initial, side, reading: read }: Props) {
  const { height } = useWindowDimensions();
  const { wide, size } = useBoardSize(EDIT_ROWS);
  const [setup, setSetup] = useState(initial);
  const [reading, setReading] = useState(read);
  /** Until the board is cleared or reset, after which the guesses mean nothing. */
  const [fromPhoto, setFromPhoto] = useState(!!read);
  // Seen from the same side as the photo, so the two are easy to compare.
  const [flipped, setFlipped] = useState(side ? side === 'b' : (reading?.flipped ?? false));
  const [marked, setMarked] = useState(reading?.unsure ?? []);
  const problem = problemWith(setup);
  const possible = possibleCastling(setup.pieces);

  const edit = (next: Setup) => {
    setSetup(next);
    setMarked(marked.filter((square) => next.pieces[square] === setup.pieces[square]));
  };
  /** For anything that changes the whole board. */
  const replace = (next: Setup) => {
    setSetup(next);
    setMarked([]);
    setFromPhoto(false);
  };
  const quarterTurn = () => {
    setSetup(rotate(setup));
    setMarked(marked.map(rotateSquare));
    if (!reading) return;
    const squares = Object.entries(reading.squares).map(([square, found]) => [rotateSquare(square), found]);
    setReading({ ...reading, squares: Object.fromEntries(squares) });
  };

  const toggle = (right: string) =>
    setSetup({
      ...setup,
      castling: setup.castling.includes(right) ? setup.castling.replace(right, '') : setup.castling + right,
    });

  // On phones this takes whatever height the board leaves, so that both can be seen at once.
  const room = wide ? 260 : Math.max(150, height - editHeight(size) - 150);

  return (
    <BoardLayout
      wide={wide}
      height={editHeight(size)}
      header={
        <View style={styles.header}>
          <Button title="Home" onPress={() => router.replace('/')} style={styles.small} />
          <Text role="heading" style={styles.title}>{fromPhoto ? 'Tap a square to fix it' : 'Set up a position'}</Text>
        </View>
      }
      board={
        <EditBoard
          setup={setup}
          size={size}
          flipped={flipped}
          marked={marked}
          reading={fromPhoto ? reading : null}
          onChange={edit}
          onSettle={(square, next) => {
            edit(next);
            setMarked((all) => all.filter((s) => s !== square));
          }}
        />
      }
      controls={
        <Button
          title="Analyze position"
          primary
          disabled={!!problem}
          onPress={() => router.push(positionLink('analyze', toFen(setup), flipped ? 'b' : 'w'))}
        />
      }
    >
      {reading && (
        <>
          <Image source={{ uri: reading.uri }} resizeMode="contain" aria-label="Your photo" style={{ width: '100%', height: room }} />
          {fromPhoto && <Text style={styles.help}>
            {marked.length
              ? `Tap a square to see it up close and pick another piece. ${marked.length === 1 ? 'The square marked in red is a guess' : `The ${marked.length} squares marked in red are guesses`}, and others could be wrong too.`
              : 'Tap a square to see it up close and pick another piece. Any of them could be wrong.'}
          </Text>}
        </>
      )}
      <Text style={styles.help}>
        {fromPhoto ? 'You can also drag pieces from the top and bottom rows, around the board, or off it to remove them.' : 'Drag pieces onto the board, or tap one and then the squares it goes on. Drag a piece off the board to remove it.'}
      </Text>
      <View style={styles.row}>
        <Button title="Clear" onPress={() => replace(EMPTY)} style={styles.action} />
        <Button title="Reset" onPress={() => replace(parseSetup(START_FEN))} style={styles.action} />
        <Button title="Flip" onPress={() => setFlipped(!flipped)} style={styles.action} />
        {reading && <Button title="Rotate" onPress={quarterTurn} style={styles.action} />}
      </View>
      <View role="radiogroup" aria-label="Whose turn it is" style={styles.row}>
        {(['w', 'b'] as const).map((turn) => (
          <Choice
            key={turn}
            role="radio"
            title={turn === 'w' ? 'White to move' : 'Black to move'}
            on={setup.turn === turn}
            onPress={() => setSetup({ ...setup, turn })}
          />
        ))}
      </View>
      {!!possible && (
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>Can still castle</Text>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            {CASTLING.filter(([right]) => possible.includes(right)).map(([right, name]) => (
              <Choice key={right} role="checkbox" title={name} on={setup.castling.includes(right)} onPress={() => toggle(right)} />
            ))}
          </View>
        </View>
      )}
      {problem && <Text role="status" style={styles.problem}>{problem}</Text>}
    </BoardLayout>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  small: { minHeight: 40, paddingHorizontal: 14 },
  title: { flex: 1, color: color.text, fontSize: 18, fontWeight: '700' },
  help: { color: color.dim, fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 44, paddingHorizontal: 8 },
  label: { color: color.dim, fontSize: 15 },
  choice: {
    flexGrow: 1, flexBasis: '45%', minHeight: 44, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1, borderColor: color.line,
    alignItems: 'center', justifyContent: 'center',
  },
  on: { backgroundColor: color.accent, borderColor: color.accent },
  choiceText: { color: color.text, fontSize: 15, fontWeight: '600' },
  problem: { color: color.danger, fontSize: 15, lineHeight: 21 },
});
