/* eslint-disable @typescript-eslint/no-unused-vars */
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
  Image
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { Input, Dropdown } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import { getResponsiveFontSize, getResponsivePadding, getResponsiveGap, isSmallDevice, isTablet } from '../../utils/responsive';

type SignupStep1NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'SignupStep1'>;

interface RouteParams {
  birthDate?: string;
  gender?: string;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SignupStep1Screen: React.FC = () => {
  const navigation = useNavigation<SignupStep1NavigationProp>();
  const route = useRoute();
  const { birthDate, gender } = (route.params as RouteParams) || {};
  const { theme } = useTheme();
  
  const [institution, setInstitution] = useState('');
  const [institutionType, setInstitutionType] = useState('');
  const [year, setYear] = useState('');
  const [major, setMajor] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({
    institution: '',
    institutionType: '',
    year: '',
    major: ''
  });
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0.33)).current;
  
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
  
  
  const validateForm = () => {
    const newErrors = {
      institution: '',
      institutionType: '',
      year: '',
      major: ''
    };

    if (!institutionType.trim()) {
      newErrors.institutionType = 'Please select your institution type';
    }

    if (!institution.trim()) {
      newErrors.institution = 'Please enter your institution name';
    }

    if (!year.trim()) {
      newErrors.year = 'Please select your current year/grade';
    }

    // Major is required only for university, college, community-college, and trade-school
    const isMajorRequired = ['university', 'college', 'community-college', 'trade-school'].includes(institutionType);
    if (isMajorRequired && !major.trim()) {
      newErrors.major = institutionType === 'trade-school'
        ? 'Please enter your program/trade'
        : 'Please enter your field of study/major';
    }

    setErrors(newErrors);
    return Object.values(newErrors).every(error => !error);
  };

  const handleNext = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      // Submit academic info to backend to advance profile completion step
      await authAPI.updateAcademicInfo({
        institutionType,
        institutionName: institution,
        major,
        currentYear: year
      });

      // Navigate to next step
      setLoading(false);
      navigation.navigate('PhoneNumber', {
        birthDate,
        gender,
        institution,
        institutionType,
        year,
        major
      });
    } catch (error: any) {
      console.error('Academic info update error:', error);
      // Continue even if update fails to not block user
      setLoading(false);
      navigation.navigate('PhoneNumber', {
        birthDate,
        gender,
        institution,
        institutionType,
        year,
        major
      });
    }
  };
  
  const handlePrevious = () => {
    navigation.goBack();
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
      
      <SafeAreaView style={styles.safeArea}>
        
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
                ]
              }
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
                Tell me about your academic journey! 🎓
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
            keyboardShouldPersistTaps="always"
            nestedScrollEnabled={true}
          >
            <Animated.View
              style={[
                styles.content,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }]
                }
              ]}
              pointerEvents="box-none"
            >
              <View style={styles.titleSection}>
                {/* <Text style={styles.title}>Academic & Personal Information</Text>
                <Text style={styles.subtitle}>
                  Help us understand your background to personalize your wellness experience
                </Text> */}
              </View>
              
              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  {/* Academic Information Section */}
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Academic Information</Text>
                  </View>
                  
                  <Dropdown
                    label="Institution Type"
                    placeholder="Select your institution type"
                    value={institutionType}
                    onSelect={(value) => {
                      setInstitutionType(value);
                      setErrors(prev => ({ ...prev, institutionType: '' }));
                    }}
                    leftIcon="school-outline"
                    required
                    error={errors.institutionType}
                    options={[
                      { label: 'University', value: 'university' },
                      { label: 'College', value: 'college' },
                      { label: 'Community College', value: 'community-college' },
                      { label: 'Trade School', value: 'trade-school' },
                      { label: 'High School', value: 'high-school' },
                      { label: 'Other', value: 'other' },
                    ]}
                  />
                  
                  <Input
                    label="Institution Name"
                    placeholder="Enter your school/university name"
                    value={institution}
                    onChangeText={(text) => {
                      setInstitution(text);
                      setErrors(prev => ({ ...prev, institution: '' }));
                    }}
                    autoCapitalize="words"
                    leftIcon="business-outline"
                    required
                    error={errors.institution}
                  />
                  
                  {/* Show field of study only for college/university students */}
                  {(institutionType === 'university' || institutionType === 'college' || institutionType === 'community-college' || institutionType === 'trade-school') && (
                    <Input
                      label={institutionType === 'trade-school' ? 'Program/Trade' : 'Field of Study/Major'}
                      placeholder={
                        institutionType === 'trade-school'
                          ? 'e.g., Automotive, Plumbing, Electrical'
                          : 'e.g., Computer Science, Psychology'
                      }
                      value={major}
                      onChangeText={(text) => {
                        setMajor(text);
                        setErrors(prev => ({ ...prev, major: '' }));
                      }}
                      autoCapitalize="words"
                      leftIcon="library-outline"
                      required={['university', 'college', 'community-college', 'trade-school'].includes(institutionType)}
                      error={errors.major}
                    />
                  )}
                  
                  <Dropdown
                    label="Current Year/Grade"
                    placeholder="Select your current year or grade"
                    value={year}
                    onSelect={(value) => {
                      setYear(value);
                      setErrors(prev => ({ ...prev, year: '' }));
                    }}
                    leftIcon="calendar-outline"
                    required
                    error={errors.year}
                    options={[
                      // High School Options
                      { label: '9th Grade (Freshman)', value: '9th-grade' },
                      { label: '10th Grade (Sophomore)', value: '10th-grade' },
                      { label: '11th Grade (Junior)', value: '11th-grade' },
                      { label: '12th Grade (Senior)', value: '12th-grade' },
                      // College/University Options
                      { label: 'College Freshman (1st Year)', value: 'freshman' },
                      { label: 'College Sophomore (2nd Year)', value: 'sophomore' },
                      { label: 'College Junior (3rd Year)', value: 'junior' },
                      { label: 'College Senior (4th Year)', value: 'senior' },
                      { label: '5th Year', value: '5th-year' },
                      { label: 'Graduate Student', value: 'graduate' },
                      { label: 'Other', value: 'other' },
                    ]}
                  />
                  
                </View>
              </View>
              
              <View style={styles.buttonSection}>
                <View style={styles.navigationButtons}>
                  <TouchableOpacity
                    onPress={handlePrevious}
                    style={styles.previousButton}
                    activeOpacity={0.8}
                  >
                    <Icon name="arrow-back" size={20} color="rgba(255, 255, 255, 0.9)" />
                    <Text style={styles.previousButtonText}>Previous</Text>
                  </TouchableOpacity>
                  
                  <View style={styles.nextButtonContainer}>
                    <LinearGradient
                      colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.nextButtonGradient}
                    >
                      <TouchableOpacity
                        onPress={handleNext}
                        style={styles.nextButton}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.nextButtonText}>Next</Text>
                        <Icon name="arrow-forward" size={20} color="#6366F1" style={styles.buttonIcon} />
                      </TouchableOpacity>
                    </LinearGradient>
                  </View>
                </View>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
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
    paddingVertical: getResponsivePadding(10),
    marginTop: isSmallDevice ? 50 : (isTablet ? 80 : 65),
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
    width: isSmallDevice ? 70 : (isTablet ? 110 : 90),
    height: isSmallDevice ? 70 : (isTablet ? 110 : 90),
  },
  speechBubble: {
    marginTop: getResponsiveGap(8),
    paddingHorizontal: getResponsivePadding(16),
    paddingVertical: getResponsivePadding(8),
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 20,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    maxWidth: SCREEN_WIDTH * 0.8,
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
    paddingBottom: getResponsivePadding(60),
    minHeight: isSmallDevice ? SCREEN_HEIGHT * 0.6 : SCREEN_HEIGHT * 0.65,
  },
  content: {
    flex: 1,
    paddingHorizontal: getResponsivePadding(24),
    justifyContent: 'space-between',
    minHeight: isSmallDevice ? SCREEN_HEIGHT * 0.55 : SCREEN_HEIGHT * 0.6,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: getResponsiveGap(20),
    paddingHorizontal: getResponsivePadding(20),
  },
  title: {
    fontSize: getResponsiveFontSize(28),
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: getResponsiveGap(12),
    letterSpacing: -0.5,
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: getResponsiveFontSize(16),
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: getResponsiveFontSize(22),
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  form: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  inputContainer: {
    gap: getResponsiveGap(12),
  },
  sectionHeader: {
    marginVertical: 8,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.95)',
    marginBottom: 4,
    fontFamily: 'System',
  },
  buttonSection: {
    paddingTop: getResponsivePadding(24),
    paddingBottom: getResponsivePadding(20),
    marginTop: getResponsiveGap(16),
  },
  navigationButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  previousButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: getResponsivePadding(16),
    paddingHorizontal: getResponsivePadding(24),
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    minHeight: isSmallDevice ? 46 : 50,
    flex: 1,
    justifyContent: 'center',
  },
  previousButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginLeft: 8,
    fontFamily: 'System',
  },
  nextButtonContainer: {
    flex: 2,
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
  nextButtonText: {
    fontSize: getResponsiveFontSize(18),
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  buttonIcon: {
    marginLeft: 8,
  },
});

export default SignupStep1Screen;