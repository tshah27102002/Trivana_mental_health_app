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

type NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'PersonalJoy'>;
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const practiceOptions = [
  { id: 'meditation', label: 'Meditation', icon: 'flower-outline' },
  { id: 'journaling', label: 'Journaling', icon: 'book-outline' },
  { id: 'therapy', label: 'Therapy / Counseling', icon: 'chatbubbles-outline' },
  { id: 'breathing', label: 'Breathing exercises', icon: 'cloud-outline' },
  { id: 'exercise', label: 'Exercise / Movement', icon: 'fitness-outline' },
  { id: 'mindfulness', label: 'Mindfulness', icon: 'eye-outline' },
  { id: 'yoga', label: 'Yoga', icon: 'body-outline' },
  { id: 'none', label: 'None yet', icon: 'add-circle-outline' },
];

const usefulnessOptions = [
  { id: 'very-helpful', label: 'Very helpful' },
  { id: 'somewhat-helpful', label: 'Somewhat helpful' },
  { id: 'not-sure', label: 'Not sure yet' },
  { id: 'not-helpful', label: 'Not very helpful' },
];

const PersonalJoyScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [favoriteArtists, setFavoriteArtists] = useState('');
  const [smallHappyThings, setSmallHappyThings] = useState('');
  const [currentPractices, setCurrentPractices] = useState<string[]>([]);
  const [practiceUsefulness, setPracticeUsefulness] = useState('');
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

  const togglePractice = (id: string) => {
    if (id === 'none') {
      setCurrentPractices(['none']);
    } else {
      setCurrentPractices(prev => {
        const filtered = prev.filter(p => p !== 'none');
        return filtered.includes(id) ? filtered.filter(p => p !== id) : [...filtered, id];
      });
    }
  };

  const handleNext = async () => {
    setLoading(true);
    try {
      await authAPI.updateOnboardingResponses({
        responses: [
          { questionId: 'favorite_artists', question: 'Do you have any favorite artists, role models, or authors?', answer: favoriteArtists || 'Not specified', category: 'personal-joy' },
          { questionId: 'small_happy_things', question: 'What small things usually make you happy? (pets, nature, music, art, helping others, etc.)', answer: smallHappyThings || 'Not specified', category: 'personal-joy' },
          { questionId: 'current_mental_health_practices', question: 'Any mental health practices you are already doing?', answer: currentPractices, category: 'mental-health-practices' },
          { questionId: 'practice_usefulness', question: 'How useful are your current mental health practices?', answer: practiceUsefulness || 'Not specified', category: 'mental-health-practices' },
        ],
        nextStep: 'relationship-support',
      });
    } catch (error) {
      console.error('Failed to save personal joy:', error);
    }
    setLoading(false);
    navigation.navigate('RelationshipSupport');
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
              <Text style={styles.speechText}>Tell me about your joys! {'\u{2728}'}</Text>
            </View>
          </Animated.View>
        </View>

        <KeyboardAvoidingView style={styles.keyboardAvoidingView} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
          <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
              <View style={styles.titleSection}>
                <Text style={styles.title}>Personal Joy & Practices</Text>
                <Text style={styles.subtitle}>Understanding what uplifts you helps us personalize your experience</Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  <Text style={styles.questionLabel}>Favorite artists, role models, or authors?</Text>
                  <View style={styles.textAreaWrapper}>
                    <TextInput style={styles.textArea} placeholder="e.g., Taylor Swift, Marcus Aurelius, Hayao Miyazaki..." placeholderTextColor="rgba(255, 255, 255, 0.4)" value={favoriteArtists} onChangeText={setFavoriteArtists} multiline numberOfLines={2} textAlignVertical="top" />
                  </View>

                  <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(12) }]}>What small things usually make you happy?</Text>
                  <View style={styles.textAreaWrapper}>
                    <TextInput style={styles.textArea} placeholder="e.g., pets, sunsets, cooking, helping others..." placeholderTextColor="rgba(255, 255, 255, 0.4)" value={smallHappyThings} onChangeText={setSmallHappyThings} multiline numberOfLines={2} textAlignVertical="top" />
                  </View>

                  <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(12) }]}>Mental health practices you already do?</Text>
                  <View style={styles.multiSelectGrid}>
                    {practiceOptions.map(option => {
                      const isSelected = currentPractices.includes(option.id);
                      return (
                        <TouchableOpacity key={option.id} style={[styles.multiSelectItem, isSelected && styles.multiSelectItemSelected]} onPress={() => togglePractice(option.id)} activeOpacity={0.8}>
                          <Icon name={option.icon} size={18} color={isSelected ? '#6366F1' : 'rgba(255, 255, 255, 0.8)'} />
                          <Text style={[styles.multiSelectText, isSelected && styles.multiSelectTextSelected]}>{option.label}</Text>
                          {isSelected && <Icon name="checkmark-circle" size={16} color="#6366F1" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {currentPractices.length > 0 && !currentPractices.includes('none') && (
                    <>
                      <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(12) }]}>How useful are they?</Text>
                      <View style={styles.optionsContainer}>
                        {usefulnessOptions.map(option => (
                          <TouchableOpacity key={option.id} style={[styles.optionItem, practiceUsefulness === option.id && styles.optionItemSelected]} onPress={() => setPracticeUsefulness(option.id)} activeOpacity={0.8}>
                            <Text style={[styles.optionText, practiceUsefulness === option.id && styles.optionTextSelected]}>{option.label}</Text>
                            {practiceUsefulness === option.id && <Icon name="checkmark-circle" size={18} color="#6366F1" />}
                          </TouchableOpacity>
                        ))}
                      </View>
                    </>
                  )}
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
                      <TouchableOpacity onPress={handleNext} style={styles.nextButton} activeOpacity={0.8} disabled={loading}>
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
  mascotSection: { alignItems: 'center', paddingVertical: getResponsivePadding(6), marginTop: isSmallDevice ? 45 : (isTablet ? 70 : 58) },
  mascotContainer: { alignItems: 'center', justifyContent: 'center' },
  mascotGlow: { padding: 10, borderRadius: 60, backgroundColor: 'rgba(255, 255, 255, 0.1)', shadowColor: '#fff', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 10 },
  mascotImage: { width: isSmallDevice ? 50 : (isTablet ? 85 : 65), height: isSmallDevice ? 50 : (isTablet ? 85 : 65) },
  speechBubble: { marginTop: getResponsiveGap(6), paddingHorizontal: getResponsivePadding(14), paddingVertical: getResponsivePadding(6), backgroundColor: 'rgba(255, 255, 255, 0.95)', borderRadius: 20, maxWidth: SCREEN_WIDTH * 0.8 },
  speechText: { fontSize: getResponsiveFontSize(13), fontWeight: '500', color: '#6366F1', textAlign: 'center', lineHeight: getResponsiveFontSize(17), fontFamily: 'System' },
  keyboardAvoidingView: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: getResponsivePadding(60) },
  content: { flex: 1, paddingHorizontal: getResponsivePadding(24), justifyContent: 'space-between' },
  titleSection: { alignItems: 'center', marginBottom: getResponsiveGap(10), paddingHorizontal: getResponsivePadding(20) },
  title: { fontSize: getResponsiveFontSize(26), fontWeight: '900', color: '#ffffff', textAlign: 'center', marginBottom: getResponsiveGap(6), letterSpacing: -0.5, textShadowColor: 'rgba(255, 255, 255, 0.3)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8, fontFamily: 'System' },
  subtitle: { fontSize: getResponsiveFontSize(14), fontWeight: '500', color: 'rgba(255, 255, 255, 0.85)', textAlign: 'center', lineHeight: getResponsiveFontSize(19), fontFamily: 'System' },
  form: { flex: 1, paddingVertical: 4 },
  inputContainer: { gap: getResponsiveGap(4) },
  questionLabel: { fontSize: getResponsiveFontSize(14), fontWeight: '600', color: 'rgba(255, 255, 255, 0.95)', marginBottom: 6, fontFamily: 'System' },
  textAreaWrapper: { backgroundColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', padding: 12 },
  textArea: { fontSize: getResponsiveFontSize(14), color: '#ffffff', fontFamily: 'System', minHeight: 45, lineHeight: getResponsiveFontSize(20) },
  multiSelectGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' },
  multiSelectItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 9, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', width: '48%', minHeight: 38 },
  multiSelectItemSelected: { backgroundColor: 'rgba(255, 255, 255, 0.95)', borderColor: '#6366F1' },
  multiSelectText: { fontSize: 12, fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', marginLeft: 6, flex: 1, fontFamily: 'System', lineHeight: 16 },
  multiSelectTextSelected: { color: '#6366F1', fontWeight: '600' },
  optionsContainer: { gap: 6 },
  optionItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', minHeight: 40 },
  optionItemSelected: { backgroundColor: 'rgba(255, 255, 255, 0.95)', borderColor: '#6366F1' },
  optionText: { fontSize: getResponsiveFontSize(13), fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', flex: 1, fontFamily: 'System' },
  optionTextSelected: { color: '#6366F1', fontWeight: '600' },
  buttonSection: { paddingTop: getResponsivePadding(14), paddingBottom: getResponsivePadding(20), marginTop: getResponsiveGap(8) },
  navigationButtons: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  previousButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: getResponsivePadding(16), paddingHorizontal: getResponsivePadding(24), borderRadius: 28, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', minHeight: isSmallDevice ? 46 : 50, flex: 1, justifyContent: 'center' },
  previousButtonText: { fontSize: 16, fontWeight: '600', color: 'rgba(255, 255, 255, 0.9)', marginLeft: 8, fontFamily: 'System' },
  nextButtonContainer: { flex: 2 },
  nextButtonGradient: { borderRadius: 28, shadowColor: 'rgba(0, 0, 0, 0.2)', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 16, elevation: 8 },
  nextButton: { paddingVertical: getResponsivePadding(16), paddingHorizontal: getResponsivePadding(32), borderRadius: 28, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', minHeight: isSmallDevice ? 46 : 50 },
  nextButtonText: { fontSize: getResponsiveFontSize(18), fontWeight: '800', color: '#6366F1', letterSpacing: 0.5, fontFamily: 'System' },
  buttonIcon: { marginLeft: 8 },
});

export default PersonalJoyScreen;
