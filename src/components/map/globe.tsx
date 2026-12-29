import { useEffect, useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { countryPosition } from '@/constants/countries';
import { countryAt, WORLD_SHAPES } from '@/constants/world';
import { useTheme } from '@/hooks/use-theme';
import { countryReach, globeInvert, globePath, globePoint, graticule, nearestLon, prepareRings, radiusToFit, shapeCenter, starField } from '@/utils/globe';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const VISITED = '#F2994A';
const WISHLIST = '#F59AC6';
const LAND = '#4A3566';
const LINES = prepareRings(graticule());
/**
 * The slow turn by itself only in the browser. On a phone every turned frame redraws the whole
 * world map several times through the native view tree, and iOS closed the app after a few seconds
 * of it; there the globe moves when you drag it.
 */
const AUTO_SPIN = Platform.OS === 'web';
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.4;
/** Pinching can go this far into a country you are looking at. */
const MAX_FOCUSED_ZOOM = 4;

type Props = {
  width: number;
  height: number;
  /** Middle of the globe while out in space, between the top bar and the buttons. */
  centerY: number;
  /** The free part of the screen while a country is open: from below the top bar to the panel. */
  focusArea: { top: number; bottom: number };
  visited: ReadonlySet<string>;
  wishlist: ReadonlySet<string>;
  /** Small countries without an outline, shown as dots when visited or wanted. */
  dots: string[];
  /** Your cities, as small white (visited) or pink (wanted) dots. */
  cities: { id: string; latitude: number; longitude: number; status: string }[];
  /** The country to turn to and zoom into, or null to float out in space. */
  focus: string | null;
  /** Called with the tapped country (null for the sea). */
  onSelect: (code: string | null) => void;
};

/**
 * Wanderly's home: the Earth floating in space, your countries glowing on it. Drag to spin it,
 * pinch to zoom, tap a country to fly to it: the globe turns and zooms until the country fills the
 * free space above its panel. It turns slowly by itself while nothing is open (not with Reduce
 * Motion).
 */
export function Globe({ width, height, centerY, focusArea, visited, wishlist, dots, cities, focus, onSelect }: Props) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const cx = width / 2;
  const baseRadius = Math.min(width * 0.44, height * 0.3);

  const lon = useSharedValue(15);
  const lat = useSharedValue(25);
  /** Pinch zoom. */
  const zoom = useSharedValue(1);
  /** Zoom into the open country. */
  const fit = useSharedValue(1);
  /** Where the middle of the globe is on screen. */
  const cy = useSharedValue(centerY);
  const touching = useSharedValue(false);
  const pinchStart = useSharedValue(1);
  // Read by the spin on the UI thread, which keeps the values it started with.
  const still = useSharedValue(reduceMotion || !AUTO_SPIN);
  const maxZoom = useSharedValue(MAX_ZOOM);

  // The parent hands over new Sets and arrays on every render. Text keys make the expensive work
  // below happen only when the countries or cities really change.
  const visitedKey = [...visited].sort().join(',');
  const wishlistKey = [...wishlist].sort().join(',');
  const dotsKey = dots.join(',');
  const citiesKey = cities.map((city) => `${city.longitude},${city.latitude},${city.status}`).join('|');

  // Grouped by color, so the whole Earth is a few paths instead of one per country.
  const groups = useMemo(() => {
    const been = new Set(visitedKey.split(',').filter(Boolean));
    const wished = new Set(wishlistKey.split(',').filter(Boolean));
    const land: number[][][] = [];
    const visitedRings: number[][][] = [];
    const wanted: number[][][] = [];
    const chosen: number[][][] = [];
    for (const shape of WORLD_SHAPES) {
      const target = shape.c && been.has(shape.c) ? visitedRings : shape.c && wished.has(shape.c) ? wanted : land;
      for (const polygon of shape.p) target.push(...polygon);
      if (shape.c && shape.c === focus) for (const polygon of shape.p) chosen.push(polygon[0]);
    }
    return { land: prepareRings(land), been: prepareRings(visitedRings), wanted: prepareRings(wanted), chosen: prepareRings(chosen) };
  }, [visitedKey, wishlistKey, focus]);
  const pins = useMemo(() => {
    const been = new Set(visitedKey.split(',').filter(Boolean));
    return dotsKey.split(',').filter(Boolean).flatMap((code) => {
      const position = countryPosition(code);
      return position ? [{ code, lon: position.longitude, lat: position.latitude, fill: been.has(code) ? VISITED : WISHLIST }] : [];
    });
  }, [dotsKey, visitedKey]);
  const cityPins = useMemo(() => citiesKey.split('|').filter(Boolean).map((text) => {
    const [lon, lat, status] = text.split(',');
    return { lon: Number(lon), lat: Number(lat), visited: status === 'visited' };
  }), [citiesKey]);

  // The drawing runs on the phone's UI thread. Everything a drawing function uses is copied there
  // whenever the function is made again (each render): the world's shapes are large, and copying
  // them five times per render made iOS close the app within seconds. Shared values are copied
  // once, only when the shapes or pins change.
  const shapes = useSharedValue(groups);
  const markers = useSharedValue({ pins, cityPins });
  useEffect(() => {
    shapes.set(groups);
  }, [groups, shapes]);
  useEffect(() => {
    markers.set({ pins, cityPins });
  }, [pins, cityPins, markers]);

  // A slow turn while nothing is open and nobody touches it.
  useFrameCallback(({ timeSincePreviousFrame }) => {
    if (still.get() || touching.get()) return;
    lon.set(lon.get() - (timeSincePreviousFrame ?? 16) * 0.004);
  });

  // Fly to the open country, or back out to the whole Earth.
  useEffect(() => {
    still.set(reduceMotion || Boolean(focus) || !AUTO_SPIN);
    const duration = reduceMotion ? 0 : 900;
    const move = { duration, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never };
    if (!focus) {
      maxZoom.set(MAX_ZOOM);
      fit.set(withTiming(1, move));
      zoom.set(withTiming(1, move));
      cy.set(withTiming(centerY, move));
      return;
    }
    const shape = WORLD_SHAPES.find((s) => s.c === focus);
    const position = countryPosition(focus);
    const center = (shape && shapeCenter(shape.p)) ?? (position ? { lon: position.longitude, lat: position.latitude } : null);
    if (!center) return;
    const reach = shape ? countryReach(shape.p, center) : 1.5;
    const room = Math.min((focusArea.bottom - focusArea.top) / 2, width / 2) * 0.82;
    cancelAnimation(lon);
    cancelAnimation(lat);
    maxZoom.set(MAX_FOCUSED_ZOOM);
    lon.set(withTiming(nearestLon(lon.get(), center.lon), move));
    lat.set(withTiming(Math.max(-80, Math.min(80, center.lat)), move));
    zoom.set(withTiming(1, move));
    fit.set(withTiming(Math.max(1, radiusToFit(reach, room) / baseRadius), move));
    cy.set(withTiming((focusArea.top + focusArea.bottom) / 2, move));
  }, [focus, reduceMotion, centerY, focusArea.top, focusArea.bottom, width, baseRadius, lon, lat, zoom, fit, cy, still, maxZoom]);

  const select = (x: number, y: number, centerLon: number, centerLat: number, r: number, middleY: number) => {
    const point = globeInvert(x, y, centerLon, centerLat, r, cx, middleY);
    if (!point) return onSelect(null);
    // Small countries are a dot: a tap close to one counts (closer when zoomed in).
    const near = 2.5 * Math.min(1, baseRadius / r * 2);
    const pin = pins.find((p) => Math.abs(p.lat - point.lat) < near && Math.abs(p.lon - point.lon) < near);
    onSelect(pin?.code ?? countryAt(point.lat, point.lon));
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
      const r = baseRadius * zoom.get() * fit.get();
      lon.set(lon.get() - (event.changeX / r) * 57.3);
      lat.set(Math.max(-80, Math.min(80, lat.get() + (event.changeY / r) * 57.3)));
    },
    onDeactivate: (event) => {
      'worklet';
      const r = baseRadius * zoom.get() * fit.get();
      lon.set(withDecay({ velocity: (-event.velocityX / r) * 57.3, deceleration: 0.996 }));
      lat.set(withDecay({ velocity: (event.velocityY / r) * 57.3, deceleration: 0.99, clamp: [-80, 80] }));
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
      zoom.set(Math.max(MIN_ZOOM, Math.min(maxZoom.get(), pinchStart.get() * event.scale)));
    },
  });
  const tap = useTapGesture({
    maxDistance: 10,
    onActivate: (event) => {
      'worklet';
      scheduleOnRN(select, event.x, event.y, lon.get(), lat.get(), baseRadius * zoom.get() * fit.get(), cy.get());
    },
  });
  // Whichever starts first wins: a drag once the finger moves, or a tap when it lifts in place.
  const gesture = useCompetingGestures(useSimultaneousGestures(pan, pinch), tap);

  // Every animated prop reads the shared values itself: Reanimated only redraws for values read
  // directly inside it, not through a helper.
  const landProps = useAnimatedProps(() => ({ d: globePath(shapes.get().land, lon.get(), lat.get(), baseRadius * zoom.get() * fit.get(), cx, cy.get()) }));
  const beenProps = useAnimatedProps(() => ({ d: globePath(shapes.get().been, lon.get(), lat.get(), baseRadius * zoom.get() * fit.get(), cx, cy.get()) }));
  const wantedProps = useAnimatedProps(() => ({ d: globePath(shapes.get().wanted, lon.get(), lat.get(), baseRadius * zoom.get() * fit.get(), cx, cy.get()) }));
  const chosenProps = useAnimatedProps(() => ({ d: globePath(shapes.get().chosen, lon.get(), lat.get(), baseRadius * zoom.get() * fit.get(), cx, cy.get()) }));
  const lineProps = useAnimatedProps(() => ({ d: globePath(LINES, lon.get(), lat.get(), baseRadius * zoom.get() * fit.get(), cx, cy.get(), false) }));
  const dotsPath = (kind: string, centerLon: number, centerLat: number, scale: number, middleY: number) => {
    'worklet';
    let d = '';
    const r = baseRadius * scale;
    const circle = (x: number, y: number, size: number) => `M${x - size} ${y}a${size} ${size} 0 1 0 ${size * 2} 0a${size} ${size} 0 1 0 ${-size * 2} 0`;
    if (kind === 'city-visited' || kind === 'city-wanted') {
      const size = Math.min(4, 1.2 + scale * 0.25);
      for (const city of markers.get().cityPins) {
        if (city.visited !== (kind === 'city-visited')) continue;
        const point = globePoint(city.lon, city.lat, centerLon, centerLat, r, cx, middleY);
        if (point) d += circle(point.x, point.y, size);
      }
      return d;
    }
    const size = 3.2 * Math.min(2, scale);
    for (const pin of markers.get().pins) {
      if (pin.fill !== kind) continue;
      const point = globePoint(pin.lon, pin.lat, centerLon, centerLat, r, cx, middleY);
      if (point) d += circle(point.x, point.y, size);
    }
    return d;
  };
  const beenDots = useAnimatedProps(() => ({ d: dotsPath(VISITED, lon.get(), lat.get(), zoom.get() * fit.get(), cy.get()) }));
  const wantedDots = useAnimatedProps(() => ({ d: dotsPath(WISHLIST, lon.get(), lat.get(), zoom.get() * fit.get(), cy.get()) }));
  const cityDots = useAnimatedProps(() => ({ d: dotsPath('city-visited', lon.get(), lat.get(), zoom.get() * fit.get(), cy.get()) }));
  const wantedCityDots = useAnimatedProps(() => ({ d: dotsPath('city-wanted', lon.get(), lat.get(), zoom.get() * fit.get(), cy.get()) }));
  const sphereProps = useAnimatedProps(() => ({ r: baseRadius * zoom.get() * fit.get(), cy: cy.get() }));
  const glowProps = useAnimatedProps(() => ({ r: baseRadius * zoom.get() * fit.get() * 1.22, cy: cy.get() }));

  const stars = starField(90, width, height);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bar }]}>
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
            <AnimatedCircle cx={cx} fill="url(#glow)" animatedProps={glowProps} />
            <AnimatedCircle cx={cx} fill="url(#ocean)" animatedProps={sphereProps} />
            <AnimatedPath fill="none" stroke="#FFFFFF" strokeOpacity={0.07} strokeWidth={0.8} animatedProps={lineProps} />
            <AnimatedPath fill={LAND} fillRule="evenodd" stroke={theme.bar} strokeWidth={0.6} animatedProps={landProps} />
            <AnimatedPath fill={WISHLIST} fillRule="evenodd" stroke={theme.bar} strokeWidth={0.6} animatedProps={wantedProps} />
            <AnimatedPath fill={VISITED} fillRule="evenodd" stroke={theme.bar} strokeWidth={0.6} animatedProps={beenProps} />
            <AnimatedPath fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinejoin="round" animatedProps={chosenProps} />
            <AnimatedPath fill={WISHLIST} stroke={theme.bar} strokeWidth={1} animatedProps={wantedDots} />
            <AnimatedPath fill={VISITED} stroke={theme.bar} strokeWidth={1} animatedProps={beenDots} />
            <AnimatedPath fill={WISHLIST} stroke={theme.bar} strokeWidth={1} animatedProps={wantedCityDots} />
            <AnimatedPath fill="#FFFFFF" stroke={theme.bar} strokeWidth={1} animatedProps={cityDots} />
            {/* Light from the top left and night on the far edge make it round. */}
            <AnimatedCircle cx={cx} fill="url(#shade)" animatedProps={sphereProps} />
          </Svg>
        </View>
      </GestureDetector>
    </View>
  );
}
