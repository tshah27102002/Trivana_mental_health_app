import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  Platform,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');

const TestJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  
  const [entry, setEntry] = useState({
    title: '',
    content: '',
    mood: undefined as number | undefined,
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  const moodEmojis = [
    { emoji: '😢', label: 'Terrible', value: 1, color: '#EF4444' },
    { emoji: '😔', label: 'Bad', value: 2, color: '#F97316' },
    { emoji: '😐', label: 'Okay', value: 3, color: '#EAB308' },
    { emoji: '🙂', label: 'Good', value: 4, color: '#84CC16' },
    { emoji: '😊', label: 'Great', value: 5, color: '#22C55E' },
    { emoji: '😄', label: 'Amazing', value: 6, color: '#06B6D4' },
    { emoji: '🤩', label: 'Fantastic', value: 7, color: '#3B82F6' },
    { emoji: '😍', label: 'Incredible', value: 8, color: '#8B5CF6' },
    { emoji: '🥳', label: 'Outstanding', value: 9, color: '#EC4899' },
    { emoji: '⭐', label: 'Perfect', value: 10, color: '#F59E0B' },
  ];

  useEffect(() => {
    // Entrance animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const updateContent = (text: string) => {
    setEntry(prev => ({ ...prev, content: text }));
    const words = text.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  };

  const handleSave = async () => {
    if (!entry.title.trim() && !entry.content.trim()) {
      Alert.alert('Empty Entry', 'Please add some content before saving.');
      return;
    }

    setIsLoading(true);
    try {
      const existingEntries = await AsyncStorage.getItem('journalEntries');
      const entries = existingEntries ? JSON.parse(existingEntries) : [];

      const journalEntry = {
        id: Date.now().toString(),
        title: entry.title.trim() || 'Test Journal Entry',
        content: entry.content.trim(),
        type: 'test',
        mood: entry.mood,
        energy: undefined,
        tags: ['Test', 'New Theme'],
        gratitude: [],
        weather: undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        wordCount: wordCount,
        isFavorite: false,
      };

      entries.unshift(journalEntry);
      await AsyncStorage.setItem('journalEntries', JSON.stringify(entries));

      Alert.alert(
        '🎨 Test Entry Saved!',
        'Your test journal entry with the app theme has been saved successfully.',
        [
          { text: 'Create Another', onPress: resetForm },
          { text: 'Back to Journal', onPress: () => navigation.goBack() },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save test entry');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEntry({
      title: '',
      content: '',
      mood: undefined,
    });
    setWordCount(0);
  };

  return (
    <SpeechProvider>
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor="#6366F1" />
      
      {/* App Theme Gradient Background */}
      <LinearGradient
        colors={[
          '#6366F1', // Modern indigo
          '#8B5CF6', // Vibrant purple  
          '#EC4899', // Bright pink
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
      >
        {/* Animated background shapes */}
        <View style={styles.backgroundShapes}>
          <View style={styles.shape1} />
          <View style={styles.shape2} />
          <View style={styles.shape3} />
        </View>

        <Animated.View style={[styles.headerContent, { opacity: fadeAnim, paddingTop: 8 }]}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>🎨 Test Journal</Text>
            <Text style={styles.headerSubtitle}>App Theme Design</Text>
          </View>

          <View style={styles.headerRight}>
            <Text style={styles.wordCountText}>{wordCount} words</Text>
          </View>
        </Animated.View>
      </LinearGradient>

      <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
        <ScrollView 
          style={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title Section */}
          <Animated.View style={[styles.section, { transform: [{ scale: scaleAnim }] }]}>
            <View style={styles.inputContainer}>
              <Text style={styles.sectionLabel}>✨ Title</Text>
              <AdvancedSpeechInput
                style={styles.titleInput}
                placeholder="What's today's story about?"
                placeholderTextColor="#A78BFA"
                value={entry.title}
                onChangeText={(text) => setEntry(prev => ({ ...prev, title: text }))}
                maxLength={100}
                inputId="test-title"
              />
            </View>
          </Animated.View>

          {/* Content Section */}
          <Animated.View style={[styles.section, { transform: [{ scale: scaleAnim }] }]}>
            <View style={styles.inputContainer}>
              <Text style={styles.sectionLabel}>📝 Your Thoughts</Text>
              <AdvancedSpeechInput
                style={styles.contentInput}
                placeholder="Share your thoughts, feelings, and experiences..."
                placeholderTextColor="#A78BFA"
                value={entry.content}
                onChangeText={updateContent}
                multiline
                inputId="test-content"
                textAlignVertical="top"
              />
            </View>
          </Animated.View>

          {/* Mood Section */}
          <Animated.View style={[styles.section, { transform: [{ scale: scaleAnim }] }]}>
            <View style={styles.moodContainer}>
              <Text style={styles.sectionLabel}>😊 How are you feeling?</Text>
              <View style={styles.moodGrid}>
                {moodEmojis.map((mood) => (
                  <TouchableOpacity
                    key={mood.value}
                    style={[
                      styles.moodItem,
                      entry.mood === mood.value && [styles.selectedMoodItem, { borderColor: mood.color }]
                    ]}
                    onPress={() => setEntry(prev => ({ ...prev, mood: mood.value }))}
                  >
                    <Text style={styles.moodEmoji}>{mood.emoji}</Text>
                    <Text style={styles.moodLabel}>{mood.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </Animated.View>

          <View style={styles.bottomSpacing} />
        </ScrollView>
      </Animated.View>

      {/* Save Button */}
      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.saveButton, isLoading && styles.disabledButton]}
          onPress={handleSave}
          disabled={isLoading}
        >
          <LinearGradient
            colors={isLoading ? ['#94A3B8', '#64748B'] : ['#6366F1', '#8B5CF6', '#EC4899']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.saveButtonGradient}
          >
            <Text style={styles.saveButtonText}>
              {isLoading ? 'Saving...' : '🎨 Save Test Entry'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
    </SpeechProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    position: 'relative',
    overflow: 'hidden',
  },
  backgroundShapes: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  shape1: {
    position: 'absolute',
    top: -50,
    right: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  shape2: {
    position: 'absolute',
    top: 60,
    left: -40,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  shape3: {
    position: 'absolute',
    bottom: -20,
    right: 50,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  backButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  wordCountText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    fontWeight: '500',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  content: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  section: {
    marginBottom: 24,
  },
  inputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.1)',
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6366F1',
    marginBottom: 12,
  },
  titleInput: {
    fontSize: 18,
    fontWeight: '500',
    color: '#1E293B',
    padding: 0,
    minHeight: 24,
  },
  contentInput: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    minHeight: 120,
    padding: 0,
  },
  moodContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#EC4899',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(236, 72, 153, 0.1)',
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  moodItem: {
    width: (width - 80) / 5 - 8,
    aspectRatio: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  selectedMoodItem: {
    backgroundColor: '#FEF7FF',
    borderWidth: 2,
    transform: [{ scale: 1.05 }],
  },
  moodEmoji: {
    fontSize: 20,
    marginBottom: 4,
  },
  moodLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '500',
    textAlign: 'center',
  },
  bottomSpacing: {
    height: 120,
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(99, 102, 241, 0.1)',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  disabledButton: {
    opacity: 0.7,
  },
  saveButtonGradient: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});

export default TestJournalScreen;