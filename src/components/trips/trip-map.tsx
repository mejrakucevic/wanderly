import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TripPin = { id: string; name: string; detail: string; lat: number; lng: number; kind: 'plan' | 'diary' };

/** Every pinned place of a trip on one map (plan items violet, diary entries orange). */
export function TripMap({ pins }: { pins: TripPin[] }) {
  const theme = useTheme();
  const map = useRef<MapView>(null);
  const fit = () => {
    if (pins.length === 1) {
      map.current?.animateToRegion({ latitude: pins[0].lat, longitude: pins[0].lng, latitudeDelta: 0.05, longitudeDelta: 0.05 }, 0);
    } else {
      map.current?.fitToCoordinates(pins.map((p) => ({ latitude: p.lat, longitude: p.lng })), { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false });
    }
  };
  return (
    <View style={[styles.frame, { borderColor: theme.border }]}>
      <MapView ref={map} style={StyleSheet.absoluteFill} userInterfaceStyle="dark" onMapReady={fit} toolbarEnabled={false} pitchEnabled={false}>
        {pins.map((pin) => (
          <Marker
            key={pin.id}
            coordinate={{ latitude: pin.lat, longitude: pin.lng }}
            title={pin.name}
            description={pin.detail}
            pinColor={pin.kind === 'plan' ? theme.primary : theme.visited}
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 220, borderRadius: Radius.card, borderWidth: 1, overflow: 'hidden' },
});
