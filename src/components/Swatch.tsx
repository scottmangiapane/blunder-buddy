import { View } from 'react-native';
import type { Color } from '../core/types';
import { color } from '../theme';

/** A small square in a side's color. */
export function Swatch({ side }: { side: Color }) {
  return (
    <View
      style={{
        width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: color.outline,
        backgroundColor: side === 'w' ? color.white : color.black,
      }}
    />
  );
}
