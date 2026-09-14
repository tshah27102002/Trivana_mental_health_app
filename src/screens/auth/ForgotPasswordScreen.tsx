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
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { Input, SafeScreen } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import { getErrorMessage } from '../../utils/validation';

type ForgotPasswordScreenNavigationProp = NativeStackNavigationProp<
  AuthStackParamList,
  'ForgotPassword'
>;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const ForgotPasswordScreen: React.FC = () => {
  const navigation = useNavigation<ForgotPasswordScreenNavigationProp>();
  const { theme } = useTheme();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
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
  }, []);

  const handleSendResetEmail = async () => {
    // Validate email field
    if (!email.trim()) {
      setError('Email address is required');
      return;
    }

    const validationError = getErrorMessage('email', email);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');

    try {
      await authAPI.forgotPassword(email.toLowerCase().trim());
      
      Alert.alert(
        'Verification Code Sent',
        'We have sent a secure 6-digit verification code to your registered email address. Please check your inbox and follow the instructions to reset your password.',
        [
          {
            text: 'Continue',
            onPress: () => navigation.navigate('ResetPasswordCode', { email: email.toLowerCase().trim() }),
          },
        ]
      );
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || 'Failed to send reset email. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
    navigation.navigate('Login');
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
                <Icon name="lock-closed-outline" size={60} color="rgba(255, 255, 255, 0.9)" />
                <Text style={styles.title}>Forgot Password?</Text>
                <Text style={styles.subtitle}>
                  Don't worry! Enter your email address and we'll send you a link to reset your password.
                </Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  <Input
                    label="Email Address"
                    placeholder="Enter your email"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text.toLowerCase().trim());
                      setError('');
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    leftIcon="mail-outline"
                    error={error}
                    required
                  />
                </View>
              </View>

              <View style={styles.buttonSection}>
                <View style={styles.sendButtonContainer}>
                  <LinearGradient
                    colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.sendButtonGradient}
                  >
                    <TouchableOpacity
                      onPress={handleSendResetEmail}
                      style={[
                        styles.sendButton,
                        (loading || !email.trim()) && styles.sendButtonDisabled
                      ]}
                      activeOpacity={0.8}
                      disabled={loading || !email.trim()}
                    >
                      <Text style={styles.sendButtonText}>
                        {loading ? 'Sending...' : 'Send Reset Link'}
                      </Text>
                    </TouchableOpacity>
                  </LinearGradient>
                </View>

                <View style={styles.backToLoginSection}>
                  <Text style={styles.backToLoginText}>Remember your password? </Text>
                  <TouchableOpacity onPress={handleBackToLogin}>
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
  mascotSection: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingTop: 40,
    marginTop: 20,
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
  buttonSection: {
    paddingTop: 32,
    paddingBottom: 20,
    gap: 28,
  },
  sendButtonContainer: {
    marginBottom: 8,
  },
  sendButtonGradient: {
    borderRadius: 28,
    shadowColor: 'rgba(0, 0, 0, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  sendButton: {
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  sendButtonText: {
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

export default ForgotPasswordScreen;