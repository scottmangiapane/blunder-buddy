import { useRef } from 'react';
import { View } from 'react-native';
import { host } from './host';
import WebHost, { type HostRef } from './WebHost';

/** Keeps the web view running behind everything. It has to be on the screen, but it draws nothing. */
export function HostView() {
  const ref = useRef<HostRef>(null);
  return (
    <View style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} pointerEvents="none" aria-hidden>
      <WebHost ref={ref} {...host.events} onReady={async () => host.ready((request) => ref.current?.call(request))} />
    </View>
  );
}
