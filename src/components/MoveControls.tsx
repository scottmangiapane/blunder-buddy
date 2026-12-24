import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { Explorer } from '../state/useExplorer';
import { Button } from './Button';

interface Props {
  controls: Explorer['controls'];
  /** What the first button goes to. */
  first: string;
  onFlip: () => void;
}

/** The row of buttons for flipping the board and moving through the moves. The arrow keys do the same. */
export function MoveControls({ controls, first, onFlip }: Props) {
  const focused = useIsFocused();
  useEffect(() => {
    if (Platform.OS !== 'web' || !focused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const action = { ArrowLeft: controls.back, ArrowRight: controls.forward, Home: controls.first, End: controls.last }[e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [controls, focused]);

  return (
    <View style={styles.row}>
      <Button icon="flip" title="Flip board" onPress={onFlip} style={styles.button} />
      <Button icon="first" title={first} disabled={controls.atStart} onPress={controls.first} style={styles.button} />
      <Button icon="previous" title="Previous move" disabled={controls.atStart} onPress={controls.back} style={styles.button} />
      <Button icon="next" title="Next move" primary disabled={controls.atEnd} onPress={controls.forward} style={{ ...styles.button, flex: 2 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, paddingHorizontal: 0 },
});
