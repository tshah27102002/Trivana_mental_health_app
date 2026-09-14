import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  Animated,
  Easing,
  Dimensions,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { SafeScreen, Input } from '../../components/common';
import PasswordStrengthIndicator from '../../components/common/PasswordStrengthIndicator';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import { checkPasswordStrength, getErrorMessage } from '../../utils/validation';

type NewPasswordScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  'NewPassword'
>;

interface RouteParams {
  email: string;
  resetCode: string;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const NewPasswordScreen: React.FC = () => {
  const navigation = useNavigation<NewPasswordScreenNavigationProp>();
  const route = useRoute();
  const { email, resetCode } = (route.params as RouteParams) || {};
  const { theme } = useTheme();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  // Password strength
  const passwordStrength = checkPasswordStrength(password);

  useEffect(() => {
    if (!email || !resetCode) {
      Alert.alert('Error', 'Invalid reset session. Please start over.', [
        { text: 'OK', onPress: () => navigation.navigate('ForgotPassword') },
      ]);
      return;
    }

    // Start entrance animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(300),
        Animated.parallel([
          Animated.timing(mascotOpacity, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.spring(mascotScale, {
            toValue: 1,
            tension: 50,
            friction: 7,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();

    // Start floating animation for mascot
    const floatingAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 8,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    setTimeout(() => {
      floatingAnimation.start();
    }, 1000);

    return () => {
      floatingAnimation.stop();
    };
  }, [email, resetCode]);

  const validateForm = (): boolean => {
    let isValid = true;

    // Validate password
    const passwordValidationError = getErrorMessage('password', password);
    if (passwordValidationError) {
      setPasswordError(passwordValidationError);
      isValid = false;
    } else {
      setPasswordError('');
    }

    // Validate confirm password
    const confirmPasswordValidationError = getErrorMessage('confirmPassword', confirmPassword, password);
    if (confirmPasswordValidationError) {
      setConfirmPasswordError(confirmPasswordValidationError);
      isValid = false;
    } else {
      setConfirmPasswordError('');
    }

    return isValid;
  };

  const handleResetPassword = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      await authAPI.resetPasswordWithCode(email, resetCode, password);
      
      Alert.alert(
        'Password Reset Complete',
        'Your password has been successfully updated. You can now sign in with your new password.',
        [
          {
            text: 'Sign In',
            onPress: () => navigation.navigate('Login'),
          },
        ]
      );
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || 'Password reset failed. Please try again.';
      
      if (errorMessage.includes('Invalid') || errorMessage.includes('expired')) {
        Alert.alert(
          'Code Expired',
          'Your reset code has expired. Please request a new one.',
          [
            {
              text: 'Get New Code',
              onPress: () => navigation.navigate('ForgotPassword'),
            },
          ]
        );
      } else {
        Alert.alert('Reset Failed', errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBackToCode = () => {
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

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
          <TouchableOpacity onPress={handleBackToCode} style={styles.backButton}>
            <Icon name="arrow-back" size={24} color="rgba(255, 255, 255, 0.9)" />
          </TouchableOpacity>
        </View>

        {/* Mascot Section */}
        <View style={styles.mascotSection}>
          <Animated.View
            style={[
              styles.mascotContainer,
              {
                opacity: mascotOpacity,
                transform: [{ scale: mascotScale }, { translateY: floatAnim }],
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
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }],
                },
              ]}
            >
              <View style={styles.titleSection}>
                <Icon name="key-outline" size={60} color="rgba(255, 255, 255, 0.9)" />
                <Text style={styles.title}>Create New Password</Text>
                <Text style={styles.subtitle}>
                  Choose a strong password for your account security.
                </Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  <View style={styles.passwordContainer}>
                    <Input
                      label="New Password"
                      placeholder="Enter your new password"
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        setPasswordError('');
                      }}
                      secureTextEntry
                      leftIcon="lock-closed-outline"
                      error={passwordError}
                      required
                      autoFocus
                    />
                    <PasswordStrengthIndicator strength={passwordStrength} password={password} />
                  </View>

                  <Input
                    label="Confirm Password"
                    placeholder="Confirm your new password"
                    value={confirmPassword}
                    onChangeText={(text) => {
                      setConfirmPassword(text);
                      setConfirmPasswordError('');
                    }}
                    secureTextEntry
                    leftIcon="lock-closed-outline"
                    error={confirmPasswordError}
                    required
                  />
                </View>
              </View>

              <View style={styles.buttonSection}>
                <View style={styles.resetButtonContainer}>
                  <LinearGradient
                    colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.resetButtonGradient}
                  >
                    <TouchableOpacity
                      onPress={handleResetPassword}
                      style={[
                        styles.resetButton,
                        (loading || passwordStrength.score < 2 || !password || !confirmPassword) &&
                          styles.resetButtonDisabled,
                      ]}
                      activeOpacity={0.8}
                      disabled={loading || passwordStrength.score < 2 || !password || !confirmPassword}
                    >
                      <Text style={styles.resetButtonText}>
                        {loading ? 'Updating Password...' : 'Update Password'}
                      </Text>
                    </TouchableOpacity>
                  </LinearGradient>
                </View>

                <View style={styles.backToLoginSection}>
                  <Text style={styles.backToLoginText}>Remember your password? </Text>
                  <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                    <Text style={styles.backToLoginLink}>Sign In</Text>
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
    top: SCREEN_HEIGHT * 0.15,
    right: -70,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  shape2: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.3,
    left: -60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  shape3: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.4,
    right: SCREEN_WIDTH * 0.1,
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
    paddingVertical: 16,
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
    width: 90,
    height: 90,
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
    paddingHorizontal: 24,
    minHeight: SCREEN_HEIGHT * 0.6,
    justifyContent: 'space-between',
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: 40,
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
  form: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 20,
  },
  inputContainer: {
    gap: 16,
  },
  passwordContainer: {
    marginBottom: 0,
  },
  buttonSection: {
    paddingTop: 32,
    paddingBottom: 20,
    gap: 28,
  },
  resetButtonContainer: {
    marginBottom: 8,
  },
  resetButtonGradient: {
    borderRadius: 28,
    shadowColor: 'rgba(0, 0, 0, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  resetButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  resetButtonDisabled: {
    opacity: 0.6,
  },
  resetButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  backToLoginSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  backToLoginText: {
    fontSize: 15,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  backToLoginLink: {
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.95)',
    textDecorationLine: 'underline',
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
});

export default NewPasswordScreen;