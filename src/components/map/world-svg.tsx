import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { countryPosition } from '@/constants/countries';
import { FLAT_MAP, FLAT_PATHS, flatPoint, hasOutline } from '@/constants/world';

type Props = {
  /** Fill for a country, or undefined for plain land. */
  fillFor: (code: string) => string | undefined;
  land: string;
  /** Thin lines between countries (usually the background color). */
  border: string;
  selected?: string | null;
  selectedStroke?: string;
  /** Makes countries tappable. */
  onSelect?: (code: string) => void;
  /** Small countries without an outline that should still show, as a dot. */
  dots?: string[];
  style?: StyleProp<ViewStyle>;
};

/**
 * The whole world on a flat (equirectangular) map drawn with SVG: no map tiles, works offline and
 * on the web. Used for the passport map, and as the main map on the web.
 */
export const WorldSvg = memo(function WorldSvg({ fillFor, land, border, selected, selectedStroke = '#FFFFFF', onSelect, dots = [], style }: Props) {
  return (
    <View style={[styles.frame, style]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${FLAT_MAP.width} ${FLAT_MAP.height}`} preserveAspectRatio="xMidYMid meet">
        {FLAT_PATHS.map(({ code, d }, index) => (
          <Path
            key={code || `land-${index}`}
            d={d}
            fill={(code && fillFor(code)) || land}
            fillRule="evenodd"
            stroke={code && code === selected ? selectedStroke : border}
            strokeWidth={code && code === selected ? 0.6 : 0.2}
            onPress={onSelect && code ? () => onSelect(code) : undefined}
          />
        ))}
        {dots.filter((code) => !hasOutline(code)).map((code) => {
          const position = countryPosition(code);
          const fill = fillFor(code);
          if (!position || !fill) return null;
          const [cx, cy] = flatPoint(position.longitude, position.latitude);
          return (
            <Circle
              key={code}
              cx={cx}
              cy={cy}
              r={code === selected ? 2 : 1.3}
              fill={fill}
              stroke={code === selected ? selectedStroke : border}
              strokeWidth={0.3}
              onPress={onSelect ? () => onSelect(code) : undefined}
            />
          );
        })}
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: FLAT_MAP.width / FLAT_MAP.height },
});
