/* eslint-disable radix */
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Easing,
  Dimensions,
  Image,
  Alert,
  TextInput
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { SafeScreen } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { getResponsiveFontSize, getResponsivePadding, getResponsiveGap, isSmallDevice, isTablet } from '../../utils/responsive';

type BirthdateScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Birthdate'>;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const BirthdateScreen: React.FC = () => {
  const navigation = useNavigation<BirthdateScreenNavigationProp>();
  const { theme } = useTheme();

  const [birthDate, setBirthDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);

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

  const formatDateInput = (text: string) => {
    // Remove all non-digits
    const digits = text.replace(/\D/g, '');
    
    // Format as MM/DD/YYYY
    if (digits.length <= 2) {
      return digits;
    } else if (digits.length <= 4) {
      return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    } else {
      return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
    }
  };

  const validateDate = (dateString: string) => {
    const parts = dateString.split('/');
    if (parts.length !== 3) return null;
    
    const month = parseInt(parts[0]);
    const day = parseInt(parts[1]);
    const year = parseInt(parts[2]);
    
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > 31) return null;
    if (year < 1900 || year > new Date().getFullYear()) return null;
    
    const date = new Date(year, month - 1, day);
    if (date.getMonth() !== month - 1 || date.getDate() !== day || date.getFullYear() !== year) {
      return null; // Invalid date (e.g., February 30th)
    }
    
    return date;
  };

  const calculateAge = (date: Date) => {
    const today = new Date();
    const age = today.getFullYear() - date.getFullYear();
    const monthDiff = today.getMonth() - date.getMonth();
    
    let calculatedAge = age;
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
      calculatedAge--;
    }
    
    return calculatedAge;
  };

  const handleNext = () => {
    if (!birthDate || birthDate.length < 10) {
      Alert.alert(
        'Incomplete Date',
        'Please enter your complete birthdate in MM/DD/YYYY format.',
        [{ text: 'OK' }]
      );
      return;
    }

    const validDate = validateDate(birthDate);
    if (!validDate) {
      Alert.alert(
        'Invalid Date',
        'Please enter a valid birthdate in MM/DD/YYYY format.',
        [{ text: 'OK' }]
      );
      return;
    }

    const age = calculateAge(validDate);

    // Basic sanity check for valid dates only
    if (age > 120) {
      Alert.alert(
        'Invalid Date',
        'Please enter a valid birthdate.',
        [{ text: 'OK' }]
      );
      return;
    }

    setLoading(true);

    // Navigate to gender screen with birthdate data
    setTimeout(() => {
      setLoading(false);
      navigation.navigate('Gender', { birthDate: validDate.toISOString() });
    }, 500);
  };

  const handlePrevious = () => {
    navigation.goBack();
  };

  const handleDateChange = (text: string) => {
    const formatted = formatDateInput(text);
    setBirthDate(formatted);
  };

  const getDisplayAge = () => {
    if (birthDate.length < 10) return null;
    const validDate = validateDate(birthDate);
    if (!validDate) return null;
    return calculateAge(validDate);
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
            <View style={styles.speechBubble}>
              <Text style={styles.speechText}>
                When's your birthday? 🎂
              </Text>
            </View>
          </Animated.View>
        </View>

        {/* Content Section */}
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
            scrollEnabled={true}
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
                <Icon name="calendar-outline" size={isSmallDevice ? 48 : 56} color="rgba(255, 255, 255, 0.9)" />
                <Text style={styles.title}>What's Your Birthdate?</Text>
                <Text style={styles.subtitle}>
                  This helps us provide age-appropriate wellness content and track your wellness journey
                </Text>
              </View>

              <View style={styles.dateSection}>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Enter Your Birthdate</Text>
                  
                  <TouchableOpacity 
                    style={[styles.inputWrapper, focused && styles.inputWrapperFocused]}
                    onPress={() => inputRef.current?.focus()}
                    activeOpacity={0.9}
                  >
                    <LinearGradient
                      colors={
                        focused 
                          ? ['rgba(255, 255, 255, 0.98)', 'rgba(255, 255, 255, 0.95)']
                          : ['rgba(255, 255, 255, 0.9)', 'rgba(255, 255, 255, 0.8)']
                      }
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.inputGradient}
                    >
                      <View style={styles.inputContent}>
                        <Icon 
                          name="calendar" 
                          size={24} 
                          color={focused ? '#6366F1' : '#8B5CF6'} 
                          style={styles.inputIcon}
                        />
                        <TextInput
                          ref={inputRef}
                          style={styles.dateInput}
                          value={birthDate}
                          onChangeText={handleDateChange}
                          placeholder="MM/DD/YYYY"
                          placeholderTextColor="rgba(102, 102, 251, 0.5)"
                          keyboardType="number-pad"
                          maxLength={10}
                          onFocus={() => setFocused(true)}
                          onBlur={() => setFocused(false)}
                          selectionColor="#6366F1"
                          autoCorrect={false}
                          autoComplete="birthdate-full"
                          textContentType="none"
                          returnKeyType="default"
                          blurOnSubmit={true}
                          editable={true}
                          selectTextOnFocus={true}
                        />
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                  
                  {getDisplayAge() !== null && (
                    <View style={styles.ageDisplay}>
                      <Icon name="person-outline" size={16} color="rgba(255, 255, 255, 0.8)" />
                      <Text style={styles.ageText}>
                        You are {getDisplayAge()} years old
                      </Text>
                    </View>
                  )}
                  
                  <Text style={styles.helperText}>
                    Enter your birthdate in MM/DD/YYYY format
                  </Text>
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
                      onPress={handleNext}
                      style={[
                        styles.nextButton,
                        (birthDate.length < 10) && styles.nextButtonDisabled
                      ]}
                      activeOpacity={0.8}
                      disabled={loading || birthDate.length < 10}
                    >
                      <Text style={[
                        styles.nextButtonText,
                        (birthDate.length < 10) && styles.nextButtonTextDisabled
                      ]}>
                        {loading ? 'Please wait...' : 'Continue'}
                      </Text>
                      <Icon 
                        name="arrow-forward" 
                        size={20} 
                        color={(birthDate.length < 10) ? 'rgba(102, 102, 251, 0.5)' : '#6366F1'} 
                        style={styles.buttonIcon} 
                      />
                    </TouchableOpacity>
                  </LinearGradient>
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
    paddingVertical: isSmallDevice ? 4 : 8,
    marginTop: isSmallDevice ? 8 : (isTablet ? 20 : 12),
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotGlow: {
    padding: isSmallDevice ? 10 : 12,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  mascotImage: {
    width: isSmallDevice ? 60 : (isTablet ? 100 : 75),
    height: isSmallDevice ? 60 : (isTablet ? 100 : 75),
  },
  speechBubble: {
    marginTop: isSmallDevice ? 4 : 6,
    paddingHorizontal: isSmallDevice ? 12 : 14,
    paddingVertical: isSmallDevice ? 6 : 8,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
    maxWidth: SCREEN_WIDTH * 0.75,
  },
  speechText: {
    fontSize: getResponsiveFontSize(14),
    fontWeight: '500',
    color: '#6366F1',
    textAlign: 'center',
    lineHeight: getResponsiveFontSize(18),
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
    paddingBottom: isSmallDevice ? 20 : 30,
  },
  content: {
    flex: 1,
    paddingHorizontal: isSmallDevice ? 20 : 24,
    justifyContent: 'space-between',
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: isSmallDevice ? 8 : 12,
    paddingHorizontal: isSmallDevice ? 16 : 20,
  },
  title: {
    fontSize: isSmallDevice ? 24 : (isTablet ? 32 : 28),
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: isSmallDevice ? 6 : 8,
    marginTop: isSmallDevice ? 4 : 8,
    letterSpacing: -0.5,
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: isSmallDevice ? 13 : (isTablet ? 18 : 15),
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: isSmallDevice ? 18 : (isTablet ? 24 : 20),
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  dateSection: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: isSmallDevice ? 4 : 8,
  },
  inputContainer: {
    gap: isSmallDevice ? 8 : 10,
  },
  inputLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.95)',
    marginBottom: 8,
    textAlign: 'center',
    fontFamily: 'System',
  },
  inputWrapper: {
    marginBottom: 8,
  },
  inputWrapperFocused: {
    transform: [{ scale: 1.02 }],
  },
  inputGradient: {
    borderRadius: 20,
    shadowColor: 'rgba(0, 0, 0, 0.2)',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 8,
  },
  inputContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderRadius: 20,
  },
  inputIcon: {
    marginRight: 16,
  },
  dateInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '600',
    color: '#6366F1',
    fontFamily: 'System',
    letterSpacing: 1,
    minHeight: 24,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  ageDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    alignSelf: 'center',
  },
  ageText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginLeft: 8,
    fontFamily: 'System',
  },
  helperText: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    fontFamily: 'System',
  },
  buttonSection: {
    paddingTop: isSmallDevice ? 12 : 16,
    paddingBottom: isSmallDevice ? 8 : 12,
    marginTop: isSmallDevice ? 8 : 12,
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
    paddingVertical: getResponsivePadding(16),
    paddingHorizontal: getResponsivePadding(32),
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minHeight: isSmallDevice ? 46 : 50,
  },
  nextButtonDisabled: {
    opacity: 0.6,
  },
  nextButtonText: {
    fontSize: getResponsiveFontSize(18),
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  nextButtonTextDisabled: {
    color: 'rgba(102, 102, 251, 0.5)',
  },
  buttonIcon: {
    marginLeft: 8,
  },
});

export default BirthdateScreen;