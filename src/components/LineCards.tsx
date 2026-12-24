import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatScore } from '../core/winrate';
import { numbered } from '../core/variation';
import type { GameMove, Line } from '../core/types';
import { color } from '../theme';
import { Button } from './Button';
import { ControlIcon } from './icons';

/** Names one of the engine's moves, and plays out what follows when pressed. */
export function LineButton({ lead, san, line, onPress }: { lead: string; san: string; line: Line; onPress: () => void }) {
  return (
    <Pressable
      role="button"
      aria-label={`${lead} ${san}. Watch the line`}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
    >
      <ControlIcon name="play" color={color.accent} />
      <View style={{ flex: 1 }}>
        <Text style={styles.lead} numberOfLines={1}>{lead}</Text>
        <Text style={styles.move} numberOfLines={1}>
          {san} <Text style={styles.score}>({formatScore(line)})</Text>
        </Text>
      </View>
    </Pressable>
  );
}

interface Props {
  title: string;
  moves: GameMove[];
  /** How many of them have been played. */
  at: number;
  playing: boolean;
  ended: boolean;
  back: string;
  onBack: () => void;
  onToggle: () => void;
}

/** Takes the place of the move's card while a line plays. */
export function PreviewCard({ title, moves, at, playing, ended, back, onBack, onToggle }: Props) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.top}>
        <Text style={styles.title}>{title}</Text>
        <Button title={back} onPress={onBack} style={styles.back} />
      </View>
      <Text style={styles.line}>
        {numbered(moves).map((text, i) => (
          <Text key={i} style={i === at - 1 ? styles.current : i < at && styles.played}>{text} </Text>
        ))}
      </Text>
      <Button title={playing ? 'Pause' : ended ? 'Replay' : 'Play'} onPress={onToggle} style={{ minHeight: 44 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 10,
    borderRadius: 8, backgroundColor: color.raised,
  },
  lead: { color: color.dim, fontSize: 13 },
  move: { color: color.text, fontSize: 15, fontWeight: '700' },
  score: { color: color.dim, fontWeight: '400' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, color: color.text, fontSize: 18, fontWeight: '700' },
  back: { minHeight: 44, paddingHorizontal: 14 },
  line: { color: color.dim, fontSize: 15, lineHeight: 21 },
  played: { color: color.text },
  current: { color: color.accent, fontWeight: '700' },
});
