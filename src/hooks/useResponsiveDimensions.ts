import { useState, useEffect } from 'react';
import { Dimensions, ScaledSize } from 'react-native';

interface ResponsiveDimensions {
  width: number;
  height: number;
  isTablet: boolean;
  isLandscape: boolean;
  scale: number;
  fontScale: number;
}

const useResponsiveDimensions = (): ResponsiveDimensions => {
  const [dimensions, setDimensions] = useState(() => {
    const { width, height } = Dimensions.get('window');
    const { scale, fontScale } = Dimensions.get('window');

    return {
      width,
      height,
      isTablet: Math.min(width, height) >= 768,
      isLandscape: width > height,
      scale,
      fontScale,
    };
  });

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }: { window: ScaledSize }) => {
      const { width, height, scale, fontScale } = window;

      setDimensions({
        width,
        height,
        isTablet: Math.min(width, height) >= 768,
        isLandscape: width > height,
        scale,
        fontScale,
      });
    });

    return () => subscription?.remove();
  }, []);

  return dimensions;
};

export default useResponsiveDimensions;