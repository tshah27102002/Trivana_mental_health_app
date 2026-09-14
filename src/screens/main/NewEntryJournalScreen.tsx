import React, { useState, useEffect, useRef } from 'react';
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
  KeyboardAvoidingView,
  ScrollView,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toastService } from '../../services/toastService';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import RAGIndexManager from '../../services/RAGIndexManager';
import UnifiedDatabaseService from '../../services/UnifiedDatabaseService';
import { getUserId } from '../../utils/getUserId';
import { useRewards } from '../../contexts/RewardsContext';
import WellnessProbeService from '../../services/WellnessProbeService';
import { useWellnessCard } from '../../contexts/WellnessCardContext';
import MoodAnimalIcon from '../../components/mood/MoodAnimalSVGs';

// iOS Entry Components
import { IOSEntryHeader, IOSMoodSelector, IOSSaveFooter } from '../../components/journal/ios/entry';

const { width, height } = Dimensions.get('window');

// iOS Design Colors
const IOS_COLORS = {
  primary: '#6366F1',
  secondary: '#8B5CF6',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
};

const NewEntryJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { refreshRewards } = useRewards();
  const { showCard } = useWellnessCard();

  console.log('📝 NewEntryJournalScreen - Simple & Clean');

  const [entry, setEntry] = useState({
    title: '',
    content: '',
    mood: undefined as number | undefined,
  });
  const [isEditing, setIsEditing] = useState(false);
  const [originalEntryId, setOriginalEntryId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [wordCount, setWordCount] = useState(0);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  const moodEmojis = [
    { emoji: '🐶', label: 'Terrible', value: 1, color: '#EF4444' },
    { emoji: '🐱', label: 'Bad', value: 2, color: '#F97316' },
    { emoji: '🐨', label: 'Okay', value: 3, color: '#EAB308' },
    { emoji: '🦔', label: 'Good', value: 4, color: '#84CC16' },
    { emoji: '🐰', label: 'Great', value: 5, color: '#22C55E' },
    { emoji: '🐼', label: 'Amazing', value: 6, color: '#06B6D4' },
    { emoji: '🦦', label: 'Fantastic', value: 7, color: '#3B82F6' },
    { emoji: '🦊', label: 'Incredible', value: 8, color: '#8B5CF6' },
    { emoji: '🐧', label: 'Outstanding', value: 9, color: '#EC4899' },
    { emoji: '🦉', label: 'Perfect', value: 10, color: '#F59E0B' },
  ];

  useEffect(() => {
    // Check if we're editing an existing entry
    const params = route.params as any;
    if (params?.entry && params?.isEditing) {
      console.log('📝 Loading entry for editing:', params.entry.id);
      setIsEditing(true);
      setOriginalEntryId(params.entry.id);
      setEntry({
        title: params.entry.title || '',
        content: params.entry.content || '',
        mood: params.entry.mood,
      });
      updateContent(params.entry.content || '');
    }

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

  const selectMood = (mood: number) => {
    setEntry(prev => ({ ...prev, mood }));
  };

  const handleSave = async () => {
    if (!entry.title.trim() && !entry.content.trim()) {
      Alert.alert('Empty Entry', 'Please add some content before saving.');
      return;
    }

    setIsLoading(true);
    try {
      // 1. Prepare Data
      const moodMap: { [key: number]: string } = {
        1: 'very-sad', 2: 'sad', 3: 'neutral', 4: 'happy', 5: 'very-happy',
        6: 'very-happy', 7: 'very-happy', 8: 'excited', 9: 'excited', 10: 'grateful'
      };

      const journalData = {
        title: entry.title.trim() || 'New Entry',
        content: entry.content.trim(),
        mood: (entry.mood ? moodMap[entry.mood] : 'neutral') as any,
        moodIntensity: entry.mood || 5,
        emotions: [] as any[],
        category: 'daily' as any,
        tags: ['Journal Entry'],
        isPrivate: true,
        writingTime: 0,
        entryDate: new Date(),
      };

      // 2. Local Save (Critical & Fast) - "Optimistic Save"
      // Use existing ID or generate a Temp ID
      const localId = (isEditing && originalEntryId) ? originalEntryId : `temp_${Date.now()}`;

      console.log('💾 [NewEntryJournal] Saving locally first:', localId);
      await saveToLocalBackup(localId, journalData, wordCount);
      indexToRAGBackground(localId).catch(e => console.warn('Immediate RAG index error', e));

      // 3. Background Tasks (rewards refresh, no cloud sync — journals are local-only)
      refreshRewards().catch(e => console.warn('Reward bg error', e));

      // 4. Instant Feedback & Exit
      toastService.show({
        title: 'Saved!',
        message: 'Entry saved.',
        type: 'success',
        duration: 2000
      });

      // Proactive wellness check after journal save
      getUserId().then(uid => {
        if (uid) {
          const crisisText = `${entry.title} ${entry.content}`;
          setTimeout(() => {
            WellnessProbeService.checkAndRecommend(uid, 'journal', showCard, crisisText);
          }, 2000);
        }
      });

      navigation.goBack();

    } catch (error) {
      console.error('❌ [NewEntryJournal] Critical Local Save Error:', error);
      Alert.alert('Save Failed', 'Could not save entry locally. Please check your storage.');
      setIsLoading(false);
    }
  };

const saveToLocalBackup = async (id: string, data: any, count: number) => {
    try {
      const existingEntries = await AsyncStorage.getItem('journalEntries');
      const entries = existingEntries ? JSON.parse(existingEntries) : [];

      // Check if entry already exists in local list (for updates)
      const existingIndex = entries.findIndex((e: any) => e.id === id);

      const localEntry = {
        id: id,
        title: data.title,
        content: data.content,
        type: 'newentry',
        mood: entry.mood,
        tags: data.tags,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        wordCount: count,
        isFavorite: false,
      };

      if (existingIndex >= 0) {
        entries[existingIndex] = { ...entries[existingIndex], ...localEntry };
      } else {
        entries.unshift(localEntry);
      }

      await AsyncStorage.setItem('journalEntries', JSON.stringify(entries));

      // Save to SQLite journal_index for DataSummarizationService + DataContextBuilder
      try {
        const userId = await getUserId();
        if (userId) {
          await UnifiedDatabaseService.saveJournalIndex({
            id,
            userId,
            journalType: 'standard',
            title: data.title,
            contentPreview: data.content?.substring(0, 500) || '',
            mood: entry.mood,
            wordCount: count,
            createdAt: Date.now(),
          });
        }
      } catch (dbError) {
        console.warn('Failed to save journal to SQLite:', dbError);
      }
    } catch (storageError) {
      throw storageError; // Re-throw to block main save if local fails
    }
  };

  const indexToRAGBackground = async (id: string) => {
    try {
      const userId = await getUserId();
      if (userId && (entry.content.trim() || entry.title.trim())) {
        const moodEntry = moodEmojis.find((m: any) => m.value === entry.mood);
        const moodText = moodEntry ? `${entry.mood}/10 — ${moodEntry.emoji} ${moodEntry.label}` : 'Not recorded';
        const ragContent = `Journal Entry\nTitle: ${entry.title}\nDate: ${new Date().toLocaleDateString()}\nMood: ${moodText}\n\n${entry.content}`;

        await OnDeviceRAGService.addDocument(
          ragContent,
          'journal_entry',
          `journal_entry_${id}`,
          ['journal_entry', 'daily', ...(entry.mood ? [`mood_${entry.mood}`] : [])],
          true,
          userId
        );
        RAGIndexManager.queueRebuild(userId);
      }
    } catch (e) {
      console.warn('RAG trigger error', e);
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

  // ===== iOS RENDER =====
  if (Platform.OS === 'ios') {
    return (
      <SpeechProvider>
        <KeyboardAvoidingView
          style={iosStyles.container}
          behavior="padding"
        >
          <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

          {/* iOS Header */}
          <IOSEntryHeader
            title={isEditing ? 'Edit Entry' : 'New Entry'}
            subtitle={`${wordCount} words`}
            onBackPress={() => navigation.goBack()}
            rightElement={
              <Text style={iosStyles.wordCount}>{wordCount}</Text>
            }
          />

          <Animated.View style={[iosStyles.content, { opacity: fadeAnim }]}>
            <ScrollView
              style={iosStyles.scrollContainer}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Title Section */}
              <View style={iosStyles.section}>
                <Text style={iosStyles.sectionLabel}>Title</Text>
                <AdvancedSpeechInput
                  inputId="new-entry-title"
                  value={entry.title}
                  onChangeText={(text) => setEntry(prev => ({ ...prev, title: text }))}
                  placeholder="What's today's story about?"
                  multiline={false}
                  numberOfLines={1}
                  maxLength={100}
                  style={iosStyles.inputCard}
                />
              </View>

              {/* Content Section */}
              <View style={iosStyles.section}>
                <Text style={iosStyles.sectionLabel}>Your Thoughts</Text>
                <AdvancedSpeechInput
                  inputId="new-entry-content"
                  value={entry.content}
                  onChangeText={(text) => {
                    setEntry(prev => ({ ...prev, content: text }));
                    const words = text.trim().split(/\s+/).filter(word => word.length > 0);
                    setWordCount(words.length);
                  }}
                  placeholder="Share your thoughts, feelings, and experiences..."
                  multiline={true}
                  numberOfLines={6}
                  maxLength={5000}
                  style={iosStyles.inputCard}
                />
              </View>

              {/* Mood Section */}
              <View style={iosStyles.section}>
                <Text style={iosStyles.sectionLabel}>How are you feeling?</Text>
                <IOSMoodSelector
                  moods={moodEmojis}
                  selectedMood={entry.mood}
                  onMoodSelect={(value) => setEntry(prev => ({ ...prev, mood: value }))}
                />
              </View>

              <View style={iosStyles.bottomSpacing} />
            </ScrollView>
          </Animated.View>

          {/* iOS Save Footer */}
          <IOSSaveFooter
            onSave={handleSave}
            isLoading={isLoading}
            buttonText={isEditing ? 'Update Entry' : 'Save Entry'}
            loadingText="Saving..."
            accentColor={IOS_COLORS.primary}
          />
        </KeyboardAvoidingView>
      </SpeechProvider>
    );
  }

  // ===== ANDROID RENDER =====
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
              <Text style={styles.headerTitle}>{isEditing ? '✏️ Edit Entry' : '📝 New Entry'}</Text>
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
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>✨ Title</Text>
              <AdvancedSpeechInput
                inputId="new-entry-title"
                value={entry.title}
                onChangeText={(text) => setEntry(prev => ({ ...prev, title: text }))}
                placeholder="What's today's story about?"
                multiline={false}
                numberOfLines={1}
                maxLength={100}
                style={styles.titleInputContainer}
              />
            </View>

            {/* Description Section */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>📝 Your Thoughts</Text>
              <AdvancedSpeechInput
                inputId="new-entry-content"
                value={entry.content}
                onChangeText={(text) => {
                  setEntry(prev => ({ ...prev, content: text }));
                  const words = text.trim().split(/\s+/).filter(word => word.length > 0);
                  setWordCount(words.length);
                }}
                placeholder="Share your thoughts, feelings, and experiences..."
                multiline={true}
                numberOfLines={6}
                maxLength={5000}
                style={styles.contentInputContainer}
              />
            </View>

            {/* Mood Section */}
            <View style={styles.section}>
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
                      <MoodAnimalIcon moodValue={mood.value} size={30} />
                      <Text style={styles.moodLabel}>{mood.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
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
              colors={isLoading ? ['#94A3B8', '#64748B'] : ['#6366F1', '#8B5CF6', '#EC4899']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.saveButtonGradient}
            >
              <Text style={styles.saveButtonText}>
                {isLoading ? 'Saving...' : (isEditing ? '✏️ Update Entry' : '📝 Save Entry')}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SpeechProvider>
  );
};

// ===== iOS STYLES =====
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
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
  sectionLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 10,
    fontFamily: 'System',
  },
  inputCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  wordCount: {
    fontSize: 13,
    color: IOS_COLORS.textMuted,
    fontFamily: 'System',
  },
  bottomSpacing: {
    height: 100,
  },
});

// ===== ANDROID STYLES =====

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
  titleInputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.1)',
    margin: 0,
  },
  titleInput: {
    fontSize: 18,
    fontWeight: '500',
    color: '#1E293B',
    padding: 0,
    minHeight: 24,
  },
  contentInputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.1)',
    margin: 0,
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
    justifyContent: 'space-between',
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

export default NewEntryJournalScreen;
