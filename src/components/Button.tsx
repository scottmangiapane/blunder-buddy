import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { color, PRESSED, RADIUS, textStyle } from '../theme';
import { ControlIcon, type ControlIconName } from './icons';

interface Props {
  /** Shown as text, or read out when there is an icon. */
  title: string;
  /** Read out instead of the title, when that isn't clear on its own. */
  label?: string;
  icon?: ControlIconName;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  /** For use beside or among other things. */
  small?: boolean;
  style?: ViewStyle;
}

export function Button({ title, label, icon, onPress, primary, disabled, small, style }: Props) {
  // A dimmed accent looks like mud.
  const lit = primary && !disabled;
  return (
    <Pressable
      role="button"
      aria-label={label ?? title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.small,
        lit && { backgroundColor: color.accent },
        pressed && PRESSED,
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {icon ? (
        <ControlIcon name={icon} color={lit ? color.onAccent : color.text} />
      ) : (
        <Text style={[textStyle.strong, lit && { color: color.onAccent }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48, paddingHorizontal: 18, borderRadius: RADIUS.control,
    alignItems: 'center', justifyContent: 'center', backgroundColor: color.raised,
  },
  small: { minHeight: 44, paddingHorizontal: 14 },
});
