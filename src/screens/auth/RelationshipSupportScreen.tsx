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

type NavigationProp = NativeStackNavigationProp<AuthStackParamList, 'RelationshipSupport'>;
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const connectednessOptions = [
  { id: 'very-connected', label: 'Very connected', icon: 'people-outline' },
  { id: 'somewhat-connected', label: 'Somewhat connected', icon: 'person-add-outline' },
  { id: 'neutral', label: 'Neutral', icon: 'remove-circle-outline' },
  { id: 'somewhat-isolated', label: 'Somewhat isolated', icon: 'person-outline' },
  { id: 'very-isolated', label: 'Very isolated', icon: 'sad-outline' },
];

const satisfactionOptions = [
  { id: 'very-satisfied', label: 'Very satisfied' },
  { id: 'somewhat-satisfied', label: 'Somewhat satisfied' },
  { id: 'neutral', label: 'Neutral' },
  { id: 'somewhat-unsatisfied', label: 'Somewhat unsatisfied' },
  { id: 'very-unsatisfied', label: 'Very unsatisfied' },
];

const talkToSomeoneOptions = [
  { id: 'yes-always', label: 'Yes, always', icon: 'chatbubble-ellipses-outline' },
  { id: 'yes-sometimes', label: 'Yes, sometimes', icon: 'chatbubble-outline' },
  { id: 'not-really', label: 'Not really', icon: 'close-circle-outline' },
  { id: 'no', label: 'No, I don\'t', icon: 'alert-circle-outline' },
];

const RelationshipSupportScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [connectedness, setConnectedness] = useState('');
  const [relationshipSatisfaction, setRelationshipSatisfaction] = useState('');
  const [talkToSomeone, setTalkToSomeone] = useState('');
  const [closestPeople, setClosestPeople] = useState('');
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
    if (!connectedness) return;
    setLoading(true);
    try {
      await authAPI.updateOnboardingResponses({
        responses: [
          { questionId: 'connectedness', question: 'How connected do you currently feel to others?', answer: connectedness, category: 'relationship-support' },
          { questionId: 'relationship_satisfaction', question: 'How satisfied are you with your current relationships overall?', answer: relationshipSatisfaction || 'Not specified', category: 'relationship-support' },
          { questionId: 'talk_to_someone', question: 'Do you have someone you can talk to when things are difficult?', answer: talkToSomeone || 'Not specified', category: 'relationship-support' },
          { questionId: 'closest_people', question: 'There\'s a saying that you\'re the average of the 5 people you\'re closest to. Who are you closest with and how satisfied are you with your relationship with them?', answer: closestPeople || 'Not specified', category: 'relationship-support' },
        ],
        nextStep: 'goals-motivation',
      });
    } catch (error) {
      console.error('Failed to save relationship info:', error);
    }
    setLoading(false);
    navigation.navigate('GoalsMotivation');
  };

  const renderSingleSelect = (options: typeof connectednessOptions, selected: string, onSelect: (id: string) => void) => (
    <View style={styles.optionsContainer}>
      {options.map(option => (
        <TouchableOpacity key={option.id} style={[styles.optionItem, selected === option.id && styles.optionItemSelected]} onPress={() => onSelect(option.id)} activeOpacity={0.8}>
          {'icon' in option && <Icon name={(option as any).icon} size={18} color={selected === option.id ? '#6366F1' : 'rgba(255, 255, 255, 0.8)'} />}
          <Text style={[styles.optionText, selected === option.id && styles.optionTextSelected, !('icon' in option) && { marginLeft: 0 }]}>{option.label}</Text>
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
              <Text style={styles.speechText}>Relationships matter! {'\u{1F49C}'}</Text>
            </View>
          </Animated.View>
        </View>

        <KeyboardAvoidingView style={styles.keyboardAvoidingView} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
          <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
              <View style={styles.titleSection}>
                <Text style={styles.title}>Relationship & Support</Text>
                <Text style={styles.subtitle}>Your support network plays a key role in your wellbeing</Text>
              </View>

              <View style={styles.form}>
                <View style={styles.inputContainer}>
                  <Text style={styles.questionLabel}>How connected do you currently feel to others?</Text>
                  {renderSingleSelect(connectednessOptions, connectedness, setConnectedness)}

                  <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(14) }]}>How satisfied are you with your relationships?</Text>
                  {renderSingleSelect(satisfactionOptions, relationshipSatisfaction, setRelationshipSatisfaction)}

                  <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(14) }]}>Do you have someone to talk to when things are difficult?</Text>
                  {renderSingleSelect(talkToSomeoneOptions, talkToSomeone, setTalkToSomeone)}

                  <Text style={[styles.questionLabel, { marginTop: getResponsiveGap(14) }]}>Who are you closest with? How satisfied are you with those relationships?</Text>
                  <View style={styles.textAreaWrapper}>
                    <TextInput style={styles.textArea} placeholder="e.g., My best friend Sarah - very close, my mom - want to improve..." placeholderTextColor="rgba(255, 255, 255, 0.4)" value={closestPeople} onChangeText={setClosestPeople} multiline numberOfLines={3} textAlignVertical="top" />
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
                      <TouchableOpacity onPress={handleNext} style={styles.nextButton} activeOpacity={0.8} disabled={loading || !connectedness}>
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
  textArea: { fontSize: getResponsiveFontSize(14), color: '#ffffff', fontFamily: 'System', minHeight: 60, lineHeight: getResponsiveFontSize(20) },
  optionsContainer: { gap: 6 },
  optionItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', minHeight: 40 },
  optionItemSelected: { backgroundColor: 'rgba(255, 255, 255, 0.95)', borderColor: '#6366F1' },
  optionText: { fontSize: getResponsiveFontSize(13), fontWeight: '500', color: 'rgba(255, 255, 255, 0.8)', marginLeft: 10, flex: 1, fontFamily: 'System' },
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

export default RelationshipSupportScreen;
