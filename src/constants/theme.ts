/**
 * Wanderly's colors. The app always uses its dark look: a near-black background, orange for
 * countries you have been to and blue for actions and the selected tab.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  dark: {
    text: '#F4F4F6',
    background: '#1B1B1F',
    backgroundElement: '#2A2A30',
    backgroundSelected: '#3A3A42',
    textSecondary: '#A0A0AB',
    primary: '#3D8BFD',
    onPrimary: '#FFFFFF',
    border: '#3A3A42',
    accent: '#26334A',
    danger: '#FF7A85',
    /** Countries you have been to. */
    visited: '#F2994A',
    onVisited: '#1B1B1F',
    /** Countries on your wishlist. */
    pinWishlist: '#A78BFA',
    /** Land on the flat passport map. */
    land: '#D3D3D8',
    /** Header bars and the floating tab bar. */
    bar: '#141417',
  },
} as const;

export type ThemeColor = keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
/** Room to leave below scrolling content so the floating tab bar does not cover it. */
export const FloatingTabBarSpace = 110;
export const MaxContentWidth = 800;

export const Radius = { small: 12, card: 24, pill: 999 } as const;
