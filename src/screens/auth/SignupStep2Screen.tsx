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

type SignupStep2NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'SignupStep2'>;

interface RouteParams {
  birthDate?: string;
  gender?: string;
  institution?: string;
  institutionType?: string;
  courseLoad?: string;
  year?: string;
  major?: string;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface PersonalizationOption {
  id: string;
  label: string;
  icon: string;
}

const SignupStep2Screen: React.FC = () => {
  const navigation = useNavigation<SignupStep2NavigationProp>();
  const route = useRoute();
  const signupData = (route.params as RouteParams) || {};
  const { theme } = useTheme();
  
  const [primaryConcerns, setPrimaryConcerns] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  
  const concernsOptions: PersonalizationOption[] = [
    { id: 'stress', label: 'Stress / Anxiety', icon: 'shield-outline' },
    { id: 'emotional-regulation', label: 'Emotional Regulation', icon: 'heart-outline' },
    { id: 'focus', label: 'Focus / Attention', icon: 'eye-outline' },
    { id: 'lovingkindness', label: 'Lovingkindness / Compassion', icon: 'flower-outline' },
    { id: 'relationships', label: 'Relationships / Connection', icon: 'people-outline' },
    { id: 'self-confidence', label: 'Self-Esteem / Confidence', icon: 'star-outline' },
    { id: 'purpose-meaning', label: 'Purpose / Meaning', icon: 'compass-outline' },
    { id: 'insight-wisdom', label: 'Insight / Wisdom', icon: 'bulb-outline' },
    { id: 'sleep', label: 'Sleep Issues', icon: 'moon-outline' },
    { id: 'academic', label: 'Academic Pressure', icon: 'book-outline' },
  ];
  
  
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
  
  const toggleConcern = (concernId: string) => {
    setPrimaryConcerns(prev => 
      prev.includes(concernId) 
        ? prev.filter(id => id !== concernId)
        : [...prev, concernId]
    );
  };
  
  
  const handleNext = async () => {
    // Basic validation
    if (primaryConcerns.length === 0) {
      // TODO: Show error message
      return;
    }

    setLoading(true);

    try {
      // Submit primary concerns to backend to advance profile completion step
      await authAPI.updatePrimaryConcerns(primaryConcerns);

      // Navigate to next step
      setLoading(false);
      navigation.navigate('AddressScreen', {
        ...signupData,
        primaryConcerns
      });
    } catch (error: any) {
      console.error('Primary concerns update error:', error);
      // Continue even if update fails to not block user
      setLoading(false);
      navigation.navigate('AddressScreen', {
        ...signupData,
        primaryConcerns
      });
    }
  };
  
  const handlePrevious = () => {
    navigation.goBack();
  };
  
  const renderMultiSelectItem = (option: PersonalizationOption, selectedIds: string[], onToggle: (id: string) => void) => {
    const isSelected = selectedIds.includes(option.id);
    
    return (
      <TouchableOpacity
        key={option.id}
        style={[
          styles.multiSelectItem,
          isSelected && styles.multiSelectItemSelected
        ]}
        onPress={() => onToggle(option.id)}
        activeOpacity={0.8}
      >
        <Icon
          name={option.icon}
          size={24}
          color={isSelected ? '#6366F1' : 'rgba(255, 255, 255, 0.8)'}
        />
        <Text style={[
          styles.multiSelectText,
          isSelected && styles.multiSelectTextSelected
        ]}>
          {option.label}
        </Text>
        {isSelected && (
          <Icon name="checkmark-circle" size={20} color="#6366F1" />
        )}
      </TouchableOpacity>
    );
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
                What areas would you like help with? 🤗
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
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }]
                }
              ]}
            >
              <View style={styles.titleSection}>
                <Text style={styles.title}>Your Wellness Focus</Text>
                <Text style={styles.subtitle}>
                  Select the areas where you'd like support. You can choose multiple options.
                </Text>
              </View>
              
              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  {/* Primary Concerns */}
                  <View style={styles.questionSection}>
                    <View style={styles.multiSelectGrid}>
                      {concernsOptions.map(option => renderMultiSelectItem(option, primaryConcerns, toggleConcern))}
                    </View>
                  </View>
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
                        disabled={loading}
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
    paddingVertical: 12,
  },
  inputContainer: {
    gap: getResponsiveGap(12),
  },
  questionSection: {
    marginBottom: 8,
  },
  questionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 12,
    fontFamily: 'System',
  },
  multiSelectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  multiSelectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    marginBottom: 8,
    width: '48%',
    minHeight: 44,
  },
  multiSelectItemSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderColor: '#6366F1',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  multiSelectText: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    marginLeft: 8,
    flex: 1,
    fontFamily: 'System',
    lineHeight: 18,
    flexWrap: 'wrap',
  },
  multiSelectTextSelected: {
    color: '#6366F1',
    fontWeight: '600',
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

export default SignupStep2Screen;