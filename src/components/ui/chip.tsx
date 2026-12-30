import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function Chip({ label, selected, onPress, quiet = false }: { label: string; selected: boolean; onPress: () => void; quiet?: boolean }) {
  const theme = useTheme();
  if (quiet) {
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected, checked: selected }}
        onPress={onPress}
        style={({ pressed }) => [styles.quiet, { borderBottomColor: selected ? theme.primary : 'transparent', opacity: pressed ? 0.6 : 1 }]}>
        <ThemedText type={selected ? 'smallBold' : 'small'} themeColor={selected ? 'text' : 'textSecondary'}>{label}</ThemedText>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, {
        backgroundColor: selected ? theme.primary : theme.backgroundElement,
        borderColor: selected ? theme.primary : theme.border,
        opacity: pressed ? 0.8 : 1,
      }]}>
      <ThemedText type="smallBold" themeColor={selected ? 'onPrimary' : 'text'}>{label}</ThemedText>
    </Pressable>
  );
}

/** A horizontally scrolling single-choice row of chips. `quiet` shows plain words, the chosen one underlined. */
export function ChipGroup<T extends string>({ options, value, onChange, label, quiet = false }: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  quiet?: boolean;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      contentContainerStyle={quiet ? styles.quietRow : styles.row}
      style={styles.scroller}>
      {options.map((option) => (
        <Chip key={option.value} quiet={quiet} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: 40, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, borderWidth: 1, justifyContent: 'center' },
  quiet: { minHeight: 36, justifyContent: 'center', borderBottomWidth: 2 },
  row: { gap: Spacing.two },
  quietRow: { gap: Spacing.four },
  scroller: { flexGrow: 0 },
});
