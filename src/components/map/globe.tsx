import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDecay,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { countryPosition } from '@/constants/countries';
import { countryAt, WORLD_SHAPES } from '@/constants/world';
import { useTheme } from '@/hooks/use-theme';
import { globeInvert, globePath, globePoint, graticule, nearestLon, prepareRings, shapeCenter, starField } from '@/utils/globe';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const VISITED = '#F2994A';
const WISHLIST = '#F59AC6';
const LAND = '#4A3566';
const LINES = prepareRings(graticule());
/** How far the globe grows when it dives into a country, before the map takes over. */
const DIVE_SCALE = 7;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.4;

type Props = {
  width: number;
  height: number;
  /** Middle of the globe, so it sits between the top bar and the tab bar. */
  centerY: number;
  visited: ReadonlySet<string>;
  wishlist: ReadonlySet<string>;
  /** Small countries without an outline, shown as dots when visited or wanted. */
  dots: string[];
  /** The country to turn to and dive into, or null to stay out in space. */
  diveTo: string | null;
  /** Called with the tapped country (null for the sea). */
  onSelect: (code: string | null) => void;
  /** Called when the dive has finished and the map can take over. */
  onDived: () => void;
};

/**
 * Wanderly's home: the Earth floating in space, your countries glowing on it. Drag to spin it,
 * pinch to zoom, tap a country to fly into it. It turns slowly by itself (not with Reduce Motion).
 */
export function Globe({ width, height, centerY, visited, wishlist, dots, diveTo, onSelect, onDived }: Props) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const cx = width / 2;
  const baseRadius = Math.min(width * 0.44, height * 0.3);

  const lon = useSharedValue(15);
  const lat = useSharedValue(25);
  const zoom = useSharedValue(1);
  const dive = useSharedValue(1);
  const opacity = useSharedValue(1);
  const touching = useSharedValue(false);
  const pinchStart = useSharedValue(1);
  // Read by the spin on the UI thread, which keeps the values it started with.
  const still = useSharedValue(reduceMotion);

  // Grouped by color, so the whole Earth is four paths instead of one per country.
  const groups = (() => {
    const land: number[][][] = [];
    const been: number[][][] = [];
    const wanted: number[][][] = [];
    for (const shape of WORLD_SHAPES) {
      const target = shape.c && visited.has(shape.c) ? been : shape.c && wishlist.has(shape.c) ? wanted : land;
      for (const polygon of shape.p) target.push(...polygon);
    }
    return { land: prepareRings(land), been: prepareRings(been), wanted: prepareRings(wanted) };
  })();
  const pins = dots.flatMap((code) => {
    const position = countryPosition(code);
    return position ? [{ code, lon: position.longitude, lat: position.latitude, fill: visited.has(code) ? VISITED : WISHLIST }] : [];
  });

  // A slow turn while nobody touches it.
  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (still.get() || touching.get()) return;
    lon.set(lon.get() - (timeSincePreviousFrame ?? 16) * 0.004);
  });

  // Turn to the country, then grow into it while fading, so the map underneath takes over.
  useEffect(() => {
    still.set(reduceMotion || Boolean(diveTo));
    if (!diveTo) {
      dive.set(withTiming(1, { duration: reduceMotion ? 0 : 650, easing: Easing.out(Easing.cubic) }));
      opacity.set(withTiming(1, { duration: reduceMotion ? 150 : 450 }));
      return;
    }
    const shape = WORLD_SHAPES.find((s) => s.c === diveTo);
    const position = countryPosition(diveTo);
    const center = (shape && shapeCenter(shape.p)) ?? (position ? { lon: position.longitude, lat: position.latitude } : null);
    cancelAnimation(lon);
    cancelAnimation(lat);
    const finish = () => onDived();
    if (reduceMotion || !center) {
      opacity.set(withTiming(0, { duration: 200 }, (done) => { if (done) scheduleOnRN(finish); }));
      return;
    }
    const turn = { duration: 750, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never };
    lon.set(withTiming(nearestLon(lon.get(), center.lon), turn));
    lat.set(withTiming(Math.max(-70, Math.min(70, center.lat)), turn));
    zoom.set(withTiming(1, turn));
    dive.set(withDelay(650, withTiming(DIVE_SCALE, { duration: 650, easing: Easing.in(Easing.cubic) })));
    opacity.set(withDelay(900, withTiming(0, { duration: 420 }, (done) => { if (done) scheduleOnRN(finish); })));
  }, [diveTo, reduceMotion, lon, lat, zoom, dive, opacity, still, onDived]);

  const select = (x: number, y: number, centerLon: number, centerLat: number, r: number) => {
    const point = globeInvert(x, y, centerLon, centerLat, r, cx, centerY);
    if (!point) return onSelect(null);
    // Small countries are a dot: a tap close to one counts.
    const near = pins.find((pin) => Math.abs(pin.lat - point.lat) < 2.5 && Math.abs(pin.lon - point.lon) < 2.5);
    onSelect(near?.code ?? countryAt(point.lat, point.lon));
  };

  const pan = usePanGesture({
    minDistance: 4,
    onBegin: () => {
      'worklet';
      touching.set(true);
      cancelAnimation(lon);
      cancelAnimation(lat);
    },
    onUpdate: (event) => {
      'worklet';
      const r = baseRadius * zoom.get();
      lon.set(lon.get() - (event.changeX / r) * 57.3);
      lat.set(Math.max(-75, Math.min(75, lat.get() + (event.changeY / r) * 57.3)));
    },
    onDeactivate: (event) => {
      'worklet';
      const r = baseRadius * zoom.get();
      lon.set(withDecay({ velocity: (-event.velocityX / r) * 57.3, deceleration: 0.996 }));
      lat.set(withDecay({ velocity: (event.velocityY / r) * 57.3, deceleration: 0.99, clamp: [-75, 75] }));
    },
    onFinalize: () => {
      'worklet';
      touching.set(false);
    },
  });
  const pinch = usePinchGesture({
    onBegin: () => {
      'worklet';
      pinchStart.set(zoom.get());
    },
    onUpdate: (event) => {
      'worklet';
      zoom.set(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchStart.get() * event.scale)));
    },
  });
  const tap = useTapGesture({
    maxDistance: 10,
    onActivate: (event) => {
      'worklet';
      scheduleOnRN(select, event.x, event.y, lon.get(), lat.get(), baseRadius * zoom.get());
    },
  });
  // Whichever starts first wins: a drag once the finger moves, or a tap when it lifts in place.
  const gesture = useCompetingGestures(useSimultaneousGestures(pan, pinch), tap);

  // Every animated prop reads the shared values itself: Reanimated only redraws for values read
  // directly inside it, not through a helper.
  const landProps = useAnimatedProps(() => ({ d: globePath(groups.land, lon.get(), lat.get(), baseRadius * zoom.get() * dive.get(), cx, centerY) }));
  const beenProps = useAnimatedProps(() => ({ d: globePath(groups.been, lon.get(), lat.get(), baseRadius * zoom.get() * dive.get(), cx, centerY) }));
  const wantedProps = useAnimatedProps(() => ({ d: globePath(groups.wanted, lon.get(), lat.get(), baseRadius * zoom.get() * dive.get(), cx, centerY) }));
  const lineProps = useAnimatedProps(() => ({ d: globePath(LINES, lon.get(), lat.get(), baseRadius * zoom.get() * dive.get(), cx, centerY, false) }));
  const dotsPath = (fill: string, centerLon: number, centerLat: number, scale: number) => {
    'worklet';
    let d = '';
    const size = 3.2 * Math.min(2, scale);
    for (const pin of pins) {
      if (pin.fill !== fill) continue;
      const point = globePoint(pin.lon, pin.lat, centerLon, centerLat, baseRadius * scale, cx, centerY);
      if (point) d += `M${point.x - size} ${point.y}a${size} ${size} 0 1 0 ${size * 2} 0a${size} ${size} 0 1 0 ${-size * 2} 0`;
    }
    return d;
  };
  const beenDots = useAnimatedProps(() => ({ d: dotsPath(VISITED, lon.get(), lat.get(), zoom.get() * dive.get()) }));
  const wantedDots = useAnimatedProps(() => ({ d: dotsPath(WISHLIST, lon.get(), lat.get(), zoom.get() * dive.get()) }));
  const sphereProps = useAnimatedProps(() => ({ r: baseRadius * zoom.get() * dive.get() }));
  const glowProps = useAnimatedProps(() => ({ r: baseRadius * zoom.get() * dive.get() * 1.22 }));
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  const stars = starField(90, width, height);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bar }, fade]} pointerEvents={diveTo ? 'none' : 'auto'}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        {stars.map((star, index) => <Circle key={index} cx={star.x} cy={star.y} r={star.r} fill="#FFFFFF" opacity={star.o} />)}
      </Svg>
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={`Globe with your countries: ${visited.size} visited, ${wishlist.size} on your wishlist. Drag to turn it, tap a country to open it.`}>
          <Svg width={width} height={height}>
            <Defs>
              <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                <Stop offset="0.78" stopColor={theme.primary} stopOpacity={0.35} />
                <Stop offset="0.86" stopColor={theme.primary} stopOpacity={0.12} />
                <Stop offset="1" stopColor={theme.primary} stopOpacity={0} />
              </RadialGradient>
              <RadialGradient id="ocean" cx="38%" cy="32%" r="75%">
                <Stop offset="0" stopColor="#3B2560" />
                <Stop offset="0.6" stopColor="#21143A" />
                <Stop offset="1" stopColor="#120A1F" />
              </RadialGradient>
              <RadialGradient id="shade" cx="36%" cy="30%" r="78%">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
                <Stop offset="0.35" stopColor="#FFFFFF" stopOpacity={0} />
                <Stop offset="0.75" stopColor="#000000" stopOpacity={0.18} />
                <Stop offset="1" stopColor="#000000" stopOpacity={0.6} />
              </RadialGradient>
            </Defs>
            <AnimatedCircle cx={cx} cy={centerY} fill="url(#glow)" animatedProps={glowProps} />
            <AnimatedCircle cx={cx} cy={centerY} fill="url(#ocean)" animatedProps={sphereProps} />
            <AnimatedPath fill="none" stroke="#FFFFFF" strokeOpacity={0.07} strokeWidth={0.8} animatedProps={lineProps} />
            <AnimatedPath fill={LAND} fillRule="evenodd" stroke={theme.bar} strokeWidth={0.6} animatedProps={landProps} />
            <AnimatedPath fill={WISHLIST} fillRule="evenodd" stroke={theme.bar} strokeWidth={0.6} animatedProps={wantedProps} />
            <AnimatedPath fill={VISITED} fillRule="evenodd" stroke={theme.bar} strokeWidth={0.6} animatedProps={beenProps} />
            <AnimatedPath fill={WISHLIST} stroke={theme.bar} strokeWidth={1} animatedProps={wantedDots} />
            <AnimatedPath fill={VISITED} stroke={theme.bar} strokeWidth={1} animatedProps={beenDots} />
            {/* Light from the top left and night on the far edge make it round. */}
            <AnimatedCircle cx={cx} cy={centerY} fill="url(#shade)" animatedProps={sphereProps} />
          </Svg>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}
