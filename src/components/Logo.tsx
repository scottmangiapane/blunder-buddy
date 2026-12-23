import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

/** The app icon. Keep it the same as assets/icon.svg. */
export function Logo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Rect width={1024} height={1024} rx={230} fill="#2f6184" />
      <G transform="translate(-4 -12) rotate(12 512 560) translate(-41 -45) scale(1.08)">
        <Path
          fill="#f6f3ec"
          d="M512 132a190 190 0 0 1 118 339h22a38 38 0 0 1 0 76h-36c8 98 46 164 112 214 24 18 38 44 38 74v13a44 44 0 0 1-44 44H302a44 44 0 0 1-44-44v-13c0-30 14-56 38-74 66-50 104-116 112-214h-36a38 38 0 0 1 0-76h22a190 190 0 0 1 118-339z"
        />
        <Circle cx={446} cy={322} r={54} fill="#14181d" />
        <Circle cx={590} cy={322} r={54} fill="#14181d" />
        <Circle cx={464} cy={302} r={19} fill="#fff" />
        <Circle cx={608} cy={302} r={19} fill="#fff" />
      </G>
    </Svg>
  );
}
