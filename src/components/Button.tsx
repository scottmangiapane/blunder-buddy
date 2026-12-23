import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { color } from '../theme';
import { ControlIcon, type ControlIconName } from './icons';

interface Props {
  /** Shown as text, or read out when there is an icon. */
  title: string;
  icon?: ControlIconName;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export function Button({ title, icon, onPress, primary, disabled, style }: Props) {
  return (
    <Pressable
      role="button"
      aria-label={title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary && { backgroundColor: color.accent },
        (pressed || disabled) && { opacity: disabled ? 0.35 : 0.7 },
        style,
      ]}
    >
      {icon ? (
        <ControlIcon name={icon} color={primary ? color.onAccent : color.text} />
      ) : (
        <Text style={[styles.text, primary && { color: color.onAccent }]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48, paddingHorizontal: 18, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center', backgroundColor: color.raised,
  },
  text: { color: color.text, fontSize: 16, fontWeight: '600' },
});
