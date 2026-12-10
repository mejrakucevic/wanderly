/** Wanderly always uses its dark look, whatever the device setting (native pickers and maps follow it). */
export function useColorScheme() {
  return 'dark' as const;
}
