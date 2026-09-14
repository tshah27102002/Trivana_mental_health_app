import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, StatusBar, Animated, Dimensions, Easing } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import { useTheme } from '../contexts';
import { RootStackParamList } from '../types/navigation';

type SplashScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Splash'>;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const AnimatedSplashScreen: React.FC = () => {
  const navigation = useNavigation<SplashScreenNavigationProp>();
  const { theme } = useTheme();
  
  // Animation refs using standard Animated API
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(30)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const subtitleTranslateY = useRef(new Animated.Value(20)).current;
  const mascotScale = useRef(new Animated.Value(0)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatY = useRef(new Animated.Value(0)).current;
  const sparkleRotation = useRef(new Animated.Value(0)).current;
  const backgroundOpacity = useRef(new Animated.Value(0.3)).current;
  const dotOpacity1 = useRef(new Animated.Value(0.3)).current;
  const dotOpacity2 = useRef(new Animated.Value(0.3)).current;
  const dotOpacity3 = useRef(new Animated.Value(0.3)).current;
  
  useEffect(() => {
    // Start animations sequence
    const animations = Animated.sequence([
      // Background fade in
      Animated.timing(backgroundOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      
      // Logo entrance
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]),
      
      // Title entrance
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(titleTranslateY, {
          toValue: 0,
          tension: 80,
          friction: 8,
          useNativeDriver: true,
        }),
      ]),
      
      // Subtitle entrance
      Animated.parallel([
        Animated.timing(subtitleOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(subtitleTranslateY, {
          toValue: 0,
          tension: 80,
          friction: 8,
          useNativeDriver: true,
        }),
      ]),
      
      // Mascot entrance
      Animated.parallel([
        Animated.timing(mascotOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.spring(mascotScale, {
          toValue: 1,
          tension: 120,
          friction: 8,
          useNativeDriver: true,
        }),
      ]),
    ]);
    
    // Start main animation sequence
    animations.start();
    
    // Start continuous animations
    // Floating animation for mascot
    const floatingAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -8,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatY, {
          toValue: 8,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    
    // Sparkle rotation
    const sparkleAnimation = Animated.loop(
      Animated.timing(sparkleRotation, {
        toValue: 1,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    
    // Loading dots animation
    const dotAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(dotOpacity1, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(dotOpacity2, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(dotOpacity3, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(dotOpacity1, {
          toValue: 0.3,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(dotOpacity2, {
          toValue: 0.3,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(dotOpacity3, {
          toValue: 0.3,
          duration: 300,
          useNativeDriver: true,
        }),
      ])
    );
    
    // Start continuous animations after delays
    setTimeout(() => floatingAnimation.start(), 2000);
    setTimeout(() => sparkleAnimation.start(), 1800);
    setTimeout(() => dotAnimation.start(), 2500);
    
    // Navigate after animations complete
    const timer = setTimeout(() => {
      navigation.replace('Auth');
    }, 4500);
    
    return () => {
      clearTimeout(timer);
      floatingAnimation.stop();
      sparkleAnimation.stop();
      dotAnimation.stop();
    };
  }, []);
  
  const gradientColors = theme.isDark
    ? [theme.colors.dark.background, theme.colors.primary[900], theme.colors.secondary[900]]
    : [theme.colors.light.background, theme.colors.primary[100], theme.colors.secondary[100]];

  const sparkleRotationInterpolated = sparkleRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      
      {/* Animated Background */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: backgroundOpacity }]}>
        <LinearGradient
          colors={gradientColors}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>
      
      {/* Floating particles */}
      <View style={styles.particlesContainer}>
        {[...Array(6)].map((_, index) => (
          <Animated.View
            key={index}
            style={[
              styles.particle,
              {
                transform: [{ rotate: sparkleRotationInterpolated }],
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
        <Animated.View 
          style={[
            styles.logoContainer, 
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }]
            }
          ]}
        >
          <View style={[
            styles.logoCircle,
            { backgroundColor: theme.colors.primary[500] }
          ]}>
            <Text style={styles.logoText}>L</Text>
          </View>
        </Animated.View>
        
        {/* App Title */}
        <Animated.Text
          style={[
            styles.title,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslateY }],
              color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
              fontFamily: theme.typography.fontFamily.bold,
              fontSize: theme.typography.fontSize['5xl'],
              lineHeight: theme.typography.lineHeight['5xl'],
            }
          ]}
        >
          Trivana
        </Animated.Text>
        
        {/* Subtitle */}
        <Animated.Text
          style={[
            styles.subtitle,
            {
              opacity: subtitleOpacity,
              transform: [{ translateY: subtitleTranslateY }],
              color: theme.colors.primary[500],
              fontFamily: theme.typography.fontFamily.semibold,
              fontSize: theme.typography.fontSize.lg,
              lineHeight: theme.typography.lineHeight.lg,
            }
          ]}
        >
          Your wellness companion
        </Animated.Text>
        
        {/* Tagline */}
        <Animated.Text
          style={[
            styles.tagline,
            {
              opacity: subtitleOpacity,
              transform: [{ translateY: subtitleTranslateY }],
              color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
              fontFamily: theme.typography.fontFamily.regular,
              fontSize: theme.typography.fontSize.base,
              lineHeight: theme.typography.lineHeight.base,
            }
          ]}
        >
          Mental health support for college students
        </Animated.Text>
      </View>
      
      {/* Mascot */}
      <Animated.View 
        style={[
          styles.mascotContainer, 
          {
            opacity: mascotOpacity,
            transform: [
              { scale: mascotScale },
              { translateY: floatY }
            ]
          }
        ]}
      >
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
      </Animated.View>
      
      {/* Loading indicator */}
      <View style={styles.loadingContainer}>
        <View style={styles.loadingDots}>
          <Animated.View
            style={[
              styles.dot,
              {
                backgroundColor: theme.colors.primary[400],
                opacity: dotOpacity1,
              }
            ]}
          />
          <Animated.View
            style={[
              styles.dot,
              {
                backgroundColor: theme.colors.primary[400],
                opacity: dotOpacity2,
              }
            ]}
          />
          <Animated.View
            style={[
              styles.dot,
              {
                backgroundColor: theme.colors.primary[400],
                opacity: dotOpacity3,
              }
            ]}
          />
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
  },
});

export default AnimatedSplashScreen;