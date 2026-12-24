import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { HostView } from '../host/HostView';
import { color } from '../theme';

export default function Layout() {
  return (
    <>
      <HostView />
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }} />
    </>
  );
}
