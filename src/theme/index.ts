import { Colors, ColorScheme } from './colors';
import { Typography } from './typography';
import { Spacing } from './spacing';
import { Shadows } from './shadows';

export interface Theme {
  colors: typeof Colors;
  typography: typeof Typography;
  spacing: typeof Spacing;
  shadows: typeof Shadows;
  isDark: boolean;
  colorScheme: ColorScheme;
}

export const createTheme = (colorScheme: ColorScheme = 'light'): Theme => ({
  colors: Colors,
  typography: Typography,
  spacing: Spacing,
  shadows: Shadows,
  isDark: colorScheme === 'dark',
  colorScheme,
});

// Border radius values
export const BorderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  '3xl': 24,
  full: 9999,
};

// Animation durations
export const Animations = {
  duration: {
    fast: 150,
    normal: 300,
    slow: 500,
  },
  easing: {
    linear: 'linear',
    ease: 'ease',
    easeIn: 'ease-in',
    easeOut: 'ease-out',
    easeInOut: 'ease-in-out',
  },
};

// Breakpoints for responsive design
export const Breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
};

export * from './colors';
export * from './typography';
export * from './spacing';
export * from './shadows';