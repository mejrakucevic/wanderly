import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { HeroScreen } from '@/components/explore/hero-screen';
import { ThemedText } from '@/components/themed-text';
import { ActionButton } from '@/components/ui/action-button';
import { Card } from '@/components/ui/card';
import { countryFlag, countryName } from '@/constants/countries';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { useTheme } from '@/hooks/use-theme';
import { getPlace } from '@/services/explore';

/** A destination (city, park, island…): Wikipedia photo and description, and the weather there. */
export default function ExplorePlaceScreen() {
  const theme = useTheme();
  const { title = '', country } = useLocalSearchParams<{ title: string; country?: string }>();
  const { data, error, isLoading, retry } = useRequest(title || null, () => getPlace(title));
  const code = country?.toUpperCase();

  return (
    <HeroScreen
      image={data?.image}
      kicker={code ? `${countryFlag(code)}  ${countryName(code).toUpperCase()}` : undefined}
      title={data?.title ?? title}
      subtitle={data?.description}>
      {isLoading ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}
      {error ? (
        <Card>
          <ThemedText themeColor="danger">{error}</ThemedText>
          <ActionButton secondary label="Try again" onPress={retry} />
        </Card>
      ) : null}
      {data ? (
        <>
          {data.weather ? (
            <Card style={styles.weather}>
              <ThemedText style={styles.weatherEmoji}>{data.weather.emoji}</ThemedText>
              <View style={styles.flex}>
                <ThemedText type="small" themeColor="textSecondary">Right now</ThemedText>
                <ThemedText style={styles.temperature}>{data.weather.temperature_c}°C · {data.weather.text}</ThemedText>
              </View>
            </Card>
          ) : null}
          {data.extract ? (
            <Card>
              <ThemedText style={styles.body}>{data.extract}</ThemedText>
              {data.url ? <ThemedText themeColor="primary" type="smallBold" onPress={() => void WebBrowser.openBrowserAsync(data.url!)}>Read more on Wikipedia</ThemedText> : null}
            </Card>
          ) : null}
          <ActionButton label={`Plan a trip to ${data.title}`} onPress={() => router.push({ pathname: '/trip-form', params: { destination: data.title } })} />
          {code ? <ActionButton secondary label={`Explore ${countryName(code)}`} onPress={() => router.push({ pathname: '/explore/country/[code]', params: { code } })} /> : null}
          <ThemedText type="small" themeColor="textSecondary" style={styles.credit}>Text and photo: Wikipedia · Weather: Open-Meteo</ThemedText>
        </>
      ) : null}
    </HeroScreen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: Spacing.five },
  weather: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  weatherEmoji: { fontSize: 44, lineHeight: 52 },
  temperature: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  flex: { flex: 1 },
  body: { fontSize: 16, lineHeight: 24 },
  credit: { textAlign: 'center' },
});
