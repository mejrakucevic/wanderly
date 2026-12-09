import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { PersonAvatar } from '@/components/social/person-avatar';
import { ThemedText } from '@/components/themed-text';
import { AppIcon } from '@/components/ui/app-icon';
import { Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/data/travel-store';
import { useTheme } from '@/hooks/use-theme';
import { searchPeople, type PersonResult } from '@/services/social';

/** Find Wanderly travelers who have posted, by name or @username. */
export function PeopleView() {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PersonResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const search = query.trim();

  useEffect(() => {
    if (search.replace(/^@/, '').length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      setSearching(true);
      searchPeople(search)
        .then((rows) => { if (active) { setResults(rows); setError(null); } })
        .catch((cause) => { if (active) setError(errorMessage(cause)); })
        .finally(() => { if (active) setSearching(false); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [search]);

  const shown = search.replace(/^@/, '').length < 2 ? null : results;
  return (
    <View style={styles.list}>
      <View style={[styles.input, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        <AppIcon name="search" color={theme.textSecondary} size={18} />
        <TextInput
          accessibilityLabel="Search people"
          placeholder="Name or @username"
          placeholderTextColor={theme.textSecondary}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.text, { color: theme.text }]}
        />
        {searching ? <ActivityIndicator color={theme.primary} /> : null}
      </View>
      {error ? <ThemedText themeColor="danger">{error}</ThemedText> : null}
      {shown === null ? <ThemedText themeColor="textSecondary">People appear here once they have posted to the Wanderly feed.</ThemedText> : null}
      {shown && !shown.length && !searching ? <ThemedText themeColor="textSecondary">Nobody found for “{search}”.</ThemedText> : null}
      {(shown ?? []).map((person) => (
        <Pressable
          key={person.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/person/[id]', params: { id: person.id } })}
          style={({ pressed }) => [styles.row, { borderBottomColor: theme.border }, pressed && { opacity: 0.7 }]}>
          <PersonAvatar name={person.name} url={person.avatar_url} />
          <View style={styles.flex}>
            <ThemedText type="smallBold">{person.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {person.username ? `@${person.username} · ` : ''}{person.posts} post{person.posts === 1 ? '' : 's'}
            </ThemedText>
          </View>
          <AppIcon name="chevron" color={theme.textSecondary} size={16} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.three },
  input: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: Spacing.three, minHeight: 48 },
  text: { flex: 1, fontSize: 16, paddingVertical: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth },
  flex: { flex: 1 },
});
