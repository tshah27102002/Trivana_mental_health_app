import { Dimensions } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Screen size categories
export const isSmallDevice = SCREEN_WIDTH < 375;
export const isMediumDevice = SCREEN_WIDTH >= 375 && SCREEN_WIDTH < 414;
export const isLargeDevice = SCREEN_WIDTH >= 414;
export const isTablet = SCREEN_WIDTH >= 768;

export const getResponsiveValue = (
  phone: number,
  tablet: number,
  isTablet: boolean
): number => {
  return isTablet ? tablet : phone;
};

export const getScaledSize = (
  size: number,
  width: number,
  baseWidth: number = 375
): number => {
  return Math.round((size * width) / baseWidth);
};

export const getResponsiveMargin = (
  base: number,
  width: number,
  isTablet: boolean
): number => {
  if (isTablet) {
    return Math.max(base * 1.5, width * 0.08);
  }
  return base;
};

export const getFlexibleSpacing = (
  baseSpacing: number,
  screenHeight: number,
  minSpacing: number = baseSpacing * 0.5,
  maxSpacing: number = baseSpacing * 2
): number => {
  const ratio = screenHeight / 800; // Base height of 800px
  const scaledSpacing = baseSpacing * ratio;
  return Math.max(minSpacing, Math.min(maxSpacing, scaledSpacing));
};

// Get responsive font size based on screen width
export const getResponsiveFontSize = (baseSize: number): number => {
  if (isSmallDevice) {
    return baseSize * 0.9;
  } else if (isTablet) {
    return baseSize * 1.2;
  }
  return baseSize;
};

// Get responsive padding based on screen size
export const getResponsivePadding = (basePadding: number): number => {
  if (isSmallDevice) {
    return basePadding * 0.85;
  } else if (isTablet) {
    return basePadding * 1.3;
  }
  return basePadding;
};

// Get responsive height percentage
export const getHeightPercent = (percent: number): number => {
  return (SCREEN_HEIGHT * percent) / 100;
};

// Get responsive width percentage
export const getWidthPercent = (percent: number): number => {
  return (SCREEN_WIDTH * percent) / 100;
};

// Get responsive gap/spacing
export const getResponsiveGap = (baseGap: number): number => {
  if (isSmallDevice) {
    return baseGap * 0.75;
  } else if (isTablet) {
    return baseGap * 1.5;
  }
  return baseGap;
};