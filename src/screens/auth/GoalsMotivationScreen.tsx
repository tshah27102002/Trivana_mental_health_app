import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform, Animated, Easing,
  Dimensions, Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import { getResponsiveFontSize, getResponsivePadding, getResponsiveGap, isSmallDevice, isTablet } from '../../utils/responsive';

type NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'GoalsMotivation'>;
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const motivatorOptions = [
  { id: 'progress-tracking', label: 'Progress tracking', icon: 'trending-up-outline' },
  { id: 'encouragement-reward', label: 'Encouragement & reward', icon: 'trophy-outline' },
  { id: 'learning-insights', label: 'Learning insights', icon: 'bulb-outline' },
  { id: 'routine', label: 'Routine', icon: 'calendar-outline' },
  { id: 'daily-challenge', label: 'Daily challenge', icon: 'flame-outline' },
  { id: 'accountability', label: 'Accountability & support group', icon: 'people-outline' },
];

const selfCareCommitmentOptions = [
  { id: 'few-minutes', label: 'A few minutes', icon: 'time-outline' },
  { id: 'under-30min', label: 'Less than 30 min', icon: 'hourglass-outline' },
  { id: '30min-1h', label: '30 min - 1 hour', icon: 'timer-outline' },
  { id: '1-3h', label: '1 - 3 hours', icon: 'sunny-outline' },
  { id: '3h-plus', label: '3+ hours (main priority)', icon: 'star-outline' },
];

const GoalsMotivationScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [motivators, setMotivators] = useState<string[]>([]);
  const [selfCareCommitment, setSelfCareCommitment] = useState('');
  const [loading, setLoading] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, easing: Easing.out(Easing.ease), useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(300),
        Animated.parallel([
          Animated.timing(mascotOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.spring(mascotScale, { toValue: 1, tension: 50, friction: 7, useNativeDriver: true }),
        ]),
      ]),
    ]).start();
    const floatingAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: -8, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 8, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    setTimeout(() => floatingAnimation.start(), 1000);
    return () => floatingAnimation.stop();
  }, []);

  const toggleMotivator = (id: string) => {
    setMotivators(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);
  };

  const handleNext = async () => {
    if (!selfCareCommitment) return;
    setLoading(true);
    try {
      await authAPI.updateOnboardingResponses({
        responses: [
          { questionId: 'habit_motivators', question: 'What usually motivates you to build new habits?', answer: motivators, category: 'goals-motivation' },
          { questionId: 'self_care_commitment', question: 'As a starting point, how much time do you want to spend on self-care per day to try it out?', answer: selfCareCommitment, category: 'goals-motivation' },
        ],
        nextStep: 'completed',
      });
    } catch (error) {
      console.error('Failed to save goals motivation:', error);
    }
    setLoading(false);
    navigation.navigate('SignupStep5');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <LinearGradient colors={['#6366F1', '#8B5CF6', '#EC4899']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.backgroundShapes}>
        <View style={styles.shape1} /><View style={styles.shape2} /><View style={styles.shape3} />
      </View>

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.mascotSection}>
          <Animated.View style={[styles.mascotContainer, { opacity: mascotOpacity, transform: [{ scale: mascotScale }, { translateY: floatAnim }] }]}>
            <View style={styles.mascotGlow}>
              <Image source={require('../../assets/images/mascot.png')} style={styles.mascotImage} resizeMode="contain" />
            </View>
            <View style={styles.speechBubble}>
              <Text style={styles.speechText}>Almost there! Let's set your goals! {'\u{1F3AF}'}</Text>
            </View>
          </Animated.View>
        </View>

        <KeyboardAvoidingView style={styles.keyboardAvoidingView} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
          <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
              <View style={styles.titleSection}>
                <Text style={styles.title}>Goals & Motivation</Text>
                <Text style={styles.subtitle}>Understanding what drives you helps us keep you on track</Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  <Text style={styles.questionLabel}>What usually motivates you to build new habits?</Text>
                  <View style={styles.multiSelectGrid}>
                    {motivatorOptions.map(option => {
                      const isSelected = motivators.includes(option.id);
                      return (
                        <TouchableOpacity key={option.id} style={[styles.multiSelectItem, isSelected && styles.multiSelectItemSelected]} onPress={() => toggleMotivator(option.id)} activeOpacity={0.8}>
                          <Icon name={option.icon} size={20} color={isSelected ? '#6366F1' : 'rgba(255, 255, 255, 0.8)'} />
                          <Text style={[styles.multiSelectText, isSelected && styles.multiSelectTextSelected]}>{option.label}</Text>
                          {isSelected && <Icon name="checkmark-circle" size={16} color="#6366F1" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(20) }]}>How much time do you want to spend on self-care per day to try it out?</Text>
                  <View style={styles.optionsContainer}>
                    {selfCareCommitmentOptions.map(option => (
                      <TouchableOpacity key={option.id} style={[styles.optionItem, selfCareCommitment === option.id && styles.optionItemSelected]} onPress={() => setSelfCareCommitment(option.id)} activeOpacity={0.8}>
                        <Icon name={option.icon} size={20} color={selfCareCommitment === option.id ? '#6366F1' : 'rgba(255, 255, 255, 0.8)'} />
                        <Text style={[styles.optionText, selfCareCommitment === option.id && styles.optionTextSelected]}>{option.label}</Text>
                        {selfCareCommitment === option.id && <Icon name="checkmark-circle" size={18} color="#6366F1" />}
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              <View style={styles.buttonSection}>
                <View style={styles.navigationButtons}>
                  <TouchableOpacity onPress={() => navigation.goBack()} style={styles.previousButton} activeOpacity={0.8}>
                    <Icon name="arrow-back" size={20} color="rgba(255, 255, 255, 0.9)" />
                    <Text style={styles.previousButtonText}>Previous</Text>
                  </TouchableOpacity>
                  <View style={styles.nextButtonContainer}>
                    <LinearGradient colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.nextButtonGradient}>
                      <TouchableOpacity onPress={handleNext} style={styles.nextButton} activeOpacity={0.8} disabled={loading || !selfCareCommitment}>
                        <Text style={styles.nextButtonText}>{loading ? 'Saving...' : 'Finish'}</Text>
                        <Icon name="checkmark" size={20} color="#6366F1" style={styles.buttonIcon} />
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
  container: { flex: 1 },
  backgroundShapes: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
  shape1: { position: 'absolute', top: SCREEN_HEIGHT * 0.15, right: -70, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  shape2: { position: 'absolute', bottom: SCREEN_HEIGHT * 0.25, left: -60, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255, 255, 255, 0.06)' },
  shape3: { position: 'absolute', top: SCREEN_HEIGHT * 0.6, right: SCREEN_WIDTH * 0.1, width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255, 255, 255, 0.04)' },
  safeArea: { flex: 1, zIndex: 2 },
  mascotSection: { alignItems: 'center', paddingVertical: getResponsivePadding(8), marginTop: isSmallDevice ? 50 : (isTablet ? 80 : 65) },
  mascotContainer: { alignItems: 'center', justifyContent: 'center' },
  mascotGlow: { padding: 12, borderRadius: 60, backgroundColor: 'rgba(255, 255, 255, 0.1)', shadowColor: '#fff', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 10 },
  mascotImage: { width: isSmallDevice ? 55 : (isTablet ? 90 : 70), height: isSmallDevice ? 55 : (isTablet ? 90 : 70) },
  speechBubble: { marginTop: getResponsiveGap(6), paddingHorizontal: getResponsivePadding(14), paddingVertical: getResponsivePadding(6), backgroundColor: 'rgba(255, 255, 255, 0.95)', borderRadius: 20, maxWidth: SCREEN_WIDTH * 0.8 },
  speechText: { fontSize: getResponsiveFontSize(13), fontWeight: '500', color: '#6366F1', textAlign: 'center', lineHeight: getResponsiveFontSize(17), fontFamily: 'System' },
  keyboardAvoidingView: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: getResponsivePadding(60) },
  content: { flex: 1, paddingHorizontal: getResponsivePadding(24), justifyContent: 'space-between' },
  titleSection: { alignItems: 'center', marginBottom: getResponsiveGap(16), paddingHorizontal: getResponsivePadding(20) },
  title: { fontSize: getResponsiveFontSize(28), fontWeight: '900', color: '#ffffff', textAlign: 'center', marginBottom: getResponsiveGap(8), letterSpacing: -0.5, textShadowColor: 'rgba(255, 255, 255, 0.3)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8, fontFamily: 'System' },
  subtitle: { fontSize: getResponsiveFontSize(15), fontWeight: '500', color: 'rgba(255, 255, 255, 0.85)', textAlign: 'center', lineHeight: getResponsiveFontSize(20), fontFamily: 'System' },
  form: { flex: 1, paddingVertical: 8 },
  inputContainer: { gap: getResponsiveGap(6) },
  questionLabel: { fontSize: getResponsiveFontSize(15), fontWeight: '600', color: 'rgba(255, 255, 255, 0.95)', marginBottom: 8, fontFamily: 'System' },
  multiSelectGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  multiSelectItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', width: '48%', minHeight: 44 },
  multiSelectItemSelected: { backgroundColor: 'rgba(255, 255, 255, 0.95)', borderColor: '#6366F1', shadowColor: '#6366F1', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  multiSelectText: { fontSize: 13, fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', marginLeft: 8, flex: 1, fontFamily: 'System', lineHeight: 17 },
  multiSelectTextSelected: { color: '#6366F1', fontWeight: '600' },
  optionsContainer: { gap: 8 },
  optionItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', minHeight: 44 },
  optionItemSelected: { backgroundColor: 'rgba(255, 255, 255, 0.95)', borderColor: '#6366F1', shadowColor: '#6366F1', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  optionText: { fontSize: getResponsiveFontSize(14), fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', marginLeft: 10, flex: 1, fontFamily: 'System' },
  optionTextSelected: { color: '#6366F1', fontWeight: '600' },
  buttonSection: { paddingTop: getResponsivePadding(20), paddingBottom: getResponsivePadding(20), marginTop: getResponsiveGap(12) },
  navigationButtons: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  previousButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: getResponsivePadding(16), paddingHorizontal: getResponsivePadding(24), borderRadius: 28, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', minHeight: isSmallDevice ? 46 : 50, flex: 1, justifyContent: 'center' },
  previousButtonText: { fontSize: 16, fontWeight: '600', color: 'rgba(255, 255, 255, 0.9)', marginLeft: 8, fontFamily: 'System' },
  nextButtonContainer: { flex: 2 },
  nextButtonGradient: { borderRadius: 28, shadowColor: 'rgba(0, 0, 0, 0.2)', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 16, elevation: 8 },
  nextButton: { paddingVertical: getResponsivePadding(16), paddingHorizontal: getResponsivePadding(32), borderRadius: 28, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', minHeight: isSmallDevice ? 46 : 50 },
  nextButtonText: { fontSize: getResponsiveFontSize(18), fontWeight: '800', color: '#6366F1', letterSpacing: 0.5, fontFamily: 'System' },
  buttonIcon: { marginLeft: 8 },
});

export default GoalsMotivationScreen;
