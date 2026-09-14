import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, StatusBar, SafeAreaView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../contexts';
import { Button, SafeScreen } from '../../components/common';
import { MascotGuide } from '../../components/mascot';
import { AuthStackParamList } from '../../types/navigation';

type WelcomeScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Welcome'>;

const AnimatedView = Animated.createAnimatedComponent(View);

const WelcomeScreen: React.FC = () => {
  const navigation = useNavigation<WelcomeScreenNavigationProp>();
  const { theme } = useTheme();
  const [showMascot, setShowMascot] = useState(false);
  
  // Animation values
  const contentOpacity = useSharedValue(0);
  const contentTranslateY = useSharedValue(30);
  const buttonOpacity = useSharedValue(0);
  const buttonTranslateY = useSharedValue(20);
  
  useEffect(() => {
    // Start animations
    contentOpacity.value = withDelay(300, withTiming(1, { duration: 800 }));
    contentTranslateY.value = withDelay(300, withSpring(0));
    
    buttonOpacity.value = withDelay(800, withTiming(1, { duration: 600 }));
    buttonTranslateY.value = withDelay(800, withSpring(0));
    
    // Show mascot after content is visible
    const mascotTimer = setTimeout(() => {
      setShowMascot(true);
    }, 1200);
    
    return () => clearTimeout(mascotTimer);
  }, [contentOpacity, contentTranslateY, buttonOpacity, buttonTranslateY]);
  
  const contentAnimatedStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: contentTranslateY.value }],
  }));
  
  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    opacity: buttonOpacity.value,
    transform: [{ translateY: buttonTranslateY.value }],
  }));
  
  const gradientColors = theme.isDark
    ? [theme.colors.dark.background, theme.colors.primary[900], theme.colors.secondary[900]]
    : [theme.colors.light.background, theme.colors.primary[50], theme.colors.secondary[50]];

  const handleGetStarted = () => {
    navigation.navigate('Signup');
  };
  
  const handleSignIn = () => {
    navigation.navigate('Login');
  };
  
  const handleMascotMessageComplete = () => {
    // Mascot message completed
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={gradientColors}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      
      <SafeScreen
        excludeTop={false}
        excludeBottom={false}
        statusBarStyle="light-content"
        backgroundColor="transparent"
        style={styles.safeArea}
      >
        <View style={styles.content}>
          {/* Header */}
          <AnimatedView style={[styles.header, contentAnimatedStyle]}>
            <Text
              style={[
                styles.welcomeText,
                {
                  color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
                  fontFamily: theme.typography.fontFamily.regular,
                  fontSize: theme.typography.fontSize.lg,
                  lineHeight: theme.typography.lineHeight.lg,
                }
              ]}
            >
              Welcome to
            </Text>
            
            <Text
              style={[
                styles.appName,
                {
                  color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
                  fontFamily: theme.typography.fontFamily.bold,
                  fontSize: theme.typography.fontSize['5xl'],
                  lineHeight: theme.typography.lineHeight['5xl'],
                }
              ]}
            >
              Trivana
            </Text>
            
            <Text
              style={[
                styles.tagline,
                {
                  color: theme.colors.primary[500],
                  fontFamily: theme.typography.fontFamily.semibold,
                  fontSize: theme.typography.fontSize.lg,
                  lineHeight: theme.typography.lineHeight.lg,
                }
              ]}
            >
              Your wellness companion
            </Text>
          </AnimatedView>
          
          {/* Features */}
          <AnimatedView style={[styles.features, contentAnimatedStyle]}>
            <View style={styles.feature}>
              <View
                style={[
                  styles.featureIcon,
                  { backgroundColor: theme.colors.primary[100] }
                ]}
              >
                <Text style={styles.featureEmoji}>🧠</Text>
              </View>
              <Text
                style={[
                  styles.featureTitle,
                  {
                    color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
                    fontFamily: theme.typography.fontFamily.semibold,
                    fontSize: theme.typography.fontSize.base,
                  }
                ]}
              >
                Mental Health Support
              </Text>
              <Text
                style={[
                  styles.featureDescription,
                  {
                    color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
                    fontFamily: theme.typography.fontFamily.regular,
                    fontSize: theme.typography.fontSize.sm,
                  }
                ]}
              >
                Personalized support designed specifically for college students
              </Text>
            </View>
            
            <View style={styles.feature}>
              <View
                style={[
                  styles.featureIcon,
                  { backgroundColor: theme.colors.secondary[100] }
                ]}
              >
                <Text style={styles.featureEmoji}>📊</Text>
              </View>
              <Text
                style={[
                  styles.featureTitle,
                  {
                    color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
                    fontFamily: theme.typography.fontFamily.semibold,
                    fontSize: theme.typography.fontSize.base,
                  }
                ]}
              >
                Progress Tracking
              </Text>
              <Text
                style={[
                  styles.featureDescription,
                  {
                    color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
                    fontFamily: theme.typography.fontFamily.regular,
                    fontSize: theme.typography.fontSize.sm,
                  }
                ]}
              >
                Monitor your wellness journey with detailed insights
              </Text>
            </View>
            
            <View style={styles.feature}>
              <View
                style={[
                  styles.featureIcon,
                  { backgroundColor: theme.colors.accent[100] }
                ]}
              >
                <Text style={styles.featureEmoji}>🛡️</Text>
              </View>
              <Text
                style={[
                  styles.featureTitle,
                  {
                    color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
                    fontFamily: theme.typography.fontFamily.semibold,
                    fontSize: theme.typography.fontSize.base,
                  }
                ]}
              >
                Privacy First
              </Text>
              <Text
                style={[
                  styles.featureDescription,
                  {
                    color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
                    fontFamily: theme.typography.fontFamily.regular,
                    fontSize: theme.typography.fontSize.sm,
                  }
                ]}
              >
                Your data is secure and completely confidential
              </Text>
            </View>
          </AnimatedView>
          
          {/* Buttons */}
          <AnimatedView style={[styles.buttons, buttonAnimatedStyle]}>
            <Button
              title="Get Started"
              onPress={handleGetStarted}
              size="large"
              style={styles.primaryButton}
            />
            
            <Button
              title="I already have an account"
              onPress={handleSignIn}
              variant="ghost"
              size="medium"
              style={styles.secondaryButton}
            />
          </AnimatedView>
        </View>
        
        {/* Mascot Guide */}
        {showMascot && (
          <MascotGuide
            message="Hi! I'm Luna, your wellness companion. I'm here to help make your mental health journey comfortable and supportive! 🌟"
            mood="happy"
            position="bottom-right"
            showMessage={true}
            onMessageComplete={handleMascotMessageComplete}
            autoHide={true}
            autoHideDelay={5000}
            mascotSize={70}
          />
        )}
      </SafeScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingBottom: 100, // Space for mascot
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  welcomeText: {
    marginBottom: 8,
  },
  appName: {
    marginBottom: 12,
    letterSpacing: -2,
  },
  tagline: {
    letterSpacing: 0.5,
  },
  features: {
    flex: 1,
    justifyContent: 'center',
    gap: 32,
  },
  feature: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  featureIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  featureEmoji: {
    fontSize: 24,
  },
  featureTitle: {
    marginBottom: 8,
    textAlign: 'center',
  },
  featureDescription: {
    textAlign: 'center',
    lineHeight: 20,
  },
  buttons: {
    gap: 12,
  },
  primaryButton: {
    marginBottom: 8,
  },
  secondaryButton: {
    marginTop: 4,
  },
});

export default WelcomeScreen;