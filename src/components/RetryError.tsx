import { StyleSheet, Text, View } from 'react-native';
import { color } from '../theme';
import { Button } from './Button';

export function RetryError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={{ gap: 10 }}>
      <Text role="alert" style={styles.text}>{message}</Text>
      <Button title="Try again" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  text: { color: color.danger, fontSize: 15 },
});
