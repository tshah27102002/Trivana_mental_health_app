/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  Image,
  TouchableOpacity,
  Alert
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  runOnJS,
  withSequence,
  withRepeat,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../contexts';
import { SafeScreen } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import useResponsiveDimensions from '../../hooks/useResponsiveDimensions';
import { getResponsiveValue, getFlexibleSpacing } from '../../utils/responsive';

type WelcomeScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Welcome'>;

const ModernWelcomeScreen: React.FC = () => {
  const navigation = useNavigation<WelcomeScreenNavigationProp>();
  const { theme } = useTheme();
  const { width, height, isTablet } = useResponsiveDimensions();
  const [imageError, setImageError] = useState(false);

  // Animation values using Reanimated
  const fadeAnim = useSharedValue(0);
  const slideAnim = useSharedValue(50);
  const mascotScale = useSharedValue(0.8);
  const mascotOpacity = useSharedValue(0);
  const floatAnim = useSharedValue(0);
  const buttonScale = useSharedValue(0.9);
  const buttonOpacity = useSharedValue(0);
  const glowOpacity = useSharedValue(0.3);
  
  useEffect(() => {
    // Sequential entrance animations using Reanimated
    fadeAnim.value = withDelay(300, withTiming(1, { duration: 1000 }));
    slideAnim.value = withDelay(300, withSpring(0, { damping: 15, stiffness: 150 }));

    // Mascot entrance
    mascotOpacity.value = withDelay(600, withTiming(1, { duration: 800 }));
    mascotScale.value = withDelay(600, withSpring(1, { damping: 12, stiffness: 100 }));

    // Button entrance
    buttonOpacity.value = withDelay(1000, withTiming(1, { duration: 600 }));
    buttonScale.value = withDelay(1000, withSpring(1, { damping: 10, stiffness: 120 }));

    // Start floating animation for mascot after entrance
    const startFloating = () => {
      floatAnim.value = withRepeat(
        withSequence(
          withTiming(-8, { duration: 2500, easing: Easing.inOut(Easing.ease) }),
          withTiming(8, { duration: 2500, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,  // Repeat infinitely
        true // Reverse for smooth transition
      );
    };

    // Start glow animation
    const startGlow = () => {
      glowOpacity.value = withRepeat(
        withSequence(
          withTiming(0.8, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.3, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,  // Repeat infinitely
        true // Reverse for smooth transition
      );
    };

    // Delay continuous animations
    setTimeout(() => {
      startFloating();
      startGlow();
    }, 1200);

    // Cleanup is handled automatically by Reanimated
  }, []);

  const handleGetStarted = () => {
    navigation.navigate('Signup');
  };

  const handleSignIn = () => {
    navigation.navigate('Login');
  };

  const handleImageError = () => {
    setImageError(true);
  };

  // Animated styles
  const contentAnimatedStyle = useAnimatedStyle(() => ({
    opacity: fadeAnim.value,
    transform: [{ translateY: slideAnim.value }],
  }));

  const mascotAnimatedStyle = useAnimatedStyle(() => ({
    opacity: mascotOpacity.value,
    transform: [
      { scale: mascotScale.value },
      { translateY: floatAnim.value },
    ],
  }));

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
    transform: [{ scale: buttonScale.value }],
  }));

  const glowAnimatedStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  // Dynamic styles based on screen size
  const dynamicStyles = {
    mascotSize: getResponsiveValue(180, 220, isTablet),
    titleFontSize: getResponsiveValue(56, 72, isTablet),
    subtitleFontSize: getResponsiveValue(19, 24, isTablet),
    horizontalPadding: getResponsiveValue(24, 40, isTablet),
    verticalSpacing: getFlexibleSpacing(20, height),
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="transparent"
        translucent
      />

      {/* Background Gradient */}
      <LinearGradient
        colors={[
          '#6366F1', // Modern indigo
          '#8B5CF6', // Vibrant purple
          '#EC4899', // Bright pink
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Responsive background shapes */}
      <View style={styles.backgroundShapes}>
        <Animated.View
          style={[
            getShapeStyle(1, width, height),
            glowAnimatedStyle
          ]}
        />
        <Animated.View
          style={[
            getShapeStyle(2, width, height),
            glowAnimatedStyle
          ]}
        />
        <Animated.View
          style={[
            getShapeStyle(3, width, height),
            glowAnimatedStyle
          ]}
        />
        <Animated.View
          style={[
            getShapeStyle(4, width, height),
            glowAnimatedStyle
          ]}
        />
        <Animated.View
          style={[
            getShapeStyle(5, width, height),
            glowAnimatedStyle
          ]}
        />
      </View>

      <SafeScreen
        statusBarStyle="light-content"
        backgroundColor="transparent"
        style={styles.safeArea}
      >
        <View style={[styles.content, { paddingHorizontal: dynamicStyles.horizontalPadding }]}>

          {/* Mascot Section */}
          <View style={styles.mascotSection}>
            <Animated.View
              style={[
                styles.mascotContainer,
                mascotAnimatedStyle
              ]}
            >
              <View style={styles.mascotGlow}>
                {!imageError ? (
                  <Image
                    source={require('../../assets/images/mascot.png')}
                    style={[styles.mascotImage, { width: dynamicStyles.mascotSize, height: dynamicStyles.mascotSize }]}
                    resizeMode="contain"
                    onError={handleImageError}
                  />
                ) : (
                  <View style={[styles.mascotFallback, { width: dynamicStyles.mascotSize, height: dynamicStyles.mascotSize }]}>
                    <Text style={styles.mascotEmoji}>🌟</Text>
                  </View>
                )}
              </View>
            </Animated.View>
          </View>
          
          {/* Content Section */}
          <Animated.View
            style={[
              styles.textContent,
              contentAnimatedStyle
            ]}
          >
            {/* Main Title */}
            <Text style={[styles.welcomeText, { fontSize: getResponsiveValue(26, 32, isTablet) }]}>Welcome to</Text>
            <Text style={[styles.brandName, { fontSize: dynamicStyles.titleFontSize }]}>Trivana</Text>
            <Text style={[styles.taglineText, { fontSize: dynamicStyles.subtitleFontSize }]}>Your mental wellness companion</Text>
            
            {/* Subtitle */}
            {/* <Text style={styles.subtitle}>
              Designed specifically for college students to navigate stress, anxiety, and mental health challenges with AI-powered support
            </Text> */}
            
            {/* Key Benefits */}
            <View style={styles.benefitsContainer}>
              <View style={styles.benefitItem}>
                <View style={styles.benefitDot} />
                <Text style={styles.benefitText}>Personalized mental health insights</Text>
              </View>
              <View style={styles.benefitItem}>
                <View style={styles.benefitDot} />
                <Text style={styles.benefitText}>24/7 AI-powered support</Text>
              </View>
              <View style={styles.benefitItem}>
                <View style={styles.benefitDot} />
                <Text style={styles.benefitText}>Evidence-based coping strategies</Text>
              </View>
            </View>
          </Animated.View>
          
          {/* Buttons Section */}
          <Animated.View
            style={[
              styles.buttonsContainer,
              buttonAnimatedStyle
            ]}
          >
            {/* Primary CTA Button */}
            <View style={styles.primaryButtonContainer}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.9)', 'rgba(255, 255, 255, 0.8)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.primaryButtonGradient}
              >
                <TouchableOpacity
                  onPress={handleGetStarted}
                  style={styles.primaryButton}
                  activeOpacity={0.8}
                >
                  <Text style={styles.primaryButtonText}>Get Started</Text>
                </TouchableOpacity>
              </LinearGradient>
            </View>
            
            {/* Secondary Button */}
            <TouchableOpacity
              onPress={handleSignIn}
              style={styles.secondaryButton}
              activeOpacity={0.7}
            >
              <Text style={styles.secondaryButtonText}>
                Already have an account? Sign in
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </SafeScreen>
    </View>
  );
};

// Helper function for responsive shape positioning
const getShapeStyle = (shapeNumber: number, width: number, height: number) => {
  const baseStyles = {
    position: 'absolute' as const,
    backgroundColor: `rgba(255, 255, 255, ${0.12 - shapeNumber * 0.02})`,
  };

  switch (shapeNumber) {
    case 1:
      return {
        ...baseStyles,
        top: height * 0.1,
        right: -50,
        width: Math.min(200, width * 0.4),
        height: Math.min(200, width * 0.4),
        borderRadius: Math.min(100, width * 0.2),
      };
    case 2:
      return {
        ...baseStyles,
        bottom: height * 0.2,
        left: -60,
        width: Math.min(150, width * 0.3),
        height: Math.min(150, width * 0.3),
        borderRadius: Math.min(75, width * 0.15),
      };
    case 3:
      return {
        ...baseStyles,
        top: height * 0.35,
        right: width * 0.1,
        width: Math.min(100, width * 0.2),
        height: Math.min(100, width * 0.2),
        borderRadius: Math.min(50, width * 0.1),
      };
    case 4:
      return {
        ...baseStyles,
        top: height * 0.55,
        right: width * 0.2,
        width: Math.min(60, width * 0.12),
        height: Math.min(60, width * 0.12),
        borderRadius: Math.min(30, width * 0.06),
      };
    case 5:
      return {
        ...baseStyles,
        bottom: height * 0.35,
        left: width * 0.1,
        width: Math.min(80, width * 0.16),
        height: Math.min(80, width * 0.16),
        borderRadius: Math.min(40, width * 0.08),
      };
    default:
      return baseStyles;
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundShapes: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  safeArea: {
    flex: 1,
    zIndex: 2,
  },
  content: {
    flex: 1,
    paddingTop: 20,
    paddingBottom: 40,
    justifyContent: 'space-between',
  },
  mascotSection: {
    flex: 0.4,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotGlow: {
    padding: 20,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  mascotImage: {
    // Dynamic sizing handled inline
  },
  mascotFallback: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 90,
  },
  mascotEmoji: {
    fontSize: 60,
    textAlign: 'center',
  },
  textContent: {
    flex: 0.45,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  welcomeText: {
    fontWeight: '300',
    color: 'rgba(255, 255, 255, 0.95)',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 1.5,
    fontFamily: 'System',
  },
  brandName: {
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: -2,
    textShadowColor: 'rgba(255, 255, 255, 0.4)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 16,
    fontFamily: 'System',
  },
  taglineText: {
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    marginBottom: 32,
    fontStyle: 'italic',
    letterSpacing: 0.8,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  benefitsContainer: {
    alignItems: 'flex-start',
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  benefitDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    marginRight: 12,
  },
  benefitText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.95)',
    lineHeight: 22,
    letterSpacing: 0.3,
    fontFamily: 'System',
  },
  buttonsContainer: {
    justifyContent: 'flex-end',
    paddingBottom: 20,
    paddingHorizontal: 20,
    minHeight: 120,
  },
  primaryButtonContainer: {
    marginBottom: 20,
  },
  primaryButtonGradient: {
    borderRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  primaryButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  primaryButtonText: {
    fontSize: 19,
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  secondaryButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    textDecorationLine: 'underline',
    letterSpacing: 0.3,
    fontFamily: 'System',
  },
});

export default ModernWelcomeScreen;