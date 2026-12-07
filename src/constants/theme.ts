/**
 * Wanderly's colors. The app always uses its dark look: purple surfaces, violet for actions and the
 * selected tab, orange for countries you have been to and pink for your wishlist.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  dark: {
    text: '#FBF7FF',
    background: '#1A1026',
    backgroundElement: '#2A1A3D',
    backgroundSelected: '#4B2C73',
    textSecondary: '#C7B8DA',
    primary: '#A970FF',
    onPrimary: '#FFFFFF',
    border: '#41305A',
    accent: '#3A2358',
    danger: '#FFB4BE',
    /** Countries you have been to. */
    visited: '#F2994A',
    onVisited: '#2A1405',
    /** Countries on your wishlist. */
    pinWishlist: '#F59AC6',
    /** Land on the flat passport map. */
    land: '#DCCFEF',
    /** Header bars and the floating tab bar. */
    bar: '#140B1F',
    /** Passport cover and its gold lettering. */
    passport: '#5B2E91',
    gold: '#E8C77A',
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
