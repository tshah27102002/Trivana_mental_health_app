// 8pt Grid System
export const Spacing = {
  // Base unit (8pt)
  unit: 8,
  
  // Spacing scale
  0: 0,
  1: 4,   // 0.5 * unit
  2: 8,   // 1 * unit  
  3: 12,  // 1.5 * unit
  4: 16,  // 2 * unit
  5: 20,  // 2.5 * unit
  6: 24,  // 3 * unit
  8: 32,  // 4 * unit
  10: 40, // 5 * unit
  12: 48, // 6 * unit
  16: 64, // 8 * unit
  20: 80, // 10 * unit
  24: 96, // 12 * unit
  32: 128, // 16 * unit
  40: 160, // 20 * unit
  48: 192, // 24 * unit
  56: 224, // 28 * unit
  64: 256, // 32 * unit
  
  // Semantic spacing
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 40,
  '3xl': 48,
  '4xl': 64,
  '5xl': 80,
  '6xl': 96,
  
  // Component specific spacing
  component: {
    padding: {
      xs: 8,
      sm: 12,
      md: 16,
      lg: 20,
      xl: 24,
    },
    margin: {
      xs: 4,
      sm: 8,  
      md: 12,
      lg: 16,
      xl: 20,
    },
    gap: {
      xs: 4,
      sm: 8,
      md: 12,
      lg: 16,
      xl: 20,
    },
  },
  
  // Screen margins
  screen: {
    horizontal: 20,
    vertical: 16,
  },
};