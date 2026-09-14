/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  withSequence,
  withRepeat,
  Easing,
} from 'react-native-reanimated';
import { useTheme, useAuth } from '../../contexts';
import { Input, SafeScreen } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import { getErrorMessage } from '../../utils/validation';
import useResponsiveDimensions from '../../hooks/useResponsiveDimensions';
import { getResponsiveValue, getFlexibleSpacing } from '../../utils/responsive';

type LoginScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

const LoginScreen: React.FC = () => {
  const navigation = useNavigation<LoginScreenNavigationProp>();
  const { theme } = useTheme();
  const { login: authLogin } = useAuth();
  const { width, height, isTablet } = useResponsiveDimensions();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [imageError, setImageError] = useState(false);

  // Animation values using Reanimated
  const fadeAnim = useSharedValue(0);
  const slideAnim = useSharedValue(30);
  const mascotScale = useSharedValue(0.8);
  const mascotOpacity = useSharedValue(0);
  const floatAnim = useSharedValue(0);

  useEffect(() => {
    // Sequential entrance animations using Reanimated
    fadeAnim.value = withDelay(200, withTiming(1, { duration: 800 }));
    slideAnim.value = withDelay(200, withSpring(0, { damping: 15, stiffness: 150 }));

    // Mascot entrance
    mascotOpacity.value = withDelay(500, withTiming(1, { duration: 600 }));
    mascotScale.value = withDelay(500, withSpring(1, { damping: 12, stiffness: 100 }));

    // Start floating animation for mascot after entrance
    setTimeout(() => {
      floatAnim.value = withRepeat(
        withSequence(
          withTiming(-6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,  // Repeat infinitely
        true // Reverse for smooth transition
      );
    }, 1000);

    // Cleanup is handled automatically by Reanimated
  }, []);

  const validateForm = (): boolean => {
    let isValid = true;

    // Reset errors
    setEmailError('');
    setPasswordError('');
    setGeneralError('');

    // Validate email
    const emailValidationError = getErrorMessage('email', email);
    if (emailValidationError) {
      setEmailError(emailValidationError);
      isValid = false;
    }

    // Validate password
    if (!password.trim()) {
      setPasswordError('Password is required');
      isValid = false;
    }

    return isValid;
  };

  const handleLogin = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setGeneralError('');

    try {
      console.log('[DEBUG] Attempting login with email:', email.toLowerCase().trim());
      await authLogin(email.toLowerCase().trim(), password);
      console.log('[DEBUG] Login successful, AuthContext should now handle navigation');
    } catch (err: any) {
      console.log('[DEBUG] Login failed caught in LoginScreen:', err?.message, err?.response?.data);
      // Check if error is due to unverified email
      if (err.response?.data?.requiresEmailVerification) {
        console.log('[DEBUG] Requires email verification, navigating...');
        const userEmail = err.response?.data?.email || email.toLowerCase().trim();
        navigation.navigate('EmailVerification', {
          email: userEmail,
          fromSignup: false
        });
        return;
      }

      let errorMessage = err.response?.data?.message || err.message || 'Login failed. Please check your credentials and try again.';
      console.log('[DEBUG] Evaluated error message:', errorMessage);

      if (err.response?.status === 401) {
        errorMessage =
          'That email and password do not match our records. If you are sure about the email, use Forgot your password? to set a new password — your saved progress stays on your account.';
      } else if (
        err.response?.status === 404 ||
        errorMessage.toLowerCase().includes('not found') ||
        errorMessage.toLowerCase().includes('no user') ||
        errorMessage.toLowerCase().includes('does not exist')
      ) {
        errorMessage = 'No such account was found';
      }

      setGeneralError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    navigation.navigate('ForgotPassword');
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

  // Dynamic styles based on screen size
  const dynamicStyles = {
    mascotSize: getResponsiveValue(90, 110, isTablet),
    titleFontSize: getResponsiveValue(36, 44, isTablet),
    subtitleFontSize: getResponsiveValue(18, 22, isTablet),
    horizontalPadding: getResponsiveValue(24, 40, isTablet),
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
        <View style={getLoginShapeStyle(1, width, height)} />
        <View style={getLoginShapeStyle(2, width, height)} />
        <View style={getLoginShapeStyle(3, width, height)} />
      </View>

      <SafeScreen
        statusBarStyle="light-content"
        backgroundColor="transparent"
        style={styles.safeArea}
      >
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
                  <Text style={styles.mascotEmoji}>🔐</Text>
                </View>
              )}
            </View>
          </Animated.View>
        </View>

        {/* Content Section with Keyboard Handling */}
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View
              style={[
                styles.content,
                { paddingHorizontal: dynamicStyles.horizontalPadding },
                contentAnimatedStyle
              ]}
            >
              <View style={styles.titleSection}>
                <Text style={[styles.title, { fontSize: dynamicStyles.titleFontSize }]}>Welcome back</Text>
                <Text style={[styles.subtitle, { fontSize: dynamicStyles.subtitleFontSize }]}>
                  Sign in to continue your wellness journey
                </Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  {generalError ? (
                    <View style={styles.errorContainer}>
                      <Text style={styles.errorText}>{generalError}</Text>
                    </View>
                  ) : null}

                  <Input
                    label="Email"
                    placeholder="Enter your email"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text.toLowerCase().trim());
                      setEmailError('');
                      setGeneralError('');
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    leftIcon="mail-outline"
                    error={emailError}
                    required
                  />

                  <Input
                    label="Password"
                    placeholder="Enter your password"
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      setPasswordError('');
                      setGeneralError('');
                    }}
                    secureTextEntry
                    leftIcon="lock-closed-outline"
                    error={passwordError}
                    required
                  />

                  <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotPassword}>
                    <Text style={styles.forgotPasswordText}>
                      Forgot your password?
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.buttonSection}>
                <View style={styles.loginButtonContainer}>
                  <LinearGradient
                    colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.loginButtonGradient}
                  >
                    <TouchableOpacity
                      onPress={handleLogin}
                      style={[styles.loginButton, loading && styles.loginButtonDisabled]}
                      activeOpacity={0.8}
                      disabled={loading}
                    >
                      <Text style={styles.loginButtonText}>
                        {loading ? 'Signing In...' : 'Sign In'}
                      </Text>
                    </TouchableOpacity>
                  </LinearGradient>
                </View>

                <View style={styles.signupPrompt}>
                  <Text style={styles.signupPromptText}>
                    Don't have an account?{' '}
                  </Text>
                  <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
                    <Text style={styles.signupLink}>
                      Sign up
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeScreen>
    </View>
  );
};

// Helper function for responsive shape positioning (Login specific)
const getLoginShapeStyle = (shapeNumber: number, width: number, height: number) => {
  const baseStyles = {
    position: 'absolute' as const,
    backgroundColor: `rgba(255, 255, 255, ${0.1 - shapeNumber * 0.02})`,
  };

  switch (shapeNumber) {
    case 1:
      return {
        ...baseStyles,
        top: height * 0.15,
        right: -70,
        width: Math.min(150, width * 0.35),
        height: Math.min(150, width * 0.35),
        borderRadius: Math.min(75, width * 0.175),
      };
    case 2:
      return {
        ...baseStyles,
        bottom: height * 0.3,
        left: -60,
        width: Math.min(120, width * 0.28),
        height: Math.min(120, width * 0.28),
        borderRadius: Math.min(60, width * 0.14),
      };
    case 3:
      return {
        ...baseStyles,
        top: height * 0.4,
        right: width * 0.1,
        width: Math.min(80, width * 0.18),
        height: Math.min(80, width * 0.18),
        borderRadius: Math.min(40, width * 0.09),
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
  mascotSection: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingTop: 16,
    marginTop: 8,
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotGlow: {
    padding: 15,
    borderRadius: 60,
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
    borderRadius: 55,
  },
  mascotEmoji: {
    fontSize: 40,
    textAlign: 'center',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  content: {
    flex: 1,
    minHeight: 400,
    justifyContent: 'space-between',
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  title: {
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -1.2,
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
    fontFamily: 'System',
  },
  subtitle: {
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 26,
    letterSpacing: 0.4,
    fontFamily: 'System',
  },
  form: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  inputContainer: {
    gap: 12,
  },
  errorContainer: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    fontFamily: 'System',
  },
  forgotPassword: {
    alignItems: 'flex-end',
    marginTop: 6,
  },
  forgotPasswordText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    textDecorationLine: 'underline',
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  buttonSection: {
    paddingTop: 16,
    paddingBottom: 12,
    gap: 12,
  },
  loginButtonContainer: {
    marginBottom: 4,
  },
  loginButtonGradient: {
    borderRadius: 28,
    shadowColor: 'rgba(0, 0, 0, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  loginButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  signupPrompt: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 4,
  },
  signupPromptText: {
    fontSize: 17,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  signupLink: {
    fontSize: 17,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.95)',
    textDecorationLine: 'underline',
    letterSpacing: 0.4,
    fontFamily: 'System',
  },
});

export default LoginScreen;