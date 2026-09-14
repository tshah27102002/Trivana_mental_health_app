import React, { ReactNode } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts';

type Edge = 'top' | 'bottom' | 'left' | 'right';

interface SafeScreenProps {
  children: ReactNode;
  backgroundColor?: string;
  statusBarStyle?: 'default' | 'light-content' | 'dark-content';
  statusBarBackgroundColor?: string;
  excludeTop?: boolean;
  excludeBottom?: boolean;
  excludeLeft?: boolean;
  excludeRight?: boolean;
  edges?: Edge[];
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
}

const SafeScreen: React.FC<SafeScreenProps> = ({
  children,
  backgroundColor,
  statusBarStyle = 'light-content',
  statusBarBackgroundColor = 'transparent',
  excludeTop = false,
  excludeBottom = false,
  excludeLeft = false,
  excludeRight = false,
  edges,
  style,
  contentContainerStyle,
}) => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const defaultBackgroundColor = backgroundColor || 
    (theme.isDark ? theme.colors.dark.background : theme.colors.light.background);

  // If edges prop is provided, use it to determine which edges to include
  const shouldIncludeTop = edges ? edges.includes('top') : !excludeTop;
  const shouldIncludeBottom = edges ? edges.includes('bottom') : !excludeBottom;
  const shouldIncludeLeft = edges ? edges.includes('left') : !excludeLeft;
  const shouldIncludeRight = edges ? edges.includes('right') : !excludeRight;

  const containerStyle: ViewStyle = {
    ...styles.container,
    backgroundColor: defaultBackgroundColor,
    paddingTop: shouldIncludeTop ? insets.top : 0,
    paddingBottom: shouldIncludeBottom ? insets.bottom : 0,
    paddingLeft: shouldIncludeLeft ? insets.left : 0,
    paddingRight: shouldIncludeRight ? insets.right : 0,
    ...style,
  };

  return (
    <View style={containerStyle}>
      <StatusBar
        barStyle={statusBarStyle}
        backgroundColor={statusBarBackgroundColor}
        translucent
      />
      <View style={[styles.content, contentContainerStyle]}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});

export default SafeScreen;