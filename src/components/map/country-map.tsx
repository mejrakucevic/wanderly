import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Circle, Polygon } from 'react-native-maps';

import { countryPosition } from '@/constants/countries';
import { countryAt, countryBounds, countryPolygons, hasOutline } from '@/constants/world';
import { useTheme } from '@/hooks/use-theme';

export type CountryMapProps = {
  visited: ReadonlySet<string>;
  wishlist: ReadonlySet<string>;
  selected: string | null;
  /** Called with the tapped country, or null when the sea or empty land is tapped. */
  onSelect: (code: string | null) => void;
  /** Space covered at the top and bottom (top bar, country panel, tab bar), kept clear when zooming to a country. */
  insets: { top: number; bottom: number };
  /** Shows the blue "you are here" dot. Only pass true once location permission is granted. */
  showsUserLocation?: boolean;
};

const VISITED_FILL = 'rgba(242, 153, 74, 0.85)';
const WISHLIST_FILL = 'rgba(167, 139, 250, 0.5)';
const SELECTED_FILL = 'rgba(255, 255, 255, 0.12)';

/** Dark map style for Google Maps on Android (iOS follows `userInterfaceStyle`). */
const ANDROID_DARK = [
  { elementType: 'geometry', stylers: [{ color: '#212125' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9a9aa3' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1b1b1f' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#4a4a52' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#121215' }] },
];

/**
 * Full-screen world map (Apple Maps on iOS, Google Maps on Android). Countries you have been to are
 * filled orange, wishlist countries purple. Tapping anywhere selects the country under your finger.
 */
export function CountryMap({ visited, wishlist, selected, onSelect, insets, showsUserLocation = false }: CountryMapProps) {
  const theme = useTheme();
  const map = useRef<MapView>(null);
  const [isReady, setIsReady] = useState(false);

  const zoomToSelected = useEffectEvent(() => {
    if (!selected || !isReady) return;
    const bounds = countryBounds(selected);
    if (bounds) {
      map.current?.fitToCoordinates(bounds, {
        edgePadding: { top: insets.top + 24, bottom: insets.bottom + 24, left: 40, right: 40 },
        animated: true,
      });
    }
  });
  useEffect(() => zoomToSelected(), [selected, isReady]);

  const filled = [...new Set([...visited, ...wishlist, ...(selected ? [selected] : [])])];

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={{ latitude: 40, longitude: 15, latitudeDelta: 70, longitudeDelta: 70 }}
      userInterfaceStyle="dark"
      customMapStyle={Platform.OS === 'android' ? ANDROID_DARK : undefined}
      showsPointsOfInterests={false}
      showsUserLocation={showsUserLocation}
      showsMyLocationButton={false}
      showsBuildings={false}
      pitchEnabled={false}
      rotateEnabled={false}
      toolbarEnabled={false}
      onMapReady={() => setIsReady(true)}
      onPress={(event) => {
        const { latitude, longitude } = event.nativeEvent.coordinate;
        onSelect(countryAt(latitude, longitude));
      }}>
      {filled.flatMap((code) => {
        const fill = visited.has(code) ? VISITED_FILL : wishlist.has(code) ? WISHLIST_FILL : SELECTED_FILL;
        const isSelected = code === selected;
        if (!hasOutline(code)) {
          const position = countryPosition(code);
          return position ? [(
            <Circle key={code} center={position} radius={isSelected ? 60000 : 35000} fillColor={fill} strokeColor={isSelected ? theme.text : fill} strokeWidth={isSelected ? 2 : 1} />
          )] : [];
        }
        return countryPolygons(code).map((polygon, index) => (
          <Polygon
            key={`${code}-${index}`}
            coordinates={polygon.coordinates}
            holes={polygon.holes}
            fillColor={fill}
            strokeColor={isSelected ? theme.text : 'rgba(0, 0, 0, 0.35)'}
            strokeWidth={isSelected ? 2 : 1}
            tappable
            onPress={() => onSelect(code)}
          />
        ));
      })}
    </MapView>
  );
}
