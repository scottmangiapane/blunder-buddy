import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { HostView } from '../host/HostView';
import { color } from '../theme';

export default function Layout() {
  return (
    <>
      <HostView />
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
        {/* The reader holds one photo, so sharing another replaces this page wherever it is. */}
        <Stack.Screen name="photo" dangerouslySingular />
      </Stack>
    </>
  );
}
