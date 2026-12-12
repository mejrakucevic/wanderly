import { useEffect } from 'react';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { projectRoute, type StoryPoint } from '@/utils/story';

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

/** A trip's places joined in the order they were visited, drawn like a line on a map (no map tiles). */
export function RouteLine({ route, width, height, line, dot, animated = false }: {
  route: StoryPoint[];
  width: number;
  height: number;
  line: string;
  dot: string;
  /** Draws the line from the first place to the last. */
  animated?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const moving = animated && !reduceMotion;
  const points = projectRoute(route, width, height, 24);
  const length = Math.max(1, points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0));
  const progress = useSharedValue(moving ? 0 : 1);
  useEffect(() => {
    progress.set(moving ? withDelay(300, withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.cubic) })) : 1);
  }, [moving, progress]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.get()) }));
  return (
    <Svg width={width} height={height}>
      <AnimatedPolyline
        points={points.map((p) => `${p.x},${p.y}`).join(' ')}
        fill="none"
        stroke={line}
        strokeWidth={3}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={[length, length]}
        animatedProps={animatedProps}
      />
      {points.map((p, index) => {
        const end = index === 0 || index === points.length - 1;
        return <Circle key={index} cx={p.x} cy={p.y} r={end ? 7 : 4.5} fill={dot} stroke={line} strokeWidth={2} />;
      })}
    </Svg>
  );
}
