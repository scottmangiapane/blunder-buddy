import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { color } from '../theme';

export default function Layout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
        <Stack.Screen name="index" options={{ title: 'Blunder Buddy' }} />
        <Stack.Screen name="import" options={{ title: 'Opening game' }} />
        <Stack.Screen name="review" options={{ title: 'Game review' }} />
      </Stack>
    </>
  );
}
