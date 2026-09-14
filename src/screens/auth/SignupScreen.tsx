/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image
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
import { useTheme } from '../../contexts';
import { Input, PasswordStrengthIndicator, SafeScreen } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import { checkPasswordStrength, getErrorMessage } from '../../utils/validation';
import useResponsiveDimensions from '../../hooks/useResponsiveDimensions';
import { getResponsiveValue, getFlexibleSpacing } from '../../utils/responsive';

type SignupScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Signup'>;

const SignupScreen: React.FC = () => {
  const navigation = useNavigation<SignupScreenNavigationProp>();
  const { theme } = useTheme();
  const { width, height, isTablet } = useResponsiveDimensions();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  // Error states
  const [firstNameError, setFirstNameError] = useState('');
  const [lastNameError, setLastNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [generalError, setGeneralError] = useState('');

  // Password strength
  const passwordStrength = checkPasswordStrength(password);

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
    setFirstNameError('');
    setLastNameError('');
    setEmailError('');
    setPasswordError('');
    setConfirmPasswordError('');
    setGeneralError('');

    // Validate first name
    const firstNameValidationError = getErrorMessage('firstName', firstName);
    if (firstNameValidationError) {
      setFirstNameError(firstNameValidationError);
      isValid = false;
    }

    // Validate last name
    const lastNameValidationError = getErrorMessage('lastName', lastName);
    if (lastNameValidationError) {
      setLastNameError(lastNameValidationError);
      isValid = false;
    }

    // Validate email
    const emailValidationError = getErrorMessage('email', email);
    if (emailValidationError) {
      setEmailError(emailValidationError);
      isValid = false;
    }

    // Validate password
    const passwordValidationError = getErrorMessage('password', password);
    if (passwordValidationError) {
      setPasswordError(passwordValidationError);
      isValid = false;
    }

    // Validate confirm password
    const confirmPasswordValidationError = getErrorMessage('confirmPassword', confirmPassword, password);
    if (confirmPasswordValidationError) {
      setConfirmPasswordError(confirmPasswordValidationError);
      isValid = false;
    }

    return isValid;
  };

  const handleContinue = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setGeneralError('');

    try {
      const response = await authAPI.register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.toLowerCase().trim(),
        password,
      });

      // Navigate to email verification
      navigation.navigate('EmailVerification', {
        email: email.toLowerCase().trim(),
        fromSignup: true
      });
    } catch (err: any) {
      let errorMessage = err.response?.data?.message || 'Registration failed. Please try again.';

      // Check for user already exists scenarios
      if (
        err.response?.status === 409 ||
        errorMessage.toLowerCase().includes('already exists') ||
        errorMessage.toLowerCase().includes('already registered') ||
        errorMessage.toLowerCase().includes('email in use')
      ) {
        errorMessage = 'User is already registered';
      }

      setGeneralError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleBackToWelcome = () => {
    navigation.goBack();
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
    subtitleFontSize: getResponsiveValue(17, 20, isTablet),
    horizontalPadding: getResponsiveValue(24, 40, isTablet),
    speechBubbleMaxWidth: width * 0.8,
    contentMinHeight: height * 0.6,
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

      {/* Animated background shapes */}
      <View style={styles.backgroundShapes}>
        <View style={styles.shape1} />
        <View style={styles.shape2} />
        <View style={styles.shape3} />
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
                  <Text style={styles.mascotEmoji}>📝</Text>
                </View>
              )}
            </View>
            <View style={[styles.speechBubble, { maxWidth: dynamicStyles.speechBubbleMaxWidth }]}>
              <Text style={styles.speechText}>
                Let's create your account! I'll help you get started 🌟
              </Text>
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
                <Text style={[styles.title, { fontSize: dynamicStyles.titleFontSize }]}>Create Account</Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  {generalError ? (
                    <View style={styles.errorContainer}>
                      <Text style={styles.errorText}>{generalError}</Text>
                    </View>
                  ) : null}

                  <View style={styles.nameRow}>
                    <View style={styles.nameInput}>
                      <Input
                        label="First Name"
                        placeholder="Enter first name"
                        value={firstName}
                        onChangeText={(text) => {
                          setFirstName(text);
                          setFirstNameError('');
                          setGeneralError('');
                        }}
                        autoCapitalize="words"
                        error={firstNameError}
                        required
                      />
                    </View>
                    <View style={styles.nameInput}>
                      <Input
                        label="Last Name"
                        placeholder="Enter last name"
                        value={lastName}
                        onChangeText={(text) => {
                          setLastName(text);
                          setLastNameError('');
                          setGeneralError('');
                        }}
                        autoCapitalize="words"
                        error={lastNameError}
                        required
                      />
                    </View>
                  </View>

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

                  <View style={styles.passwordContainer}>
                    <Input
                      label="Password"
                      placeholder="Create a strong password"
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
                    <PasswordStrengthIndicator strength={passwordStrength} password={password} />
                  </View>

                  <Input
                    label="Confirm Password"
                    placeholder="Confirm your password"
                    value={confirmPassword}
                    onChangeText={(text) => {
                      setConfirmPassword(text);
                      setConfirmPasswordError('');
                      setGeneralError('');
                    }}
                    secureTextEntry
                    leftIcon="lock-closed-outline"
                    error={confirmPasswordError}
                    required
                  />
                </View>
              </View>

              <View style={styles.buttonSection}>
                <View style={styles.nextButtonContainer}>
                  <LinearGradient
                    colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.nextButtonGradient}
                  >
                    <TouchableOpacity
                      onPress={handleContinue}
                      style={[
                        styles.nextButton,
                        (loading || passwordStrength.score < 2 || !firstName || !lastName || !email || !password || !confirmPassword) &&
                        styles.nextButtonDisabled
                      ]}
                      activeOpacity={0.8}
                      disabled={loading || passwordStrength.score < 2 || !firstName || !lastName || !email || !password || !confirmPassword}
                    >
                      <Text style={styles.nextButtonText}>
                        {loading ? 'Creating Account...' : 'Create Account'}
                      </Text>
                      {!loading && (
                        <Icon name="arrow-forward" size={20} color="#6366F1" style={styles.buttonIcon} />
                      )}
                    </TouchableOpacity>
                  </LinearGradient>
                </View>

                <View style={styles.loginPrompt}>
                  <Text style={styles.loginPromptText}>
                    Already have an account?{' '}
                  </Text>
                  <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                    <Text style={styles.loginLink}>
                      Sign in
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
    bottom: '25%',
    left: -60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  shape3: {
    position: 'absolute',
    top: '60%',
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
  mascotSection: {
    alignItems: 'center',
    paddingVertical: 6,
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
  speechBubble: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 20,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    maxWidth: '80%',
  },
  speechText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6366F1',
    textAlign: 'center',
    lineHeight: 18,
    fontFamily: 'System',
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
    minHeight: 450,
    justifyContent: 'space-between',
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 12,
    letterSpacing: -1,
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: 17,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: 24,
    letterSpacing: 0.3,
    fontFamily: 'System',
  },
  form: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  inputContainer: {
    gap: 8,
  },
  nameRow: {
    flexDirection: 'row',
    gap: 12,
  },
  nameInput: {
    flex: 1,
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
  passwordContainer: {
    marginBottom: 0,
  },
  buttonSection: {
    paddingTop: 12,
    paddingBottom: 12,
    gap: 8,
  },
  nextButtonContainer: {
    marginBottom: 4,
  },
  nextButtonGradient: {
    borderRadius: 28,
    shadowColor: 'rgba(0, 0, 0, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  nextButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minHeight: 50,
  },
  nextButtonDisabled: {
    opacity: 0.6,
  },
  nextButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  buttonIcon: {
    marginLeft: 8,
  },
  loginPrompt: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  loginPromptText: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  loginLink: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.95)',
    textDecorationLine: 'underline',
    letterSpacing: 0.3,
    fontFamily: 'System',
  },
});

export default SignupScreen;