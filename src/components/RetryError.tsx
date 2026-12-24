import { Text, View } from 'react-native';
import { STACK_GAP, textStyle } from '../theme';
import { Button } from './Button';

export function RetryError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={{ gap: STACK_GAP }}>
      <Text role="alert" style={textStyle.error}>{message}</Text>
      <Button title="Try again" onPress={onRetry} />
    </View>
  );
}
