import React, { useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar, Dimensions } from 'react-native';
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
  interpolate,
  withRepeat,
} from 'react-native-reanimated';
import { useTheme } from '../contexts';
import { RootStackParamList } from '../types/navigation';

type SplashScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Splash'>;

const AnimatedView = Animated.createAnimatedComponent(View);
const AnimatedText = Animated.createAnimatedComponent(Text);

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const ProperSplashScreen: React.FC = () => {
  const navigation = useNavigation<SplashScreenNavigationProp>();
  const { theme } = useTheme();
  
  // Animation values
  const logoScale = useSharedValue(0);
  const logoOpacity = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const titleTranslateY = useSharedValue(30);
  const subtitleOpacity = useSharedValue(0);
  const subtitleTranslateY = useSharedValue(20);
  const mascotScale = useSharedValue(0);
  const mascotOpacity = useSharedValue(0);
  const floatY = useSharedValue(0);
  const sparkleRotation = useSharedValue(0);
  const backgroundProgress = useSharedValue(0);
  
  // Navigate to auth after animation
  const navigateToAuth = () => {
    navigation.replace('Auth');
  };
  
  useEffect(() => {
    // Background gradient animation
    backgroundProgress.value = withTiming(1, { duration: 3000 });
    
    // Logo entrance animation
    logoOpacity.value = withDelay(300, withTiming(1, { duration: 800 }));
    logoScale.value = withDelay(300, withSequence(
      withSpring(1.3, { damping: 8, stiffness: 100 }),
      withSpring(1, { damping: 12, stiffness: 150 })
    ));
    
    // Title entrance
    titleOpacity.value = withDelay(800, withTiming(1, { duration: 600 }));
    titleTranslateY.value = withDelay(800, withSpring(0, { damping: 10 }));
    
    // Subtitle entrance
    subtitleOpacity.value = withDelay(1200, withTiming(1, { duration: 600 }));
    subtitleTranslateY.value = withDelay(1200, withSpring(0, { damping: 10 }));
    
    // Mascot entrance
    mascotOpacity.value = withDelay(1600, withTiming(1, { duration: 800 }));
    mascotScale.value = withDelay(1600, withSequence(
      withSpring(1.2, { damping: 6 }),
      withSpring(1, { damping: 8 })
    ));
    
    // Floating animation for mascot
    floatY.value = withDelay(2000, withRepeat(
      withSequence(
        withTiming(-8, { duration: 2000 }),
        withTiming(8, { duration: 2000 })
      ),
      -1,
      true
    ));
    
    // Sparkle rotation
    sparkleRotation.value = withDelay(1800, withRepeat(
      withTiming(360, { duration: 3000 }),
      -1,
      false
    ));
    
    // Navigate after animations complete
    const timer = setTimeout(() => {
      runOnJS(navigateToAuth)();
    }, 4000);
    
    return () => clearTimeout(timer);
  }, [
    logoScale, logoOpacity, titleOpacity, titleTranslateY, 
    subtitleOpacity, subtitleTranslateY, mascotScale, mascotOpacity,
    floatY, sparkleRotation, backgroundProgress, navigateToAuth
  ]);
  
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
  
  const mascotAnimatedStyle = useAnimatedStyle(() => ({
    opacity: mascotOpacity.value,
    transform: [
      { scale: mascotScale.value },
      { translateY: floatY.value }
    ],
  }));
  
  const sparkleAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sparkleRotation.value}deg` }],
  }));
  
  const backgroundAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(backgroundProgress.value, [0, 1], [0.3, 1]);
    return { opacity };
  });
  
  const gradientColors = theme.isDark
    ? [theme.colors.dark.background, theme.colors.primary[900], theme.colors.secondary[900]]
    : [theme.colors.light.background, theme.colors.primary[100], theme.colors.secondary[100]];

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      
      {/* Animated Background */}
      <AnimatedView style={[StyleSheet.absoluteFill, backgroundAnimatedStyle]}>
        <LinearGradient
          colors={gradientColors}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </AnimatedView>
      
      {/* Floating particles */}
      <View style={styles.particlesContainer}>
        {[...Array(6)].map((_, index) => (
          <AnimatedView
            key={index}
            style={[
              styles.particle,
              sparkleAnimatedStyle,
              {
                left: `${(index * 15 + 10) % 90}%`,
                top: `${(index * 20 + 10) % 80}%`,
                backgroundColor: theme.colors.primary[300 + (index % 3) * 100],
              }
            ]}
          />
        ))}
      </View>
      
      <View style={styles.content}>
        {/* App Logo/Icon */}
        <AnimatedView style={[styles.logoContainer, logoAnimatedStyle]}>
          <View style={[
            styles.logoCircle,
            { backgroundColor: theme.colors.primary[500] }
          ]}>
            <Text style={styles.logoText}>L</Text>
          </View>
        </AnimatedView>
        
        {/* App Title */}
        <AnimatedText
          style={[
            styles.title,
            titleAnimatedStyle,
            {
              color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
              fontFamily: theme.typography.fontFamily.bold,
              fontSize: theme.typography.fontSize['5xl'],
              lineHeight: theme.typography.lineHeight['5xl'],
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
              color: theme.colors.primary[500],
              fontFamily: theme.typography.fontFamily.semibold,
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
              color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
              fontFamily: theme.typography.fontFamily.regular,
              fontSize: theme.typography.fontSize.base,
              lineHeight: theme.typography.lineHeight.base,
            }
          ]}
        >
          Mental health support for college students
        </AnimatedText>
      </View>
      
      {/* Mascot */}
      <AnimatedView style={[styles.mascotContainer, mascotAnimatedStyle]}>
        <View style={[
          styles.mascot,
          { backgroundColor: theme.colors.secondary[400] }
        ]}>
          <Text style={styles.mascotEmoji}>🧠</Text>
        </View>
        
        {/* Speech bubble */}
        <View style={[
          styles.speechBubble,
          {
            backgroundColor: theme.isDark ? theme.colors.dark.surface : theme.colors.light.surface,
            borderColor: theme.colors.primary[300],
          }
        ]}>
          <Text style={[
            styles.speechText,
            {
              color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
              fontFamily: theme.typography.fontFamily.regular,
            }
          ]}>
            Hi! I'm Luna 🌟
          </Text>
        </View>
      </AnimatedView>
      
      {/* Loading indicator */}
      <View style={styles.loadingContainer}>
        <View style={styles.loadingDots}>
          {[0, 1, 2].map((index) => (
            <AnimatedView
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor: theme.colors.primary[400],
                  animationDelay: `${index * 200}ms`,
                }
              ]}
            />
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  particlesContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  particle: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    opacity: 0.6,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  logoContainer: {
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  logoCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  logoText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  title: {
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: -2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  tagline: {
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 40,
  },
  mascotContainer: {
    position: 'absolute',
    bottom: 120,
    right: 30,
    alignItems: 'center',
    zIndex: 3,
  },
  mascot: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  mascotEmoji: {
    fontSize: 28,
  },
  speechBubble: {
    position: 'absolute',
    bottom: 70,
    right: -20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    maxWidth: 120,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  speechText: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
  loadingContainer: {
    position: 'absolute',
    bottom: 60,
    alignItems: 'center',
  },
  loadingDots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    opacity: 0.7,
  },
});

export default ProperSplashScreen;