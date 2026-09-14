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
  Alert,
  KeyboardAvoidingView,
  ActivityIndicator,
  Vibration,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';

const { width } = Dimensions.get('window');

interface JournalEntry {
  id?: string;
  title: string;
  content: string;
  mood?: number;
  tags: string[];
  gratitude?: string;
  createdAt: Date;
  updatedAt: Date;
}

const UltraModernJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  
  console.log('🚀 UltraModernJournalScreen MOUNTED');

  // State Management
  const [entry, setEntry] = useState<JournalEntry>({
    title: '',
    content: '',
    mood: undefined,
    tags: [],
    gratitude: '',
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [wordCount, setWordCount] = useState(0);
  const [expandedSections, setExpandedSections] = useState({
    mood: false,
    tags: false,
    gratitude: false,
  });

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const saveIndicatorAnim = useRef(new Animated.Value(0)).current;

  // Auto-save timer
  const autoSaveTimer = useRef<NodeJS.Timeout>();

  useEffect(() => {
    // Entrance animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    return () => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current);
      }
    };
  }, []);

  // Auto-save functionality
  const triggerAutoSave = () => {
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }
    
    autoSaveTimer.current = setTimeout(() => {
      if (entry.title.trim() || entry.content.trim()) {
        handleAutoSave();
      }
    }, 2000); // Auto-save after 2 seconds of inactivity
  };

  const handleAutoSave = async () => {
    if (isSaving) return;
    
    setIsSaving(true);
    
    // Show save indicator
    Animated.sequence([
      Animated.timing(saveIndicatorAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.delay(1000),
      Animated.timing(saveIndicatorAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 500));
      setLastSaved(new Date());
      console.log('📝 Auto-saved successfully');
    } catch (error) {
      console.error('Auto-save failed:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const updateContent = (content: string) => {
    setEntry(prev => ({ ...prev, content, updatedAt: new Date() }));
    setWordCount(content.trim().split(/\s+/).filter(word => word.length > 0).length);
    triggerAutoSave();
  };

  const updateTitle = (title: string) => {
    setEntry(prev => ({ ...prev, title, updatedAt: new Date() }));
    triggerAutoSave();
  };

  const selectMood = (mood: number) => {
    setEntry(prev => ({ ...prev, mood, updatedAt: new Date() }));
    Vibration.vibrate(50); // Haptic feedback
    triggerAutoSave();
  };

  const toggleTag = (tag: string) => {
    setEntry(prev => ({
      ...prev,
      tags: prev.tags.includes(tag) 
        ? prev.tags.filter(t => t !== tag)
        : [...prev.tags, tag],
      updatedAt: new Date(),
    }));
    triggerAutoSave();
  };

  const handleSave = async () => {
    if (!entry.title.trim() && !entry.content.trim()) {
      Alert.alert('Nothing to Save', 'Please write something before saving.');
      return;
    }

    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      Alert.alert(
        'Saved Successfully! 🎉',
        'Your journal entry has been saved.',
        [
          { text: 'Write Another', onPress: () => resetForm() },
          { text: 'Go Back', onPress: () => navigation.goBack() },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save your entry. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEntry({
      title: '',
      content: '',
      mood: undefined,
      tags: [],
      gratitude: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    setWordCount(0);
    setLastSaved(null);
  };

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Data
  const moodEmojis = [
    { emoji: '😢', label: 'Terrible', value: 1 },
    { emoji: '😔', label: 'Bad', value: 2 },
    { emoji: '😐', label: 'Okay', value: 3 },
    { emoji: '😊', label: 'Good', value: 4 },
    { emoji: '😄', label: 'Great', value: 5 },
    { emoji: '🤩', label: 'Amazing', value: 6 },
    { emoji: '😍', label: 'Fantastic', value: 7 },
    { emoji: '🥳', label: 'Incredible', value: 8 },
    { emoji: '🚀', label: 'Outstanding', value: 9 },
    { emoji: '⭐', label: 'Perfect', value: 10 },
  ];

  const quickTags = [
    'Work', 'Personal', 'Health', 'Family', 'Friends', 'Travel',
    'Learning', 'Goals', 'Reflection', 'Gratitude', 'Achievement', 'Challenge'
  ];

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  return (
    <SpeechProvider>
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor="#1E293B" />
      
      {/* Header */}
      <LinearGradient
        colors={['#1E293B', '#334155']}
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
            <Text style={styles.headerTitle}>New Entry</Text>
            <Text style={styles.headerDate}>
              {new Date().toLocaleDateString('en-US', { 
                weekday: 'short',
                month: 'short', 
                day: 'numeric'
              })}
            </Text>
          </View>

          <View style={styles.headerRight}>
            {isSaving && (
              <Animated.View style={[styles.saveIndicator, { opacity: saveIndicatorAnim }]}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.savingText}>Saving...</Text>
              </Animated.View>
            )}
            {lastSaved && !isSaving && (
              <Text style={styles.lastSavedText}>
                Saved {formatTime(lastSaved)}
              </Text>
            )}
          </View>
        </Animated.View>
      </LinearGradient>

      {/* Main Content */}
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <ScrollView 
          style={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title Section */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Title</Text>
            <AdvancedSpeechInput
              style={styles.titleInput}
              placeholder="What's on your mind today?"
              placeholderTextColor="#94A3B8"
              value={entry.title}
              onChangeText={updateTitle}
              maxLength={100}
              returnKeyType="next"
              inputId="ultra-modern-title"
            />
          </View>

          {/* Content Section */}
          <View style={styles.section}>
            <View style={styles.contentHeader}>
              <Text style={styles.sectionLabel}>Your Thoughts</Text>
              <Text style={styles.wordCounter}>{wordCount} words</Text>
            </View>
            <AdvancedSpeechInput
              style={styles.contentInput}
              placeholder="Write about your day, thoughts, feelings, or anything that comes to mind..."
              placeholderTextColor="#94A3B8"
              value={entry.content}
              onChangeText={updateContent}
              multiline
              textAlignVertical="top"
              scrollEnabled={false}
              inputId="ultra-modern-content"
            />
          </View>

          {/* Mood Section */}
          <View style={styles.section}>
            <TouchableOpacity 
              style={styles.sectionHeader}
              onPress={() => toggleSection('mood')}
            >
              <Text style={styles.sectionLabel}>
                How are you feeling? {entry.mood ? moodEmojis.find(m => m.value === entry.mood)?.emoji : ''}
              </Text>
              <Text style={styles.expandIcon}>
                {expandedSections.mood ? '−' : '+'}
              </Text>
            </TouchableOpacity>
            
            {expandedSections.mood && (
              <View style={styles.moodGrid}>
                {moodEmojis.map((mood) => (
                  <TouchableOpacity
                    key={mood.value}
                    style={[
                      styles.moodItem,
                      entry.mood === mood.value && styles.selectedMoodItem
                    ]}
                    onPress={() => selectMood(mood.value)}
                  >
                    <Text style={styles.moodEmoji}>{mood.emoji}</Text>
                    <Text style={styles.moodLabel}>{mood.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Tags Section */}
          <View style={styles.section}>
            <TouchableOpacity 
              style={styles.sectionHeader}
              onPress={() => toggleSection('tags')}
            >
              <Text style={styles.sectionLabel}>
                Tags {entry.tags.length > 0 && `(${entry.tags.length})`}
              </Text>
              <Text style={styles.expandIcon}>
                {expandedSections.tags ? '−' : '+'}
              </Text>
            </TouchableOpacity>
            
            {expandedSections.tags && (
              <View style={styles.tagsContainer}>
                <View style={styles.tagsGrid}>
                  {quickTags.map((tag) => (
                    <TouchableOpacity
                      key={tag}
                      style={[
                        styles.tagItem,
                        entry.tags.includes(tag) && styles.selectedTagItem
                      ]}
                      onPress={() => toggleTag(tag)}
                    >
                      <Text style={[
                        styles.tagText,
                        entry.tags.includes(tag) && styles.selectedTagText
                      ]}>
                        {tag}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                
                {entry.tags.length > 0 && (
                  <View style={styles.selectedTagsContainer}>
                    <Text style={styles.selectedTagsLabel}>Selected:</Text>
                    <Text style={styles.selectedTagsList}>
                      {entry.tags.join(', ')}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Gratitude Section */}
          <View style={styles.section}>
            <TouchableOpacity 
              style={styles.sectionHeader}
              onPress={() => toggleSection('gratitude')}
            >
              <Text style={styles.sectionLabel}>
                Gratitude {entry.gratitude && '🙏'}
              </Text>
              <Text style={styles.expandIcon}>
                {expandedSections.gratitude ? '−' : '+'}
              </Text>
            </TouchableOpacity>
            
            {expandedSections.gratitude && (
              <AdvancedSpeechInput
                style={styles.gratitudeInput}
                placeholder="What are you grateful for today?"
                placeholderTextColor="#94A3B8"
                value={entry.gratitude}
                onChangeText={(text) => {
                  setEntry(prev => ({ ...prev, gratitude: text, updatedAt: new Date() }));
                  triggerAutoSave();
                }}
                multiline
                maxLength={200}
                inputId="ultra-modern-gratitude"
              />
            )}
          </View>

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
            colors={isLoading ? ['#94A3B8', '#64748B'] : ['#3B82F6', '#1D4ED8']}
            style={styles.saveButtonGradient}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save Entry</Text>
            )}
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
  headerDate: {
    fontSize: 14,
    color: '#CBD5E1',
  },
  headerRight: {
    width: 80,
    alignItems: 'flex-end',
  },
  saveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  savingText: {
    color: '#FFFFFF',
    fontSize: 12,
    marginLeft: 4,
  },
  lastSavedText: {
    color: '#94A3B8',
    fontSize: 11,
    textAlign: 'right',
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
  },
  expandIcon: {
    fontSize: 20,
    color: '#64748B',
    fontWeight: '300',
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
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  contentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  wordCounter: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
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
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  moodItem: {
    width: (width - 80) / 5,
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  selectedMoodItem: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
    transform: [{ scale: 1.05 }],
  },
  moodEmoji: {
    fontSize: 20,
    marginBottom: 2,
  },
  moodLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '500',
    textAlign: 'center',
  },
  tagsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  tagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tagItem: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  selectedTagItem: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  tagText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  selectedTagText: {
    color: '#FFFFFF',
  },
  selectedTagsContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  selectedTagsLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 4,
  },
  selectedTagsList: {
    fontSize: 14,
    color: '#3B82F6',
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
    minHeight: 80,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  bottomSpacing: {
    height: 120,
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
    justifyContent: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default UltraModernJournalScreen;