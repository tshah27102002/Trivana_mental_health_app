import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';

interface LoadingScreenProps {
  title?: string;
  subtitle?: string;
  onComplete?: () => void;
  duration?: number;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const LoadingScreen: React.FC<LoadingScreenProps> = ({
  title = "Setting up your profile...",
  subtitle = "Almost there! Luna is preparing your personalized wellness journey.",
  onComplete,
  duration = 3000,
}) => {
  const { theme } = useTheme();

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Start entrance animations
    Animated.parallel([
      // Fade in the entire screen
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      // Scale up the content
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      // Mascot entrance
      Animated.sequence([
        Animated.delay(200),
        Animated.parallel([
          Animated.timing(mascotOpacity, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.spring(mascotScale, {
            toValue: 1,
            tension: 40,
            friction: 6,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();

    // Continuous animations
    const rotationAnimation = Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const floatingAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -10,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 10,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const sparkleAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleAnim, {
          toValue: 1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(sparkleAnim, {
          toValue: 0,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const progressAnimation = Animated.timing(progressAnim, {
      toValue: 1,
      duration: duration - 500,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    });

    // Start all animations
    setTimeout(() => {
      rotationAnimation.start();
      floatingAnimation.start();
      sparkleAnimation.start();
      progressAnimation.start();
    }, 800);

    // Complete loading after duration
    const timer = setTimeout(() => {
      if (onComplete) {
        onComplete();
      }
    }, duration);

    return () => {
      clearTimeout(timer);
      rotationAnimation.stop();
      floatingAnimation.stop();
      sparkleAnimation.stop();
      progressAnimation.stop();
    };
  }, [duration, onComplete]);

  const rotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.container}>
      {/* Background Gradient */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6', '#EC4899']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Animated background shapes */}
      <View style={styles.backgroundShapes}>
        <Animated.View 
          style={[
            styles.shape1,
            {
              opacity: sparkleAnim,
              transform: [{ scale: sparkleAnim }]
            }
          ]} 
        />
        <Animated.View 
          style={[
            styles.shape2,
            {
              opacity: sparkleAnim,
              transform: [{ scale: sparkleAnim }]
            }
          ]} 
        />
        <Animated.View 
          style={[
            styles.shape3,
            {
              opacity: sparkleAnim,
              transform: [{ scale: sparkleAnim }]
            }
          ]} 
        />
      </View>

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Mascot Section */}
        <View style={styles.mascotSection}>
          <Animated.View
            style={[
              styles.mascotContainer,
              {
                opacity: mascotOpacity,
                transform: [
                  { scale: mascotScale },
                  { translateY: floatAnim }
                ],
              },
            ]}
          >
            <View style={styles.mascotGlow}>
              <Image
                source={require('../../assets/images/mascot.png')}
                style={styles.mascotImage}
                resizeMode="contain"
              />
            </View>

            {/* Loading spinner around mascot */}
            <Animated.View
              style={[
                styles.loadingRing,
                {
                  transform: [{ rotate: rotation }],
                },
              ]}
            >
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.8)', 'rgba(255, 255, 255, 0.2)']}
                style={styles.ringGradient}
              />
            </Animated.View>
          </Animated.View>

          {/* Speech bubble */}
          <View style={styles.speechBubble}>
            <Text style={styles.speechText}>
              🎉 Welcome to your wellness journey!
            </Text>
          </View>
        </View>

        {/* Text Content */}
        <View style={styles.textSection}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        {/* Progress bar */}
        <View style={styles.progressSection}>
          <View style={styles.progressContainer}>
            <View style={styles.progressBarBackground}>
              <Animated.View
                style={[
                  styles.progressBarFill,
                  { width: progressWidth },
                ]}
              />
            </View>
          </View>
          <View style={styles.loadingDots}>
            <Animated.View style={[styles.dot, { opacity: sparkleAnim }]} />
            <Animated.View 
              style={[
                styles.dot, 
                { 
                  opacity: sparkleAnim,
                  transform: [{ scale: sparkleAnim }]
                }
              ]} 
            />
            <Animated.View style={[styles.dot, { opacity: sparkleAnim }]} />
          </View>
        </View>

        {/* Success checkmarks */}
        <View style={styles.successSection}>
          <View style={styles.successItem}>
            <Icon name="checkmark-circle" size={20} color="#10B981" />
            <Text style={styles.successText}>Profile created</Text>
          </View>
          <View style={styles.successItem}>
            <Icon name="checkmark-circle" size={20} color="#10B981" />
            <Text style={styles.successText}>Preferences saved</Text>
          </View>
          <View style={styles.successItem}>
            <Icon name="checkmark-circle" size={20} color="#10B981" />
            <Text style={styles.successText}>Assessment completed</Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backgroundShapes: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  shape1: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.15,
    right: -70,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  shape2: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.25,
    left: -60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  shape3: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.6,
    right: SCREEN_WIDTH * 0.2,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    zIndex: 2,
  },
  mascotSection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mascotGlow: {
    padding: 20,
    borderRadius: 70,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 25,
    elevation: 15,
  },
  mascotImage: {
    width: 100,
    height: 100,
  },
  loadingRing: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 3,
    borderColor: 'transparent',
    borderTopColor: 'rgba(255, 255, 255, 0.8)',
    borderRightColor: 'rgba(255, 255, 255, 0.6)',
  },
  ringGradient: {
    flex: 1,
    borderRadius: 80,
  },
  speechBubble: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 25,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  speechText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6366F1',
    textAlign: 'center',
    fontFamily: 'System',
  },
  textSection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: -0.5,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: SCREEN_WIDTH * 0.8,
    fontFamily: 'System',
  },
  progressSection: {
    alignItems: 'center',
    marginBottom: 40,
    width: '100%',
  },
  progressContainer: {
    width: '80%',
    marginBottom: 20,
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 3,
  },
  loadingDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
  },
  successSection: {
    alignItems: 'flex-start',
    gap: 12,
  },
  successItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  successText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: 'System',
  },
});

export default LoadingScreen;