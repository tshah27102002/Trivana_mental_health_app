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
  Image
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { SafeScreen } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import { Alert } from 'react-native';
import { getResponsiveFontSize, getResponsivePadding, getResponsiveGap, isSmallDevice, isTablet } from '../../utils/responsive';

type GenderScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Gender'>;

interface RouteParams {
  birthDate: string;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const genderOptions = [
  {
    id: 'female',
    label: 'Female',
    icon: 'female',
    description: 'She/Her'
  },
  {
    id: 'male',
    label: 'Male',
    icon: 'male',
    description: 'He/Him'
  },
  {
    id: 'non-binary',
    label: 'Non-binary',
    icon: 'transgender',
    description: 'They/Them'
  },
  {
    id: 'prefer-not-to-say',
    label: 'Prefer not to say',
    icon: 'help-circle-outline',
    description: 'No pronouns shared'
  },
  {
    id: 'other',
    label: 'Other',
    icon: 'ellipsis-horizontal',
    description: 'Custom identity'
  }
];

const GenderScreen: React.FC = () => {
  const navigation = useNavigation<GenderScreenNavigationProp>();
  const route = useRoute();
  const { birthDate } = (route.params as RouteParams) || {};
  const { theme } = useTheme();

  const [selectedGender, setSelectedGender] = useState<string>('');
  const [loading, setLoading] = useState(false);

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

  const handleNext = async () => {
    if (!selectedGender) {
      return;
    }

    setLoading(true);

    try {
      // Submit both birthDate and gender to backend to advance profile completion step
      await authAPI.updatePersonalInfo({
        birthDate,
        gender: selectedGender
      });

      // Navigate to next step
      setLoading(false);
      navigation.navigate('SignupStep1', {
        birthDate,
        gender: selectedGender
      });
    } catch (error: any) {
      console.error('Personal info update error:', error);
      setLoading(false);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to update personal information. Please try again.'
      );
    }
  };

  const handlePrevious = () => {
    navigation.goBack();
  };

  const handleGenderSelect = (genderId: string) => {
    setSelectedGender(genderId);
  };

  const renderGenderOption = (option: typeof genderOptions[0]) => {
    const isSelected = selectedGender === option.id;
    
    return (
      <TouchableOpacity
        key={option.id}
        onPress={() => handleGenderSelect(option.id)}
        style={[
          styles.genderOption,
          isSelected && styles.genderOptionSelected
        ]}
        activeOpacity={0.8}
      >
        <LinearGradient
          colors={
            isSelected 
              ? ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']
              : ['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.genderOptionGradient}
        >
          <View style={styles.genderOptionContent}>
            <View style={[
              styles.genderIconContainer,
              { backgroundColor: isSelected ? '#6366F1' : 'rgba(255, 255, 255, 0.2)' }
            ]}>
              <Icon
                name={option.icon}
                size={isSmallDevice ? 18 : 20}
                color={isSelected ? '#ffffff' : 'rgba(255, 255, 255, 0.9)'}
              />
            </View>
            
            <View style={styles.genderTextContainer}>
              <Text style={[
                styles.genderLabel,
                { color: isSelected ? '#6366F1' : 'rgba(255, 255, 255, 0.95)' }
              ]}>
                {option.label}
              </Text>
              <Text style={[
                styles.genderDescription,
                { color: isSelected ? '#8B5CF6' : 'rgba(255, 255, 255, 0.7)' }
              ]}>
                {option.description}
              </Text>
            </View>
            
            <View style={[
              styles.radioButton,
              { borderColor: isSelected ? '#6366F1' : 'rgba(255, 255, 255, 0.3)' }
            ]}>
              {isSelected && <View style={styles.radioButtonInner} />}
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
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
          <TouchableOpacity onPress={handlePrevious} style={styles.backButton}>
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
            <View style={styles.speechBubble}>
              <Text style={styles.speechText}>
                How do you identify? 🌈
              </Text>
            </View>
          </Animated.View>
        </View>

        {/* Content Section */}
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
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
                <Icon name="people-outline" size={isSmallDevice ? 38 : 50} color="rgba(255, 255, 255, 0.9)" />
                <Text style={styles.title}>What's Your Gender?</Text>
                <Text style={styles.subtitle}>
                  This helps us personalize your experience and use appropriate language
                </Text>
              </View>

              <View style={styles.optionsSection}>
                {genderOptions.map(renderGenderOption)}
                
                <Text style={styles.privacyNote}>
                  Your gender identity is private and secure. We use this to provide personalized content and appropriate pronouns.
                </Text>
              </View>

              <View style={styles.buttonSection}>
                <View style={styles.nextButtonContainer}>
                  <LinearGradient
                    colors={
                      selectedGender 
                        ? ['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']
                        : ['rgba(255, 255, 255, 0.3)', 'rgba(255, 255, 255, 0.2)']
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.nextButtonGradient}
                  >
                    <TouchableOpacity
                      onPress={handleNext}
                      style={[
                        styles.nextButton,
                        !selectedGender && styles.nextButtonDisabled
                      ]}
                      activeOpacity={0.8}
                      disabled={!selectedGender || loading}
                    >
                      <Text style={[
                        styles.nextButtonText,
                        { color: selectedGender ? '#6366F1' : 'rgba(255, 255, 255, 0.5)' }
                      ]}>
                        {loading ? 'Please wait...' : 'Continue'}
                      </Text>
                      <Icon 
                        name="arrow-forward" 
                        size={20} 
                        color={selectedGender ? '#6366F1' : 'rgba(255, 255, 255, 0.5)'} 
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
    paddingTop: isSmallDevice ? 6 : 8,
    paddingBottom: isSmallDevice ? 4 : 6,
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
    paddingVertical: isSmallDevice ? 2 : 4,
    marginTop: isSmallDevice ? 0 : (isTablet ? 12 : 4),
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotGlow: {
    padding: isSmallDevice ? 8 : 10,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  mascotImage: {
    width: isSmallDevice ? 50 : (isTablet ? 90 : 65),
    height: isSmallDevice ? 50 : (isTablet ? 90 : 65),
  },
  speechBubble: {
    marginTop: isSmallDevice ? 4 : 6,
    paddingHorizontal: isSmallDevice ? 10 : 12,
    paddingVertical: isSmallDevice ? 4 : 6,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 14,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
    maxWidth: SCREEN_WIDTH * 0.75,
  },
  speechText: {
    fontSize: isSmallDevice ? 12 : (isTablet ? 14 : 13),
    fontWeight: '500',
    color: '#6366F1',
    textAlign: 'center',
    lineHeight: isSmallDevice ? 15 : (isTablet ? 18 : 16),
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
    paddingBottom: isSmallDevice ? 12 : 20,
    minHeight: isSmallDevice ? SCREEN_HEIGHT * 0.45 : SCREEN_HEIGHT * 0.5,
  },
  content: {
    flex: 1,
    paddingHorizontal: isSmallDevice ? 16 : 20,
    justifyContent: 'space-between',
    minHeight: isSmallDevice ? SCREEN_HEIGHT * 0.4 : SCREEN_HEIGHT * 0.45,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: isSmallDevice ? 6 : 10,
    paddingHorizontal: isSmallDevice ? 12 : 16,
  },
  title: {
    fontSize: isSmallDevice ? 20 : (isTablet ? 28 : 24),
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: isSmallDevice ? 3 : 5,
    marginTop: isSmallDevice ? 3 : 5,
    letterSpacing: -0.5,
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: isSmallDevice ? 11 : (isTablet ? 15 : 13),
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: isSmallDevice ? 14 : (isTablet ? 20 : 16),
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  optionsSection: {
    flex: 1,
    justifyContent: 'center',
    gap: isSmallDevice ? 4 : 6,
  },
  genderOption: {
    marginBottom: isSmallDevice ? 3 : 5,
  },
  genderOptionSelected: {
    transform: [{ scale: 1.02 }],
  },
  genderOptionGradient: {
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  genderOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: isSmallDevice ? 8 : 10,
    paddingHorizontal: isSmallDevice ? 12 : 14,
    borderRadius: 12,
  },
  genderIconContainer: {
    width: isSmallDevice ? 32 : 36,
    height: isSmallDevice ? 32 : 36,
    borderRadius: isSmallDevice ? 16 : 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: isSmallDevice ? 8 : 10,
  },
  genderTextContainer: {
    flex: 1,
  },
  genderLabel: {
    fontSize: isSmallDevice ? 13 : 14,
    fontWeight: '600',
    fontFamily: 'System',
  },
  genderDescription: {
    fontSize: isSmallDevice ? 11 : 12,
    fontWeight: '400',
    marginTop: 0,
    fontFamily: 'System',
  },
  radioButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioButtonInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#6366F1',
  },
  privacyNote: {
    fontSize: isSmallDevice ? 10 : 11,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    lineHeight: isSmallDevice ? 13 : 14,
    paddingHorizontal: isSmallDevice ? 12 : 16,
    marginTop: isSmallDevice ? 6 : 8,
    fontFamily: 'System',
  },
  buttonSection: {
    paddingTop: isSmallDevice ? 8 : 12,
    paddingBottom: isSmallDevice ? 4 : 8,
    marginTop: isSmallDevice ? 4 : 8,
  },
  nextButtonContainer: {
    marginBottom: isSmallDevice ? 4 : 6,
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
    paddingVertical: isSmallDevice ? 12 : 14,
    paddingHorizontal: isSmallDevice ? 24 : 28,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minHeight: isSmallDevice ? 44 : 48,
  },
  nextButtonDisabled: {
    opacity: 0.6,
  },
  nextButtonText: {
    fontSize: isSmallDevice ? 16 : 17,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  buttonIcon: {
    marginLeft: 8,
  },
});

export default GenderScreen;