import Svg, { Circle, Path } from 'react-native-svg';
import type { Label } from '../core/types';
import { LABELS } from '../theme';

const INK = '#10151a';

/** Stroked paths on a 24x24 grid. A zero-length segment with round caps draws a dot. */
const bang = (x: number) => `M${x} 6.2v7.2M${x} 17.6h.01`;
const query = (x: number) => `M${x - 2.7} 8.9a2.7 2.7 0 1 1 4.1 2.3c-.95.6-1.4 1.1-1.4 2.2M${x} 17.6h.01`;

const LABEL_PATHS: Record<Label, { d: string; filled?: boolean; stroke?: number }> = {
  brilliant: { d: bang(8.8) + bang(15.2) },
  great: { d: bang(12) },
  best: { d: 'M12 5l2.1 4.5 4.9.6-3.6 3.4.9 4.9L12 16l-4.3 2.4.9-4.9L5 10.1l4.9-.6z', filled: true, stroke: 1 },
  excellent: { d: 'M4.8 12.6l3.4 3.4 6.6-7.4M12.4 15.4l.6.6 6.6-7.4', stroke: 2.2 },
  good: { d: 'M7 12.6l3.5 3.5 6.8-7.8' },
  book: { d: 'M12 8.2v9.3M12 8.2C10.4 7 8.3 6.6 5.8 6.8v9.1c2.5-.2 4.6.3 6.2 1.6 1.6-1.3 3.7-1.8 6.2-1.6V6.8C15.7 6.6 13.6 7 12 8.2z', stroke: 1.9 },
  inaccuracy: { d: query(8.6) + bang(16) },
  mistake: { d: query(12) },
  miss: { d: 'M8 8l8 8M16 8l-8 8' },
  blunder: { d: query(8) + query(16) },
};

export function LabelIcon({ label, size }: { label: Label; size: number }) {
  const { d, filled, stroke = 2.5 } = LABEL_PATHS[label];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={12} fill={LABELS[label].color} />
      <Path d={d} stroke={INK} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill={filled ? INK : 'none'} />
    </Svg>
  );
}

const CONTROL_PATHS = {
  board: 'M4.5 4.5h15v15h-15zM12 4.5v15M4.5 12h15',
  camera: 'M3.5 8h4l1.8-2.8h5.4L16.5 8h4v11h-17zM12 10a3.1 3.1 0 1 0 0 6.2a3.1 3.1 0 1 0 0-6.2',
  flip: 'M8 19V5M4.5 8.5L8 5l3.5 3.5M16 5v14M12.5 15.5L16 19l3.5-3.5',
  first: 'M6 6v12M18 6l-6 6 6 6',
  previous: 'M15 5.5L8.5 12l6.5 6.5',
  erase: 'M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.3 10.5v5.5M13.7 10.5v5.5',
  target: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 12h.01',
  play: 'M8 5.5l10 6.5-10 6.5z',
  next: 'M9 5.5l6.5 6.5L9 18.5',
};
export type ControlIconName = keyof typeof CONTROL_PATHS;

export function ControlIcon({ name, color }: { name: ControlIconName; color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d={CONTROL_PATHS[name]} stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
