import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
import { DIMENSIONS, type Vector } from '@/shared';
import { useTheme } from './theme';

/** The Nakshatra mark, from the numbers in src/web/lib/brand.ts: an orbit that almost closes, a star, and one ember in the opening. */
const ORBIT = 'M41.94,-13.31A44,44 0 1 1 13.31,-41.94';
const STAR = 'M0,-25Q3.25,-3.25 25,0Q3.25,3.25 0,25Q-3.25,3.25 -25,0Q-3.25,-3.25 0,-25Z';

export function Mark({ size = 96, label }: { size?: number; label?: string }) {
  const { c } = useTheme();
  return (
    <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? 'image' : undefined}>
      <Svg width={size} height={size} viewBox="-56 -56 112 112">
        <Path d={ORBIT} stroke={c.text} strokeWidth={6} strokeLinecap="round" fill="none" />
        <Path d={STAR} fill={c.text} />
        <Circle cx={31.11} cy={-31.11} r={5.7} fill={c.accent} />
      </Svg>
    </View>
  );
}

/**
 * Someone's five dimensions as a small constellation: one star per dimension, further out the stronger it leans, on
 * the ember side when it leans "high". It is drawn from the real scores, so it changes when a retake changes them.
 */
export function Constellation({ scores, size = 260, label }: { scores: Vector; size?: number; label: string }) {
  const { c, reduceMotion } = useTheme();
  const show = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => { if (!reduceMotion) Animated.timing(show, { toValue: 1, duration: 1400, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start(); }, [show, reduceMotion]);
  const points = DIMENSIONS.map((d, i) => {
    const angle = (i / 5) * 2 * Math.PI - Math.PI / 2;
    const r = 34 + Math.min(1, Math.abs(scores[d] ?? 0)) * 52;
    return { x: r * Math.cos(angle), y: r * Math.sin(angle), high: (scores[d] ?? 0) >= 0, r: 4 + Math.abs(scores[d] ?? 0) * 4 };
  });
  return (
    <Animated.View accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignSelf: 'center', opacity: show, transform: [{ scale: show.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }, { rotate: show.interpolate({ inputRange: [0, 1], outputRange: ['-24deg', '0deg'] }) }] }}>
      <Svg width={size} height={size} viewBox="-110 -110 220 220">
        {[34, 60, 86].map((r) => <Circle key={r} r={r} stroke={c.lineStrong} strokeWidth={0.8} fill="none" />)}
        {points.map((p, i) => { const n = points[(i + 1) % 5]; return <Line key={i} x1={p.x} y1={p.y} x2={n.x} y2={n.y} stroke={c.violet} strokeWidth={1.2} />; })}
        {points.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={p.r} fill={p.high ? c.accent : c.celestial} />)}
        <G scale={0.5}><Path d={STAR} fill={c.text} /></G>
      </Svg>
    </Animated.View>
  );
}
