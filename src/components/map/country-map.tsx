import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, Polygon } from 'react-native-maps';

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
  /** Your cities, drawn as small dots. */
  cities?: { id: string; name: string; latitude: number; longitude: number; status: string }[];
};

const VISITED_FILL = 'rgba(242, 153, 74, 0.85)';
const WISHLIST_FILL = 'rgba(245, 154, 198, 0.55)';
const SELECTED_FILL = 'rgba(169, 112, 255, 0.4)';

/** Dark map style for Google Maps on Android (iOS follows `userInterfaceStyle`). */
const ANDROID_DARK = [
  { elementType: 'geometry', stylers: [{ color: '#271a31' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#b6a6c4' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1d1326' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#5a4468' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#140c1b' }] },
];

/**
 * Full-screen world map (Apple Maps on iOS, Google Maps on Android). Countries you have been to are
 * filled orange, wishlist countries pink. Tapping anywhere selects the country under your finger.
 */
export function CountryMap({ visited, wishlist, selected, onSelect, insets, showsUserLocation = false, cities = [] }: CountryMapProps) {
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
      {cities.map((city) => (
        <Marker
          key={city.id}
          coordinate={{ latitude: city.latitude, longitude: city.longitude }}
          title={city.name}
          anchor={{ x: 0.5, y: 0.5 }}
          tracksViewChanges={false}>
          <View style={[styles.cityDot, { backgroundColor: city.status === 'visited' ? '#FFFFFF' : theme.pinWishlist, borderColor: theme.passport }]} />
        </Marker>
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  cityDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
});
