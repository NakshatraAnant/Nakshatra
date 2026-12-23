import Svg, { Circle, Path } from 'react-native-svg';

export const THEMES: Record<string, { label: string; ground: string; glow: string }> = {
  dusk: { label: 'Dusk', ground: '#2b2560', glow: '#f38c48' }, saffron: { label: 'Saffron', ground: '#5a2a12', glow: '#f7b955' }, monsoon: { label: 'Monsoon', ground: '#173a52', glow: '#69c1fc' },
  aurora: { label: 'Aurora', ground: '#1b3f4a', glow: '#8fe3c0' }, ember: { label: 'Ember', ground: '#4d1c1f', glow: '#f38c48' }, jade: { label: 'Jade', ground: '#153f33', glow: '#7ccd8e' },
};
/** A small flat landscape for each circle theme. */
export function CircleMark({ theme, size = 52 }: { theme: string; size?: number }) {
  const x = THEMES[theme] ?? THEMES.dusk;
  return (
    <Svg width={size} height={size} viewBox="0 0 52 52" accessible={false}>
      <Circle cx={26} cy={26} r={26} fill={x.ground} /><Circle cx={34} cy={19} r={6} fill={x.glow} />
      <Path d="M3 34q12-11 23-3t23-3A26 26 0 0 1 3 34z" fill={x.glow} opacity={0.45} /><Path d="M8 42q14-9 36 0A26 26 0 0 1 8 42z" fill={x.glow} opacity={0.75} />
    </Svg>
  );
}
