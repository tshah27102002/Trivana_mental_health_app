import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toastService } from '../../services/toastService';
import SimpleSpeechInput from '../../components/speech/SimpleSpeechInput';

const { width } = Dimensions.get('window');

const SimpleJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  
  console.log('📝 SimpleJournalScreen - Clean & Focused');

  const [entry, setEntry] = useState({
    title: '',
    content: '',
    mood: undefined,
    gratitude: '',
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [wordCount, setWordCount] = useState(0);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  const moodEmojis = [
    { emoji: '😔', label: 'Sad', value: 1 },
    { emoji: '😐', label: 'Okay', value: 2 },
    { emoji: '🙂', label: 'Good', value: 3 },
    { emoji: '😊', label: 'Happy', value: 4 },
    { emoji: '😄', label: 'Great', value: 5 },
  ];

  const updateContent = (content: string) => {
    setEntry(prev => ({ ...prev, content }));
    const words = content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  };

  const handleSave = async () => {
    if (!entry.title.trim() && !entry.content.trim()) {
      toastService.show({
        title: 'Empty Entry',
        message: 'Please write something before saving.',
        type: 'warning',
        vibrate: true
      });
      return;
    }

    setIsLoading(true);
    try {
      const journalEntry = {
        id: Date.now().toString(),
        title: entry.title.trim() || 'Simple Entry',
        content: entry.content.trim(),
        type: 'simple',
        mood: entry.mood,
        energy: undefined,
        tags: ['Simple Journal'],
        gratitude: entry.gratitude ? [entry.gratitude] : [],
        weather: undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        wordCount: wordCount,
      };

      const existingEntries = await AsyncStorage.getItem('journalEntries');
      const entries = existingEntries ? JSON.parse(existingEntries) : [];
      entries.unshift(journalEntry);
      await AsyncStorage.setItem('journalEntries', JSON.stringify(entries));

      toastService.show({
        title: '📝 Entry Saved!',
        message: 'Your simple journal entry has been saved successfully.',
        type: 'success',
        vibrate: true
      });
      setTimeout(() => navigation.goBack(), 1500);
    } catch (error) {
      toastService.show({
        title: 'Error',
        message: 'Failed to save entry. Please try again.',
        type: 'error',
        vibrate: true
      });
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEntry({
      title: '',
      content: '',
      mood: undefined,
      gratitude: '',
    });
    setWordCount(0);
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor="#3B82F6" />
      
      <LinearGradient
        colors={['#3B82F6', '#1D4ED8']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <Animated.View style={[styles.headerContent, { opacity: fadeAnim }]}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>📝 Simple Journal</Text>
            <Text style={styles.headerSubtitle}>Clean & Focused Writing</Text>
          </View>

          <View style={styles.headerRight}>
            <Text style={styles.wordCountText}>{wordCount} words</Text>
          </View>
        </Animated.View>
      </LinearGradient>

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <ScrollView 
          style={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>📖 Entry Title</Text>
            <SimpleSpeechInput
              value={entry.title}
              onChangeText={(text) => setEntry(prev => ({ ...prev, title: text }))}
              placeholder="What happened today?"
              multiline={false}
              style={styles.titleInput}
            />
          </View>

          {/* Content */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>✍️ Your Story</Text>
            <SimpleSpeechInput
              value={entry.content}
              onChangeText={updateContent}
              placeholder="Write about your day, thoughts, or experiences. Keep it simple and honest..."
              multiline={true}
              style={styles.contentInput}
            />
          </View>

          {/* Mood */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>😊 How do you feel?</Text>
            <View style={styles.moodContainer}>
              {moodEmojis.map((mood) => (
                <TouchableOpacity
                  key={mood.value}
                  style={[
                    styles.moodButton,
                    entry.mood === mood.value && styles.selectedMood
                  ]}
                  onPress={() => setEntry(prev => ({ ...prev, mood: mood.value }))}
                >
                  <Text style={styles.moodEmoji}>{mood.emoji}</Text>
                  <Text style={styles.moodLabel}>{mood.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Gratitude */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>🙏 One thing I'm grateful for</Text>
            <TextInput
              style={styles.gratitudeInput}
              placeholder="Something good that happened today..."
              placeholderTextColor="#94A3B8"
              value={entry.gratitude}
              onChangeText={(text) => setEntry(prev => ({ ...prev, gratitude: text }))}
              maxLength={150}
            />
          </View>

          <View style={styles.bottomSpacing} />
        </ScrollView>
      </Animated.View>

      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.saveButton, isLoading && styles.disabledButton]}
          onPress={handleSave}
          disabled={isLoading}
        >
          <LinearGradient
            colors={['#3B82F6', '#1D4ED8']}
            style={styles.saveButtonGradient}
          >
            <Text style={styles.saveButtonText}>
              {isLoading ? 'Saving...' : '📝 Save Entry'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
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
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  wordCountText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  },
  content: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 8,
  },
  titleInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    fontWeight: '500',
    color: '#1E293B',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  contentInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    minHeight: 150,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  moodContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  moodButton: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    flex: 1,
    marginHorizontal: 2,
  },
  selectedMood: {
    backgroundColor: '#EBF4FF',
  },
  moodEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  moodLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  gratitudeInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#374151',
    lineHeight: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  bottomSpacing: {
    height: 100,
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  saveButton: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  disabledButton: {
    opacity: 0.7,
  },
  saveButtonGradient: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default SimpleJournalScreen;