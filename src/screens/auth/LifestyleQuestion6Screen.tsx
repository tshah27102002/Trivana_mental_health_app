/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Animated,
  Easing,
  Dimensions,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { AuthStackParamList } from '../../types/navigation';
import { getResponsiveFontSize, getResponsivePadding, getResponsiveGap, isSmallDevice, isTablet } from '../../utils/responsive';
import { authAPI } from '../../services/api';

type LifestyleQuestion6NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'LifestyleQuestion6'>;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface AnswerOption {
  id: string;
  label: string;
  value: number;
  icon: string;
}

const LifestyleQuestion6Screen: React.FC = () => {
  const navigation = useNavigation<LifestyleQuestion6NavigationProp>();
  const route = useRoute();
  const signupData = (route.params as any) || {};
  const { theme } = useTheme();
  
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  
  const answerOptions: AnswerOption[] = [
    {
      id: 'less-than-4',
      label: 'Less than 4 hours',
      value: 1,
      icon: 'alert-circle-outline'
    },
    {
      id: '4-5-hours',
      label: '4-5 hours',
      value: 3,
      icon: 'time-outline'
    },
    {
      id: '6-7-hours',
      label: '6-7 hours',
      value: 7,
      icon: 'moon-outline'
    },
    {
      id: '8-9-hours',
      label: '8-9 hours',
      value: 9,
      icon: 'checkmark-circle-outline'
    },
    {
      id: 'more-than-9',
      label: 'More than 9 hours',
      value: 6,
      icon: 'bed-outline'
    }
  ];

  useEffect(() => {
    startAnimations();
    startFloatingAnimation();
  }, []);

  const startAnimations = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.back(1.5)),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(300),
        Animated.parallel([
          Animated.timing(mascotScale, {
            toValue: 1,
            duration: 600,
            easing: Easing.out(Easing.back(1.5)),
            useNativeDriver: true,
          }),
          Animated.timing(mascotOpacity, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();
  };

  const startFloatingAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 10,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const getSelectedOption = () => {
    return answerOptions.find(option => option.id === selectedAnswer);
  };

  const submitLifestyleAssessment = async (finalData: any) => {
    try {
      console.log('Final data received:', JSON.stringify(finalData, null, 2));
      console.log('Lifestyle assessment from finalData:', finalData.lifestyleAssessment);
      
      // Check if all required fields are present
      const lifestyleData = finalData.lifestyleAssessment || {};
      const requiredFields = ['physicalExercise', 'phoneUsage', 'aloneTime', 'socializing', 'leisureTime', 'sleepHours'];
      const missingFields = requiredFields.filter(field => !lifestyleData[field]);
      
      if (missingFields.length > 0) {
        console.error('Missing lifestyle data fields:', missingFields);
        console.error('Available fields:', Object.keys(lifestyleData));
        throw new Error(`Missing lifestyle data: ${missingFields.join(', ')}`);
      }

      // Prepare the assessment data in the format expected by the backend
      const assessmentData = {
        responses: {
          physicalExercise: lifestyleData.physicalExercise,
          phoneUsage: lifestyleData.phoneUsage,
          aloneTime: lifestyleData.aloneTime,
          socializing: lifestyleData.socializing,
          leisureTime: lifestyleData.leisureTime,
          sleepHours: lifestyleData.sleepHours,
        },
        completionTime: Math.floor((Date.now() - (signupData.assessmentStartTime || Date.now())) / 1000)
      };

      console.log('Submitting lifestyle assessment:', JSON.stringify(assessmentData, null, 2));
      
      const response = await authAPI.submitLifestyleAssessment(assessmentData);
      
      if (response.success) {
        console.log('Assessment submitted successfully:', response.data);
        // Navigate to extended onboarding questions
        navigation.navigate('DailyRoutine');
      } else {
        throw new Error(response.message || 'Failed to submit assessment');
      }
    } catch (error) {
      console.error('Error submitting lifestyle assessment:', error);
      // Continue to next step even if assessment fails
      navigation.navigate('DailyRoutine');
    }
  };

  const handleAnswerSelect = async (answerId: string) => {
    setSelectedAnswer(answerId);
    setLoading(true);

    const selectedOpt = answerOptions.find(opt => opt.id === answerId);
    const updatedData = {
      ...signupData,
      lifestyleAssessment: {
        ...signupData.lifestyleAssessment,
        sleepHours: {
          answer: answerId,
          score: selectedOpt?.value || 1
        }
      }
    };

    // Auto-navigate to next question after selection and submit assessment
    setTimeout(async () => {
      await submitLifestyleAssessment(updatedData);
      setLoading(false);
    }, 500);
  };

  const handleBack = () => {
    navigation.goBack();
  };

  const renderAnswerOption = (option: AnswerOption) => {
    const isSelected = selectedAnswer === option.id;
    
    return (
      <TouchableOpacity
        key={option.id}
        style={[
          styles.answerOption,
          isSelected && styles.answerOptionSelected
        ]}
        onPress={() => handleAnswerSelect(option.id)}
        activeOpacity={0.8}
        disabled={loading}
      >
        <Icon
          name={option.icon}
          size={20}
          color={isSelected ? '#6366F1' : 'rgba(255, 255, 255, 0.8)'}
        />
        <Text style={[
          styles.answerText,
          isSelected && styles.answerTextSelected
        ]}>
          {option.label}
        </Text>
        {isSelected && (
          <Icon name="checkmark-circle" size={18} color="#6366F1" />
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
        {/* Back Button */}
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Icon name="arrow-back" size={24} color="rgba(255, 255, 255, 0.9)" />
        </TouchableOpacity>

        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={true}
            alwaysBounceVertical={true}
          >
            {/* Compact Mascot Section */}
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
                  Question 6 of 6 - Final question about sleep! 😴
                </Text>
              </View>
            </Animated.View>

            {/* Question Section */}
            <Animated.View
              style={[
                styles.questionSection,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }]
                }
              ]}
            >
              <Text style={styles.questionTitle}>
                How many hours per night did you sleep on average this past week?
              </Text>
              <Text style={styles.questionSubtitle}>
                Quality sleep is essential for well-being
              </Text>
            </Animated.View>

            {/* Answer Options */}
            <Animated.View
              style={[
                styles.answersContainer,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }]
                }
              ]}
            >
              {answerOptions.map(renderAnswerOption)}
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
    top: SCREEN_HEIGHT * 0.35,
    left: SCREEN_WIDTH * 0.7,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  safeArea: {
    flex: 1,
    zIndex: 2,
  },
  backButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 120,
  },
  mascotSection: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  mascotContainer: {
    alignItems: 'center',
    marginTop: 65,
    marginBottom: 20,
    paddingVertical: 10,
  },
  mascotGlow: {
    padding: 15,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 25,
    elevation: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  mascotImage: {
    width: 80,
    height: 80,
  },
  speechBubble: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    marginTop: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  speechText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    fontFamily: 'System',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  questionSection: {
    marginBottom: getResponsiveGap(16),
    alignItems: 'center',
  },
  progressContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  progressBar: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'System',
  },
  questionTitle: {
    fontSize: isSmallDevice ? 20 : 22,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: isSmallDevice ? 24 : 26,
    marginBottom: 8,
    fontFamily: 'System',
    paddingHorizontal: 10,
  },
  questionSubtitle: {
    fontSize: isSmallDevice ? 12 : 13,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    lineHeight: isSmallDevice ? 16 : 18,
    fontFamily: 'System',
    paddingHorizontal: 10,
  },
  answersContainer: {
    gap: 10,
    marginTop: 16,
    marginBottom: 20,
  },
  answerOption: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  answerOptionSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderColor: '#FFFFFF',
    shadowColor: 'rgba(255, 255, 255, 0.3)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  answerText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginLeft: 12,
    fontFamily: 'System',
  },
  answerTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});

export default LifestyleQuestion6Screen;