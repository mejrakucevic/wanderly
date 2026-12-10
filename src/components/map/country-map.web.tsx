// react-native-maps has no web support, so the web build shows the flat SVG world map instead.
import { StyleSheet, View } from 'react-native';

import type { CountryMapProps } from '@/components/map/country-map';
import { WorldSvg } from '@/components/map/world-svg';
import { useTheme } from '@/hooks/use-theme';

export function CountryMap({ visited, wishlist, selected, onSelect, insets }: CountryMapProps) {
  const theme = useTheme();
  const fillFor = (code: string) =>
    visited.has(code) ? theme.visited : wishlist.has(code) ? theme.pinWishlist : code === selected ? theme.backgroundSelected : undefined;
  return (
    <View style={[StyleSheet.absoluteFill, styles.sea, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <WorldSvg
        fillFor={fillFor}
        land="#3D2B4C"
        border="#1D1326"
        selected={selected}
        selectedStroke={theme.text}
        onSelect={onSelect}
        dots={[...visited, ...wishlist, ...(selected ? [selected] : [])]}
        style={styles.map}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sea: { backgroundColor: '#140C1B', justifyContent: 'center' },
  map: { maxHeight: '100%' },
});
