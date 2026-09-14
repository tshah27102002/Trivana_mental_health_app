import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity,
  ScrollView, KeyboardAvoidingView, Platform, Animated, Easing,
  Dimensions, Image, TextInput,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { AuthStackParamList } from '../../types/navigation';
import { authAPI } from '../../services/api';
import { getResponsiveFontSize, getResponsivePadding, getResponsiveGap, isSmallDevice, isTablet } from '../../utils/responsive';

type NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'EatingHabits'>;
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const satisfactionOptions = [
  { id: 'very-satisfied', label: 'Very satisfied', icon: 'happy-outline' },
  { id: 'somewhat-satisfied', label: 'Somewhat satisfied', icon: 'thumbs-up-outline' },
  { id: 'neutral', label: 'Neutral', icon: 'remove-circle-outline' },
  { id: 'somewhat-unsatisfied', label: 'Somewhat unsatisfied', icon: 'sad-outline' },
  { id: 'very-unsatisfied', label: 'Very unsatisfied', icon: 'close-circle-outline' },
];

const feelingAfterEatingOptions = [
  { id: 'energized', label: 'Energized & satisfied', icon: 'flash-outline' },
  { id: 'comfortable', label: 'Comfortable', icon: 'checkmark-circle-outline' },
  { id: 'sluggish', label: 'Sluggish or heavy', icon: 'bed-outline' },
  { id: 'guilty', label: 'Guilty or anxious', icon: 'alert-circle-outline' },
  { id: 'varies', label: 'It varies a lot', icon: 'swap-horizontal-outline' },
];

const EatingHabitsScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [satisfaction, setSatisfaction] = useState('');
  const [feelingAfterEating, setFeelingAfterEating] = useState('');
  const [habitsToChange, setHabitsToChange] = useState('');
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

  const handleNext = async () => {
    if (!satisfaction) return;
    setLoading(true);
    try {
      await authAPI.updateOnboardingResponses({
        responses: [
          { questionId: 'eating_satisfaction', question: 'How satisfied are you with your eating habits?', answer: satisfaction, category: 'eating-habits' },
          { questionId: 'feeling_after_eating', question: 'How do you often feel after eating?', answer: feelingAfterEating || 'Not specified', category: 'eating-habits' },
          { questionId: 'eating_habits_to_change', question: 'Any eating habits you\'d want to change?', answer: habitsToChange || 'Not specified', category: 'eating-habits' },
        ],
        nextStep: 'happiness-pocket',
      });
    } catch (error) {
      console.error('Failed to save eating habits:', error);
    }
    setLoading(false);
    navigation.navigate('HappinessPocket');
  };

  const renderOption = (
    options: typeof satisfactionOptions,
    selected: string,
    onSelect: (id: string) => void
  ) => (
    <View style={styles.optionsContainer}>
      {options.map(option => (
        <TouchableOpacity
          key={option.id}
          style={[styles.optionItem, selected === option.id && styles.optionItemSelected]}
          onPress={() => onSelect(option.id)}
          activeOpacity={0.8}
        >
          <Icon name={option.icon} size={20} color={selected === option.id ? '#6366F1' : 'rgba(255, 255, 255, 0.8)'} />
          <Text style={[styles.optionText, selected === option.id && styles.optionTextSelected]}>{option.label}</Text>
          {selected === option.id && <Icon name="checkmark-circle" size={18} color="#6366F1" />}
        </TouchableOpacity>
      ))}
    </View>
  );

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
              <Text style={styles.speechText}>Let's talk about your eating habits! {'\u{1F34E}'}</Text>
            </View>
          </Animated.View>
        </View>

        <KeyboardAvoidingView style={styles.keyboardAvoidingView} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
          <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
              <View style={styles.titleSection}>
                <Text style={styles.title}>Eating Habits</Text>
                <Text style={styles.subtitle}>Your relationship with food affects your overall wellbeing</Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  <Text style={styles.questionLabel}>How satisfied are you with your eating habits?</Text>
                  {renderOption(satisfactionOptions, satisfaction, setSatisfaction)}

                  <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(16) }]}>How do you often feel after eating?</Text>
                  {renderOption(feelingAfterEatingOptions, feelingAfterEating, setFeelingAfterEating)}

                  <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(16) }]}>Any eating habits you'd want to change?</Text>
                  <View style={styles.textAreaWrapper}>
                    <TextInput
                      style={styles.textArea}
                      placeholder="e.g., eat more vegetables, less snacking..."
                      placeholderTextColor="rgba(255, 255, 255, 0.4)"
                      value={habitsToChange}
                      onChangeText={setHabitsToChange}
                      multiline
                      numberOfLines={2}
                      textAlignVertical="top"
                    />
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
                      <TouchableOpacity onPress={handleNext} style={styles.nextButton} activeOpacity={0.8} disabled={loading || !satisfaction}>
                        <Text style={styles.nextButtonText}>{loading ? 'Saving...' : 'Next'}</Text>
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
  speechBubble: { marginTop: getResponsiveGap(6), paddingHorizontal: getResponsivePadding(14), paddingVertical: getResponsivePadding(6), backgroundColor: 'rgba(255, 255, 255, 0.95)', borderRadius: 20, shadowColor: 'rgba(0, 0, 0, 0.1)', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4, maxWidth: SCREEN_WIDTH * 0.8 },
  speechText: { fontSize: getResponsiveFontSize(13), fontWeight: '500', color: '#6366F1', textAlign: 'center', lineHeight: getResponsiveFontSize(17), fontFamily: 'System' },
  keyboardAvoidingView: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: getResponsivePadding(60) },
  content: { flex: 1, paddingHorizontal: getResponsivePadding(24), justifyContent: 'space-between' },
  titleSection: { alignItems: 'center', marginBottom: getResponsiveGap(12), paddingHorizontal: getResponsivePadding(20) },
  title: { fontSize: getResponsiveFontSize(28), fontWeight: '900', color: '#ffffff', textAlign: 'center', marginBottom: getResponsiveGap(8), letterSpacing: -0.5, textShadowColor: 'rgba(255, 255, 255, 0.3)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8, fontFamily: 'System' },
  subtitle: { fontSize: getResponsiveFontSize(15), fontWeight: '500', color: 'rgba(255, 255, 255, 0.85)', textAlign: 'center', lineHeight: getResponsiveFontSize(20), letterSpacing: 0.2, fontFamily: 'System' },
  form: { flex: 1, paddingVertical: 4 },
  inputContainer: { gap: getResponsiveGap(6) },
  questionLabel: { fontSize: getResponsiveFontSize(14), fontWeight: '600', color: 'rgba(255, 255, 255, 0.95)', marginBottom: 6, fontFamily: 'System' },
  textAreaWrapper: { backgroundColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', padding: 12 },
  textArea: { fontSize: getResponsiveFontSize(14), color: '#ffffff', fontFamily: 'System', minHeight: 50, lineHeight: getResponsiveFontSize(20) },
  optionsContainer: { gap: 6 },
  optionItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', minHeight: 40 },
  optionItemSelected: { backgroundColor: 'rgba(255, 255, 255, 0.95)', borderColor: '#6366F1', shadowColor: '#6366F1', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  optionText: { fontSize: getResponsiveFontSize(13), fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', marginLeft: 10, flex: 1, fontFamily: 'System' },
  optionTextSelected: { color: '#6366F1', fontWeight: '600' },
  buttonSection: { paddingTop: getResponsivePadding(16), paddingBottom: getResponsivePadding(20), marginTop: getResponsiveGap(8) },
  navigationButtons: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  previousButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: getResponsivePadding(16), paddingHorizontal: getResponsivePadding(24), borderRadius: 28, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', minHeight: isSmallDevice ? 46 : 50, flex: 1, justifyContent: 'center' },
  previousButtonText: { fontSize: 16, fontWeight: '600', color: 'rgba(255, 255, 255, 0.9)', marginLeft: 8, fontFamily: 'System' },
  nextButtonContainer: { flex: 2 },
  nextButtonGradient: { borderRadius: 28, shadowColor: 'rgba(0, 0, 0, 0.2)', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 16, elevation: 8 },
  nextButton: { paddingVertical: getResponsivePadding(16), paddingHorizontal: getResponsivePadding(32), borderRadius: 28, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', minHeight: isSmallDevice ? 46 : 50 },
  nextButtonText: { fontSize: getResponsiveFontSize(18), fontWeight: '800', color: '#6366F1', letterSpacing: 0.5, fontFamily: 'System' },
  buttonIcon: { marginLeft: 8 },
});

export default EatingHabitsScreen;
