/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withDelay,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '../contexts';
import { Luna } from '../components/mascot';
import { RootStackParamList } from '../types/navigation';

type SplashScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Splash'>;

const AnimatedView = Animated.createAnimatedComponent(View);
const AnimatedText = Animated.createAnimatedComponent(Text);

const SplashScreen: React.FC = () => {
  const navigation = useNavigation<SplashScreenNavigationProp>();
  const { theme } = useTheme();
  
  // Animation values
  const logoScale = useSharedValue(0);
  const logoOpacity = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const titleTranslateY = useSharedValue(20);
  const subtitleOpacity = useSharedValue(0);
  const subtitleTranslateY = useSharedValue(20);
  
  // Navigate to auth after animation
  const navigateToAuth = () => {
    navigation.replace('Auth');
  };
  
  useEffect(() => {
    // Start animation sequence
    logoOpacity.value = withTiming(1, { duration: 800 });
    logoScale.value = withSequence(
      withSpring(1.2, { damping: 10 }),
      withSpring(1, { damping: 8 })
    );
    
    titleOpacity.value = withDelay(600, withTiming(1, { duration: 600 }));
    titleTranslateY.value = withDelay(600, withSpring(0));
    
    subtitleOpacity.value = withDelay(1000, withTiming(1, { duration: 600 }));
    subtitleTranslateY.value = withDelay(1000, withSpring(0));
    
    // Navigate after all animations complete
    const timer = setTimeout(() => {
      runOnJS(navigateToAuth)();
    }, 3000);
    
    return () => clearTimeout(timer);
  }, [logoScale, logoOpacity, titleOpacity, titleTranslateY, subtitleOpacity, subtitleTranslateY, navigateToAuth]);
  
  // Animated styles
  const logoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));
  
  const titleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleTranslateY.value }],
  }));
  
  const subtitleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
    transform: [{ translateY: subtitleTranslateY.value }],
  }));
  
  const gradientColors = theme.isDark
    ? [theme.colors.dark.background, theme.colors.primary[900], theme.colors.secondary[900]]
    : [theme.colors.light.background, theme.colors.primary[100], theme.colors.secondary[100]];

  return (
    <LinearGradient
      colors={gradientColors}
      style={styles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      
      <View style={styles.content}>
        {/* Logo/Mascot */}
        <AnimatedView style={[styles.logoContainer, logoAnimatedStyle]}>
          <Luna
            size={120}
            mood="happy"
            animated={true}
          />
        </AnimatedView>
        
        {/* App Title */}
        <AnimatedText
          style={[
            styles.title,
            titleAnimatedStyle,
            {
              color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
              fontFamily: theme.typography.fontFamily.bold,
              fontSize: theme.typography.fontSize['4xl'],
              lineHeight: theme.typography.lineHeight['4xl'],
            }
          ]}
        >
          Trivana
        </AnimatedText>
        
        {/* Subtitle */}
        <AnimatedText
          style={[
            styles.subtitle,
            subtitleAnimatedStyle,
            {
              color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
              fontFamily: theme.typography.fontFamily.regular,
              fontSize: theme.typography.fontSize.lg,
              lineHeight: theme.typography.lineHeight.lg,
            }
          ]}
        >
          Your wellness companion
        </AnimatedText>
        
        {/* Tagline */}
        <AnimatedText
          style={[
            styles.tagline,
            subtitleAnimatedStyle,
            {
              color: theme.colors.primary[500],
              fontFamily: theme.typography.fontFamily.medium,
              fontSize: theme.typography.fontSize.sm,
              lineHeight: theme.typography.lineHeight.sm,
            }
          ]}
        >
          Mental health support for college students
        </AnimatedText>
      </View>
      
      {/* Bottom decoration */}
      <View style={styles.bottomDecoration}>
        <View
          style={[
            styles.decorationDot,
            { backgroundColor: theme.colors.primary[400] }
          ]}
        />
        <View
          style={[
            styles.decorationDot,
            { backgroundColor: theme.colors.secondary[400] }
          ]}
        />
        <View
          style={[
            styles.decorationDot,
            { backgroundColor: theme.colors.accent[400] }
          ]}
        />
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  logoContainer: {
    marginBottom: 32,
  },
  title: {
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -1,
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: 4,
  },
  tagline: {
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  bottomDecoration: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  decorationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
});

export default SplashScreen;