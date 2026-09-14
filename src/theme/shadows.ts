import { ViewStyle } from 'react-native';
import { Platform } from 'react-native';

type ShadowStyle = Pick<ViewStyle, 'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius' | 'elevation'>;

export const Shadows = {
  // Light theme shadows
  light: {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    } as ShadowStyle,
    
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 2,
      elevation: Platform.OS === 'android' ? 2 : 0,
    } as ShadowStyle,
    
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 6,
      elevation: Platform.OS === 'android' ? 4 : 0,
    } as ShadowStyle,
    
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: Platform.OS === 'android' ? 8 : 0,
    } as ShadowStyle,
    
    xl: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.2,
      shadowRadius: 16,
      elevation: Platform.OS === 'android' ? 12 : 0,
    } as ShadowStyle,
    
    '2xl': {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 16 },
      shadowOpacity: 0.25,
      shadowRadius: 20,
      elevation: Platform.OS === 'android' ? 16 : 0,
    } as ShadowStyle,
  },
  
  // Dark theme shadows (more pronounced)
  dark: {
    none: {
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
      elevation: 0,
    } as ShadowStyle,
    
    sm: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.3,
      shadowRadius: 2,
      elevation: Platform.OS === 'android' ? 2 : 0,
    } as ShadowStyle,
    
    md: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 6,
      elevation: Platform.OS === 'android' ? 4 : 0,
    } as ShadowStyle,
    
    lg: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.5,
      shadowRadius: 12,
      elevation: Platform.OS === 'android' ? 8 : 0,
    } as ShadowStyle,
    
    xl: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.6,
      shadowRadius: 16,
      elevation: Platform.OS === 'android' ? 12 : 0,
    } as ShadowStyle,
    
    '2xl': {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 16 },
      shadowOpacity: 0.7,
      shadowRadius: 20,
      elevation: Platform.OS === 'android' ? 16 : 0,
    } as ShadowStyle,
  },
  
  // Special effects
  glassmorphism: {
    light: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.1,
      shadowRadius: 24,
      elevation: Platform.OS === 'android' ? 8 : 0,
    } as ShadowStyle,
    
    dark: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 24,
      elevation: Platform.OS === 'android' ? 8 : 0,
    } as ShadowStyle,
  },
};