import { StyleSheet, View } from 'react-native';
import { Button } from './Button';

interface Props {
  /** What the first button goes to. */
  first: string;
  atStart: boolean;
  atEnd: boolean;
  onFlip: () => void;
  onFirst: () => void;
  onBack: () => void;
  onForward: () => void;
}

/** The row of buttons for flipping the board and moving through the moves. */
export function MoveControls({ first, atStart, atEnd, onFlip, onFirst, onBack, onForward }: Props) {
  return (
    <View style={styles.row}>
      <Button icon="flip" title="Flip board" onPress={onFlip} style={styles.button} />
      <Button icon="first" title={first} disabled={atStart} onPress={onFirst} style={styles.button} />
      <Button icon="previous" title="Previous move" disabled={atStart} onPress={onBack} style={styles.button} />
      <Button icon="next" title="Next move" primary disabled={atEnd} onPress={onForward} style={{ ...styles.button, flex: 2 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, paddingHorizontal: 0 },
});
