// react-native-maps has no web support: the web shows the pins as a list with links to a map.
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import type { TripPin } from '@/components/trips/trip-map';
import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type { TripPin };

export function TripMap({ pins }: { pins: TripPin[] }) {
  const theme = useTheme();
  return (
    <Card raised>
      <ThemedText type="smallBold">Places in this trip</ThemedText>
      {pins.map((pin) => (
        <Pressable
          key={pin.id}
          accessibilityRole="link"
          onPress={() => void Linking.openURL(`https://www.openstreetmap.org/?mlat=${pin.lat}&mlon=${pin.lng}#map=16/${pin.lat}/${pin.lng}`)}
          style={styles.row}>
          <AppIcon name="pin" color={pin.kind === 'plan' ? theme.primary : theme.visited} size={18} />
          <View style={styles.flex}>
            <ThemedText>{pin.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{pin.detail}</ThemedText>
          </View>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 48 },
  flex: { flex: 1 },
});
