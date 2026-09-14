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
  Alert
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme, useAuth } from '../../contexts';
import { SafeScreen, LoadingScreen } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import SafePermissionService from '../../services/safePermissionService';

type SignupStep5NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'SignupStep5'>;

interface RouteParams {
  // All collected signup data
  birthDate?: string;
  gender?: string;
  institution?: string;
  institutionType?: string;
  courseLoad?: string;
  year?: string;
  major?: string;
  primaryConcerns?: string[];
  stressLevel?: string;
  supportType?: string;
  stressQ1?: string;
  stressQ2?: string;
  stressQ3?: string;
  stressQ4?: string;
  stressQ5?: string;
  lifestyleAnswer?: string;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SignupStep5Screen: React.FC = () => {
  const navigation = useNavigation<SignupStep5NavigationProp>();
  const route = useRoute();
  const signupData = (route.params as RouteParams) || {};
  const { theme } = useTheme();
  const { setUser } = useAuth();
  
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  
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
  
  const handleComplete = async () => {
    setLoading(true);

    try {
      // Note: All data has already been submitted by individual screens during signup flow:
      // - Birthdate & GenderScreen → updatePersonalInfo (birthDate, gender)
      // - SignupStep1 → updateAcademicInfo (institution, major, year)
      // - PhoneNumberScreen → updatePersonalInfo (phoneNumber)
      // - SignupStep2 → updatePrimaryConcerns (primaryConcerns)
      // - AddressScreen → updateAddress (address)
      // - LifestyleQuestion6 → submitLifestyleAssessment (all 6 lifestyle questions)

      // Only thing left is to mark profile as completed by updating communication preferences
      // This will set profileCompletionStep = 'completed' and profileCompletedAt
      await authAPI.updateCommunicationPreferences({
        communicationStyle: 'friendly',
        notificationFrequency: 'daily'
      });

      // Get updated user data to ensure session persistence
      try {
        const userResponse = await authAPI.getCurrentUser();
        if (userResponse.success) {
          setUser(userResponse.data.user);
        }
      } catch (error) {
        console.warn('Failed to get updated user data:', error);
      }

      // Now that signup is complete, request permissions and initialize services
      await initializePostSignupServices();

      // Show beautiful loading screen instead of popup
      setShowSuccess(true);

    } catch (error: any) {
      console.error('Profile completion error:', error);
      Alert.alert(
        'Setup Error',
        error.response?.data?.message || 'Failed to complete your profile. Please try again.',
        [{ text: 'OK' }]
      );
      setLoading(false);
    }
  };

  const initializePostSignupServices = async () => {
    try {
      console.log('🚀 Initializing post-signup services...');

      // Request initial permissions but don't block on failure
      // User will see full permission setup screen on first main screen access
      const permissionTypes = ['location', 'activity', 'microphone', 'storage'];
      const permissionResults = await SafePermissionService.requestMultiplePermissions(
        permissionTypes,
        true // Show rationale
      );

      console.log('📊 Initial permission results:', permissionResults);
      console.log('ℹ️  Full permission setup will be shown on first app access');

    } catch (error) {
      console.warn('⚠️  Initial permission request failed, will prompt later:', error);
      // Don't block signup - permissions will be requested via modal later
    }
  };

  const handleLoadingComplete = () => {
    // Navigate to main app with Profile tab active for demo
    navigation.reset({
      index: 0,
      routes: [{ 
        name: 'Main' as any,
        state: {
          routes: [
            { name: 'Dashboard' },
            { name: 'Progress' },
            { name: 'Resources' },
            { name: 'Profile' }
          ],
          index: 3 // Start with Profile tab active (index 3)
        }
      }],
    });
  };
  
  const handlePrevious = () => {
    navigation.goBack();
  };

  // Show loading screen after successful completion
  if (showSuccess) {
    return (
      <LoadingScreen
        title="Welcome to Trivana! 🎉"
        subtitle="Your wellness journey is ready to begin! Vana is excited to support you every step of the way."
        onComplete={handleLoadingComplete}
        duration={4000}
      />
    );
  }

  return (
    <View style={styles.container}>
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
                  transform: [{ translateY: slideAnim }]
                }
              ]}
            >
              <View style={styles.titleSection}>
                <Icon name="checkmark-circle" size={60} color="rgba(255, 255, 255, 0.9)" />
                <Text style={styles.title}>You're All Set!</Text>
                <Text style={styles.subtitle}>
                  Ready to begin your wellness journey!
                </Text>
              </View>
              
              <View style={styles.buttonSection}>
                <View style={styles.submitButtonContainer}>
                  <LinearGradient
                    colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.submitButtonGradient}
                  >
                    <TouchableOpacity
                      onPress={handleComplete}
                      style={styles.submitButton}
                      activeOpacity={0.8}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Icon name="sync" size={20} color="#6366F1" style={styles.loadingIcon} />
                          <Text style={styles.submitButtonText}>Setting up your profile...</Text>
                        </>
                      ) : (
                        <>
                          <Text style={styles.submitButtonText}>Begin My Wellness Journey</Text>
                          <Icon name="arrow-forward" size={20} color="#6366F1" style={styles.buttonIcon} />
                        </>
                      )}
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
    bottom: SCREEN_HEIGHT * 0.25,
    left: -60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  shape3: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.6,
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
    paddingVertical: 8,
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotGlow: {
    padding: 12,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  mascotImage: {
    width: 70,
    height: 70,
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
    justifyContent: 'space-between',
  },
  titleSection: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginTop: 12,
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
    lineHeight: 22,
    letterSpacing: 0.2,
    fontFamily: 'System',
  },
  buttonSection: {
    paddingTop: 32,
    paddingBottom: 20,
  },
  submitButtonContainer: {
    marginBottom: 8,
  },
  submitButtonGradient: {
    borderRadius: 30,
    shadowColor: 'rgba(0, 0, 0, 0.3)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  submitButton: {
    paddingVertical: 18,
    paddingHorizontal: 32,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minHeight: 56,
  },
  submitButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    fontFamily: 'System',
  },
  buttonIcon: {
    marginLeft: 8,
  },
  loadingIcon: {
    marginRight: 8,
  },
});

export default SignupStep5Screen;