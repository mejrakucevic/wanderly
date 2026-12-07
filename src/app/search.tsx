import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { CONTINENTS } from '@/constants/continents';
import { ALL_COUNTRIES, countryFlag } from '@/constants/countries';
import { Radius, Spacing } from '@/constants/theme';
import { useTravelData } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { goBack } from '@/utils/navigation';

/** Search countries; choosing one shows it on the map with its panel open. */
export default function SearchScreen() {
  const theme = useTheme();
  const { countries } = useTravelData();
  const [query, setQuery] = useState('');
  const status = new Map(countries.map((c) => [c.country_code, c.status]));
  const search = query.trim().toLowerCase();
  const results = ALL_COUNTRIES
    .filter((c) => !search || c.name.toLowerCase().includes(search) || c.code.toLowerCase() === search)
    .sort((a, b) => {
      // Names that start with the search come first.
      const starts = Number(b.name.toLowerCase().startsWith(search)) - Number(a.name.toLowerCase().startsWith(search));
      return starts || a.name.localeCompare(b.name);
    });

  // From Explore, a country opens its Explore page; otherwise it is shown on the map.
  const target = useLocalSearchParams<{ target?: string }>().target;
  const open = (code: string) => (target === 'explore'
    ? router.replace({ pathname: '/explore/country/[code]', params: { code } })
    : router.navigate({ pathname: '/', params: { country: code } }));

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.page, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <View style={[styles.input, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <AppIcon name="search" color={theme.textSecondary} size={20} />
          <TextInput
            accessibilityLabel="Search countries"
            placeholder="Search countries"
            placeholderTextColor={theme.textSecondary}
            value={query}
            onChangeText={setQuery}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => results[0] && open(results[0].code)}
            clearButtonMode="while-editing"
            style={[styles.text, { color: theme.text }]}
          />
        </View>
        <Pressable accessibilityRole="button" onPress={() => goBack()} hitSlop={8} style={styles.cancel}>
          <ThemedText themeColor="primary">Cancel</ThemedText>
        </Pressable>
      </View>
      <FlatList
        data={results}
        keyExtractor={(c) => c.code}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListEmptyComponent={<ThemedText themeColor="textSecondary" style={styles.empty}>No country matches “{query.trim()}”.</ThemedText>}
        renderItem={({ item }) => {
          const saved = status.get(item.code);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.name}${saved === 'visited' ? ', visited' : saved === 'wishlist' ? ', want to go' : ''}`}
              onPress={() => open(item.code)}
              style={({ pressed }) => [styles.row, { borderBottomColor: theme.border }, pressed && { backgroundColor: theme.backgroundElement }]}>
              <ThemedText style={styles.flag}>{countryFlag(item.code)}</ThemedText>
              <View style={styles.flex}>
                <ThemedText style={styles.name}>{item.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">{CONTINENTS[item.continent].name}</ThemedText>
              </View>
              {saved === 'visited' ? <AppIcon name="check" color={theme.visited} size={22} /> : null}
              {saved === 'wishlist' ? <AppIcon name="heart" color={theme.pinWishlist} size={20} /> : null}
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three },
  input: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 52, borderRadius: Radius.pill, borderWidth: 1, paddingHorizontal: Spacing.three },
  text: { flex: 1, fontSize: 17, paddingVertical: Spacing.two },
  cancel: { minHeight: 44, justifyContent: 'center' },
  list: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.six },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 64, borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.one },
  flag: { fontSize: 30, lineHeight: 38 },
  name: { fontSize: 17, fontWeight: '600' },
  flex: { flex: 1 },
  empty: { textAlign: 'center', marginTop: Spacing.five },
});
