import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Keyboard,
} from 'react-native';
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
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme, useAuth } from '../../contexts';
import { Button, VerificationCodeInput, SafeScreen } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import * as Keychain from 'react-native-keychain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useResponsiveDimensions from '../../hooks/useResponsiveDimensions';
import { getResponsiveValue, getFlexibleSpacing } from '../../utils/responsive';

type EmailVerificationScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  'EmailVerification'
>;

interface RouteParams {
  email: string;
  fromSignup?: boolean;
}


const EmailVerificationScreen: React.FC = () => {
  const navigation = useNavigation<EmailVerificationScreenNavigationProp>();
  const route = useRoute();
  const { email, fromSignup = false } = (route.params as RouteParams) || {};
  const { theme } = useTheme();
  const { setUser } = useAuth();
  const { width, height, isTablet } = useResponsiveDimensions();
  
  // Log screen initialization for debugging
  console.log('=== EMAIL VERIFICATION SCREEN LOADED ===');
  console.log('Email:', email);
  console.log('FromSignup:', fromSignup);
  console.log('Route params:', route.params);

  const [verificationCode, setVerificationCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendDisabled, setResendDisabled] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState('');
  const [clearInputs, setClearInputs] = useState(false);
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

  // Countdown timer for resend button
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    } else {
      setResendDisabled(false);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleVerify = async (code: string) => {
    console.log('=== EMAIL VERIFICATION ATTEMPT ===');
    console.log('Email:', email);
    console.log('Code:', code);
    console.log('FromSignup:', fromSignup);

    // Dismiss keyboard first
    Keyboard.dismiss();

    if (code.length !== 6) {
      console.log('❌ Invalid code length:', code.length);
      setError('Please enter a complete 6-digit verification code');
      return;
    }

    // Prevent double submission with atomic check
    if (loading) {
      console.log('⚠️ Prevented double submission (already loading)');
      return;
    }

    // Set loading immediately to prevent race condition
    setLoading(true);
    setError('');

    try {
      console.log('Sending verification request...');
      const response = await authAPI.verifyEmail(email, code);
      console.log('✅ Email verification SUCCESS:', response);
      
      // Store auth tokens if provided (for automatic authentication)
      if (response.data?.tokens?.accessToken) {
        console.log('Storing auth tokens...');
        await Keychain.setGenericPassword(
          email,
          response.data.tokens.accessToken
        );
        await AsyncStorage.setItem('user', JSON.stringify(response.data.user));
        console.log('Auth tokens stored successfully');
      }
      
      // Navigate immediately without showing alert to prevent double submission
      if (fromSignup) {
        console.log('Navigating to Birthdate screen (new signup)...');
        navigation.reset({
          index: 0,
          routes: [{ name: 'Birthdate' }],
        });
      } else {
        // User came from login (unverified email)
        // Email is now verified, tokens are stored
        // Update AuthContext with the verified user data
        console.log('Email verified for existing user - updating AuthContext');
        if (response.data?.user) {
          setUser(response.data.user);
          console.log('✅ User set in AuthContext, RootNavigator will handle routing');
        }

        // Note: No need to navigate - RootNavigator will automatically handle navigation
        // based on the updated user state (isAuthenticated = true, profileCompletionStep)
      }
    } catch (err: any) {
      console.error('❌ Email verification FAILED:', err.response?.data || err.message);
      console.error('Error details:', {
        status: err.response?.status,
        statusText: err.response?.statusText,
        data: err.response?.data,
        url: err.config?.url,
        method: err.config?.method
      });
      setError(err.response?.data?.message || 'Verification failed. Please try again.');
      setClearInputs(true);
      setLoading(false);
    }
    console.log('=== EMAIL VERIFICATION COMPLETED ===');
  };

  const handleResendCode = async () => {
    console.log('=== RESEND VERIFICATION ATTEMPT ===');
    console.log('Email:', email);
    console.log('API URL:', 'POST /api/auth/resend-verification');
    console.log('Request payload:', JSON.stringify({ email }, null, 2));
    
    setResendLoading(true);
    setError('');
    setVerificationCode('');
    setClearInputs(true);

    try {
      const response = await authAPI.resendVerification(email);
      console.log('✅ Resend verification SUCCESS:', response);
      setResendDisabled(true);
      setCountdown(30);
      Alert.alert('Code Sent', 'A new verification code has been sent to your email.');
    } catch (err: any) {
      console.error('❌ Resend verification FAILED:', err.response?.data || err.message);
      console.error('Error details:', {
        status: err.response?.status,
        statusText: err.response?.statusText,
        data: err.response?.data,
        url: err.config?.url,
        method: err.config?.method
      });
      setError(err.response?.data?.message || 'Failed to resend code. Please try again.');
    } finally {
      setResendLoading(false);
      console.log('=== RESEND VERIFICATION COMPLETED ===');
    }
  };

  const handleBackToLogin = () => {
    // Only allow going back if email hasn't been verified yet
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

  // Dynamic styles based on screen size
  const dynamicStyles = {
    mascotSize: getResponsiveValue(90, 110, isTablet),
    titleFontSize: getResponsiveValue(32, 40, isTablet),
    subtitleFontSize: getResponsiveValue(16, 19, isTablet),
    horizontalPadding: getResponsiveValue(24, 40, isTablet),
    contentMinHeight: height * 0.6,
  };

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
        <View style={styles.shape1} />
        <View style={styles.shape2} />
        <View style={styles.shape3} />
      </View>

      <SafeScreen
        backgroundColor="transparent"
        statusBarStyle="light-content"
        style={styles.safeArea}
      >
        {/* Header with Back Button */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBackToLogin} style={styles.backButton}>
            <Icon name="arrow-back" size={24} color="rgba(255, 255, 255, 0.9)" />
          </TouchableOpacity>
        </View>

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
                  <Text style={styles.mascotEmoji}>📧</Text>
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
                <Icon name="mail-outline" size={getResponsiveValue(60, 70, isTablet)} color="rgba(255, 255, 255, 0.9)" />
                <Text style={[styles.title, { fontSize: dynamicStyles.titleFontSize }]}>Check Your Email</Text>
                <Text style={[styles.subtitle, { fontSize: dynamicStyles.subtitleFontSize }]}>
                  We've sent a verification code to{'\n'}
                  <Text style={styles.emailText}>{email}</Text>
                </Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  <VerificationCodeInput
                    length={6}
                    onComplete={(code) => {
                      // Only auto-verify if not already loading
                      if (!loading) {
                        handleVerify(code);
                      }
                    }}
                    onChangeCode={(code) => {
                      setVerificationCode(code);
                      setError('');
                    }}
                    onSubmitEditing={() => {
                      if (verificationCode.length === 6 && !loading) {
                        handleVerify(verificationCode);
                      } else {
                        Keyboard.dismiss();
                      }
                    }}
                    error={error}
                    disabled={loading}
                    autoFocus={true}
                    clearInputs={clearInputs}
                    onClearInputs={() => setClearInputs(false)}
                  />

                  <TouchableOpacity
                    onPress={handleResendCode}
                    style={[styles.resendButton, resendDisabled && styles.resendButtonDisabled]}
                    disabled={resendDisabled || resendLoading}
                  >
                    <Text style={[styles.resendButtonText, resendDisabled && styles.resendButtonTextDisabled]}>
                      {resendLoading ? 'Sending...' : 
                       countdown > 0 ? `Resend in ${countdown}s` : 'Resend Code'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.buttonSection}>
                {verificationCode.length === 6 && (
                  <View style={styles.verifyButtonContainer}>
                    <LinearGradient
                      colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.verifyButtonGradient}
                    >
                      <TouchableOpacity
                        onPress={() => handleVerify(verificationCode)}
                        style={styles.verifyButton}
                        activeOpacity={0.8}
                        disabled={loading}
                      >
                        <Text style={styles.verifyButtonText}>
                          {loading ? 'Verifying...' : 'Verify Email'}
                        </Text>
                      </TouchableOpacity>
                    </LinearGradient>
                  </View>
                )}

                <View style={styles.helpSection}>
                  <Text style={styles.helpText}>
                    Didn't receive the code? Check your spam folder or{' '}
                  </Text>
                  <TouchableOpacity onPress={handleResendCode} disabled={resendDisabled || resendLoading}>
                    <Text style={[styles.helpLink, (resendDisabled || resendLoading) && styles.helpLinkDisabled]}>
                      request a new one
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundShapes: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  shape1: {
    position: 'absolute',
    top: '15%',
    right: -70,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  shape2: {
    position: 'absolute',
    bottom: '30%',
    left: -60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  shape3: {
    position: 'absolute',
    top: '40%',
    right: '10%',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  safeArea: {
    flex: 1,
    zIndex: 2,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 10,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  mascotSection: {
    alignItems: 'center',
    paddingVertical: 8,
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
    paddingBottom: 40,
  },
  content: {
    flex: 1,
    minHeight: 500,
    justifyContent: 'space-between',
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 12,
    letterSpacing: -1,
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 24,
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  emailText: {
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.95)',
  },
  form: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  inputContainer: {
    gap: 6,
    alignItems: 'center',
  },
  resendButton: {
    alignItems: 'center',
    paddingVertical: 4,
    marginTop: 2,
  },
  resendButtonDisabled: {
    opacity: 0.6,
  },
  resendButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.85)',
    textDecorationLine: 'underline',
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  resendButtonTextDisabled: {
    textDecorationLine: 'none',
  },
  buttonSection: {
    paddingTop: 8,
    paddingBottom: 12,
    gap: 6,
  },
  verifyButtonContainer: {
    marginBottom: 4,
  },
  verifyButtonGradient: {
    borderRadius: 28,
    shadowColor: 'rgba(0, 0, 0, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  verifyButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  verifyButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  helpSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 20,
  },
  helpText: {
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    lineHeight: 20,
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  helpLink: {
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.95)',
    textDecorationLine: 'underline',
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  helpLinkDisabled: {
    opacity: 0.6,
    textDecorationLine: 'none',
  },
});

export default EmailVerificationScreen;