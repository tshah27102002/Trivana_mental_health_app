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
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';
import { toastService } from '../../services/toastService';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import UnifiedDatabaseService from '../../services/UnifiedDatabaseService';
import RAGIndexManager from '../../services/RAGIndexManager';
import { getUserId } from '../../utils/getUserId';
import WellnessProbeService from '../../services/WellnessProbeService';
import { useWellnessCard } from '../../contexts/WellnessCardContext';

// iOS Entry Components  
import { IOSEntryHeader, IOSMoodSelector, IOSSaveFooter } from '../../components/journal/ios/entry';
import MoodAnimalIcon from '../../components/mood/MoodAnimalSVGs';

const { width } = Dimensions.get('window');

// iOS Design Colors
const IOS_COLORS = {
  primary: '#8B5CF6',
  secondary: '#7C3AED',
  background: '#F5F3FF',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E9D5FF',
};

const AdvancedJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { showCard } = useWellnessCard();

  console.log('🚀 AdvancedJournalScreen - Premium Features');

  const [entry, setEntry] = useState({
    title: '',
    content: '',
    mood: undefined as number | undefined,
    energy: undefined as number | undefined,
    tags: [] as string[],
    goals: '',
    challenges: '',
    achievements: '',
    weatherMood: undefined as string | undefined,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [currentSection, setCurrentSection] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [originalEntryId, setOriginalEntryId] = useState<string | null>(null);

  // AI Analysis State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [fullAnalysis, setFullAnalysis] = useState<any>(null);
  const [showFullAnalysis, setShowFullAnalysis] = useState(false);

  // Mock functions for missing implementations
  const generateAIInsight = async () => {
    setIsAnalyzing(true);
    setTimeout(() => {
      setAiInsight("Your journal entry reflects a positive mindset focused on growth. Consider exploring these themes further in your next session.");
      setFullAnalysis({ summary: "Positive growth mindset detected." });
      setIsAnalyzing(false);
    }, 2000);
  };

  const renderFullAnalysisModal = () => null;

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const sectionAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Check if we're editing an existing entry
    const params = route.params as any;
    if (params?.entry && params?.isEditing) {
      console.log('🚀 Loading advanced entry for editing:', params.entry.id);
      setIsEditing(true);
      setOriginalEntryId(params.entry.id);

      setEntry({
        title: params.entry.title || '',
        content: params.entry.content || '',
        mood: params.entry.mood,
        energy: params.entry.energy,
        tags: params.entry.tags || [],
        goals: params.entry.goals || '',
        challenges: params.entry.challenges || '',
        achievements: params.entry.achievements || '',
        weatherMood: params.entry.weatherMood,
      });


      updateContent(params.entry.content || '');
    }

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, []);

  const sections = [
    { title: 'Write', icon: '✍️', key: 'write' },
    { title: 'Goals', icon: '🎯', key: 'goals' },
  ];

  const moodScale = [
    { emoji: '🐶', label: 'Awful', value: 1, color: '#EF4444' },
    { emoji: '🐱', label: 'Bad', value: 2, color: '#F97316' },
    { emoji: '🐨', label: 'Meh', value: 3, color: '#EAB308' },
    { emoji: '🦔', label: 'Good', value: 4, color: '#84CC16' },
    { emoji: '🐰', label: 'Great', value: 5, color: '#22C55E' },
    { emoji: '🐼', label: 'Amazing', value: 6, color: '#06B6D4' },
    { emoji: '🦦', label: 'Fantastic', value: 7, color: '#3B82F6' },
    { emoji: '🦊', label: 'Incredible', value: 8, color: '#8B5CF6' },
    { emoji: '🐧', label: 'Outstanding', value: 9, color: '#EC4899' },
    { emoji: '🦉', label: 'Perfect', value: 10, color: '#F59E0B' },
  ];

  const energyLevels = [
    { label: 'Drained', value: 1, color: '#DC2626' },
    { label: 'Low', value: 2, color: '#EA580C' },
    { label: 'Tired', value: 3, color: '#D97706' },
    { label: 'Neutral', value: 4, color: '#CA8A04' },
    { label: 'Okay', value: 5, color: '#65A30D' },
    { label: 'Good', value: 6, color: '#16A34A' },
    { label: 'High', value: 7, color: '#059669' },
    { label: 'Energetic', value: 8, color: '#0891B2' },
    { label: 'Vibrant', value: 9, color: '#0284C7' },
    { label: 'Electric', value: 10, color: '#2563EB' },
  ];

  const smartTags = [
    'Work 💼', 'Health 💪', 'Family 👨‍👩‍👧‍👦', 'Relationships ❤️', 'Learning 📚', 'Goals 🎯',
    'Success 🏆', 'Challenges 🧗', 'Growth 🌱', 'Creativity 🎨', 'Travel ✈️', 'Fitness 🏃',
  ];

  const weatherMoods = [
    { emoji: '☀️', label: 'Sunny & Bright' },
    { emoji: '⛅', label: 'Partly Cloudy' },
    { emoji: '☁️', label: 'Cloudy' },
    { emoji: '🌧️', label: 'Rainy' },
    { emoji: '⛈️', label: 'Stormy' },
    { emoji: '❄️', label: 'Snowy' },
  ];

  const updateContent = (text: string) => {
    setEntry(prev => ({ ...prev, content: text }));
    const words = text.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  };

  const toggleTag = (tag: string) => {
    setEntry(prev => ({
      ...prev,
      tags: prev.tags.includes(tag)
        ? prev.tags.filter(t => t !== tag)
        : [...prev.tags, tag]
    }));
  };

  const switchSection = (index: number) => {
    setCurrentSection(index);
    Animated.timing(sectionAnim, {
      toValue: index,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };


  const handleSave = async () => {
    if (!entry.title.trim() && !entry.content.trim()) {
      Alert.alert('Empty Entry', 'Please add some content before saving.');
      return;
    }

    setIsLoading(true);
    try {
      // 1. Load Existing (Needed for both preservation and saving)
      const existingEntries = await AsyncStorage.getItem('journalEntries');
      const entries = existingEntries ? JSON.parse(existingEntries) : [];

      // 2. Prepare Entry
      const journalEntry = {
        id: isEditing && originalEntryId ? originalEntryId : Date.now().toString(),
        title: entry.title.trim() || 'Advanced Entry',
        content: entry.content.trim(),
        type: 'advanced',
        mood: entry.mood,
        energy: entry.energy,
        tags: entry.tags,
        gratitude: [],
        goals: entry.goals,
        challenges: entry.challenges,
        achievements: entry.achievements,
        weatherMood: entry.weatherMood,
        weather: undefined,
        createdAt: isEditing && originalEntryId
          ? (entries.find((e: any) => e.id === originalEntryId)?.createdAt || new Date().toISOString())
          : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        wordCount: wordCount,
        isFavorite: false,
      };

      // 3. Update List
      if (isEditing && originalEntryId) {
        const entryIndex = entries.findIndex((e: any) => e.id === originalEntryId);
        if (entryIndex !== -1) {
          entries[entryIndex] = { ...entries[entryIndex], ...journalEntry };
        }
      } else {
        entries.unshift(journalEntry);
      }

      // 4. Critical Local Save
      await AsyncStorage.setItem('journalEntries', JSON.stringify(entries));

      // Save to SQLite journal_index for DataSummarizationService + DataContextBuilder
      try {
        const userId = await getUserId();
        if (userId) {
          await UnifiedDatabaseService.saveJournalIndex({
            id: journalEntry.id,
            userId,
            journalType: 'advanced',
            title: journalEntry.title,
            contentPreview: journalEntry.content?.substring(0, 500) || '',
            mood: journalEntry.mood,
            wordCount: journalEntry.wordCount,
            createdAt: Date.now(),
          });
          RAGIndexManager.queueRebuild(userId);
          const crisisText = `${journalEntry.title} ${journalEntry.content || journalEntry.contentPreview || ''}`;
          setTimeout(() => {
            WellnessProbeService.checkAndRecommend(userId, 'journal', showCard, crisisText);
          }, 2000);
        }
      } catch (dbError) {
        console.warn('Failed to save journal to SQLite:', dbError);
      }

      // 5. Background Tasks (Fire & Forget)
      indexToRAGBackground(journalEntry).catch(e => console.warn('RAG BG Error', e));

      // 6. Fast Exit
      toastService.show({
        title: isEditing ? '🚀 Updated!' : '🚀 Saved!',
        message: 'Advanced journal entry saved.',
        type: 'success',
        duration: 2000
      });
      navigation.goBack();

    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Failed to save entry locally.');
      setIsLoading(false);
    }
  };

  const indexToRAGBackground = async (journalEntry: any) => {
    try {
      const userId = await getUserId();
      if (userId) {
        const moodEntry = moodScale.find((m: any) => m.value === journalEntry.mood);
        const energyEntry = energyLevels.find((e: any) => e.value === journalEntry.energy);
        const weatherEntry = weatherMoods.find((w: any) => w.emoji === journalEntry.weatherMood);
        const ragContent = [
          `Title: ${journalEntry.title}`,
          `Type: Advanced Journal`,
          `Date: ${new Date().toLocaleDateString()}`,
          moodEntry ? `Mood: ${moodEntry.value}/10 — ${moodEntry.emoji} ${moodEntry.label}` : null,
          energyEntry ? `Energy: ${energyEntry.value}/10 — ${energyEntry.label}` : null,
          weatherEntry ? `Weather mood: ${weatherEntry.emoji} ${weatherEntry.label}` : null,
          journalEntry.tags?.length ? `Tags: ${journalEntry.tags.join(', ')}` : null,
          journalEntry.goals ? `Goals: ${journalEntry.goals}` : null,
          journalEntry.challenges ? `Challenges: ${journalEntry.challenges}` : null,
          journalEntry.achievements ? `Achievements: ${journalEntry.achievements}` : null,
          '',
          journalEntry.content,
        ].filter(Boolean).join('\n');

        await OnDeviceRAGService.addDocument(
          ragContent,
          'advanced_journal',
          `advanced_journal_${journalEntry.id || Date.now()}`,
          ['advanced_journal', 'advanced', ...(journalEntry.tags || [])],
          true,
          userId
        );
      }
    } catch (e) {
      console.warn('RAG Error', e);
    }
  };

  const resetForm = () => {
    setEntry({
      title: '',
      content: '',
      mood: undefined,
      energy: undefined,
      tags: [],
      goals: '',
      challenges: '',
      achievements: '',
      weatherMood: undefined,
    });
    setWordCount(0);
    setCurrentSection(0);
  };

  const renderWriteSection = () => (
    <View>
      <View style={styles.inputSection}>
        <Text style={styles.inputLabel}>📝 Title</Text>
        <AdvancedSpeechInput
          inputId="advanced-title"
          value={entry.title}
          onChangeText={(text) => setEntry(prev => ({ ...prev, title: text }))}
          placeholder="What's today's focus?"
          multiline={false}
          numberOfLines={1}
          maxLength={100}
          style={styles.titleInputContainer}
        />
      </View>

      <View style={styles.inputSection}>
        <Text style={styles.inputLabel}>✍️ Your Story ({wordCount} words)</Text>
        <AdvancedSpeechInput
          inputId="advanced-content"
          value={entry.content}
          onChangeText={updateContent}
          placeholder="Write about your experiences, thoughts, feelings, and insights..."
          multiline={true}
          numberOfLines={6}
          maxLength={5000}
          style={styles.contentInputContainer}
        />
      </View>

      <View style={styles.moodEnergyContainer}>
        <View style={styles.moodSection}>
          <Text style={styles.inputLabel}>😊 Mood (1-10)</Text>
          <View style={styles.moodGrid}>
            {moodScale.slice(0, 5).map((mood) => (
              <TouchableOpacity
                key={mood.value}
                style={[
                  styles.moodItem,
                  entry.mood === mood.value && [styles.selectedMoodItem, { borderColor: mood.color }]
                ]}
                onPress={() => setEntry(prev => ({ ...prev, mood: mood.value }))}
              >
                <MoodAnimalIcon moodValue={mood.value} size={28} />
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.moodGrid}>
            {moodScale.slice(5, 10).map((mood) => (
              <TouchableOpacity
                key={mood.value}
                style={[
                  styles.moodItem,
                  entry.mood === mood.value && [styles.selectedMoodItem, { borderColor: mood.color }]
                ]}
                onPress={() => setEntry(prev => ({ ...prev, mood: mood.value }))}
              >
                <MoodAnimalIcon moodValue={mood.value} size={28} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.energySection}>
          <Text style={styles.inputLabel}>⚡ Energy (1-10)</Text>
          <View style={styles.energySlider}>
            {energyLevels.map((level) => (
              <TouchableOpacity
                key={level.value}
                style={[
                  styles.energyDot,
                  { backgroundColor: level.color },
                  entry.energy === level.value && styles.selectedEnergyDot
                ]}
                onPress={() => setEntry(prev => ({ ...prev, energy: level.value }))}
              />
            ))}
          </View>
        </View>
      </View>

      <View style={styles.inputSection}>
        <Text style={styles.inputLabel}>🏷️ Tags</Text>
        <View style={styles.tagsGrid}>
          {smartTags.map((tag) => (
            <TouchableOpacity
              key={tag}
              style={[
                styles.tagItem,
                entry.tags.includes(tag) && styles.selectedTag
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
      </View>

      <View style={styles.inputSection}>
        <Text style={styles.inputLabel}>🌤️ Weather Mood</Text>
        <View style={styles.weatherGrid}>
          {weatherMoods.map((weather) => (
            <TouchableOpacity
              key={weather.emoji}
              style={[
                styles.weatherItem,
                entry.weatherMood === weather.emoji && styles.selectedWeatherItem
              ]}
              onPress={() => setEntry(prev => ({ ...prev, weatherMood: weather.emoji }))}
            >
              <Text style={styles.weatherEmoji}>{weather.emoji}</Text>
              <Text style={styles.weatherLabel}>{weather.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderAnalyzeSection = () => (
    <View>
      <View style={styles.aiSection}>
        <Text style={styles.inputLabel}>🧠 AI-Powered Writing Analysis</Text>

        <TouchableOpacity
          style={styles.analyzeButton}
          onPress={generateAIInsight}
          disabled={isAnalyzing}
        >
          <LinearGradient
            colors={['#8B5CF6', '#7C3AED']}
            style={styles.analyzeButtonGradient}
          >
            {isAnalyzing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.analyzeButtonText}>🔍 Analyze My Writing</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {aiInsight ? (
          <View style={styles.insightContainer}>
            <Text style={styles.insightText}>{aiInsight}</Text>
            {fullAnalysis && (
              <TouchableOpacity
                style={styles.viewFullAnalysisButton}
                onPress={() => setShowFullAnalysis(true)}
              >
                <Text style={styles.viewFullAnalysisText}>📊 View Full Analysis</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.analysisHelpContainer}>
            <Text style={styles.analysisHelpText}>
              🧠 Get comprehensive psychological patterns, therapeutic insights, and personalized recommendations for your mental wellness journey.
            </Text>
          </View>
        )}
      </View>

      {showFullAnalysis && fullAnalysis && renderFullAnalysisModal()}
    </View>
  );

  const renderGoalsSection = () => (
    <View>
      <View style={styles.inputSection}>
        <Text style={styles.inputLabel}>🎯 Today's Goals</Text>
        <AdvancedSpeechInput
          inputId="advanced-goals"
          value={entry.goals}
          onChangeText={(text) => setEntry(prev => ({ ...prev, goals: text }))}
          placeholder="What do you want to accomplish?"
          multiline={true}
          numberOfLines={4}
          maxLength={2000}
          style={styles.goalsInputContainer}
        />
      </View>

      <View style={styles.inputSection}>
        <Text style={styles.inputLabel}>🧗 Challenges</Text>
        <AdvancedSpeechInput
          inputId="advanced-challenges"
          value={entry.challenges}
          onChangeText={(text) => setEntry(prev => ({ ...prev, challenges: text }))}
          placeholder="What obstacles are you facing?"
          multiline={true}
          numberOfLines={4}
          maxLength={2000}
          style={styles.goalsInputContainer}
        />
      </View>

      <View style={styles.inputSection}>
        <Text style={styles.inputLabel}>🏆 Achievements</Text>
        <AdvancedSpeechInput
          inputId="advanced-achievements"
          value={entry.achievements}
          onChangeText={(text) => setEntry(prev => ({ ...prev, achievements: text }))}
          placeholder="What did you accomplish today?"
          multiline={true}
          numberOfLines={4}
          maxLength={2000}
          style={styles.goalsInputContainer}
        />
      </View>
    </View>
  );


  const getSectionContent = () => {
    switch (currentSection) {
      case 0: return renderWriteSection();
      case 1: return renderGoalsSection();
      default: return renderWriteSection();
    }
  };

  // iOS Section Renderers
  const renderIOSWriteSection = () => (
    <View>
      <View style={iosStyles.inputSection}>
        <Text style={iosStyles.inputLabel}>Title</Text>
        <AdvancedSpeechInput
          inputId="advanced-title"
          value={entry.title}
          onChangeText={(text) => setEntry(prev => ({ ...prev, title: text }))}
          placeholder="What's today's focus?"
          multiline={false}
          numberOfLines={1}
          maxLength={100}
          style={iosStyles.inputCard}
        />
      </View>

      <View style={iosStyles.inputSection}>
        <Text style={iosStyles.inputLabel}>Your Story ({wordCount} words)</Text>
        <AdvancedSpeechInput
          inputId="advanced-content"
          value={entry.content}
          onChangeText={updateContent}
          placeholder="Write about your experiences, thoughts, and insights..."
          multiline={true}
          numberOfLines={6}
          maxLength={5000}
          style={iosStyles.inputCard}
        />
      </View>

      <View style={iosStyles.inputSection}>
        <Text style={iosStyles.inputLabel}>Mood</Text>
        <IOSMoodSelector
          moods={moodScale}
          selectedMood={entry.mood}
          onMoodSelect={(value) => setEntry(prev => ({ ...prev, mood: value }))}
        />
      </View>

      <View style={iosStyles.inputSection}>
        <Text style={iosStyles.inputLabel}>Energy Level</Text>
        <View style={iosStyles.energyContainer}>
          {energyLevels.slice(0, 5).map((level) => (
            <TouchableOpacity
              key={level.value}
              style={[
                iosStyles.energyItem,
                entry.energy === level.value && [iosStyles.selectedEnergy, { borderColor: level.color }]
              ]}
              onPress={() => setEntry(prev => ({ ...prev, energy: level.value }))}
            >
              <View style={[iosStyles.energyDot, { backgroundColor: level.color }]} />
              <Text style={[
                iosStyles.energyLabel,
                entry.energy === level.value && { color: level.color }
              ]}>
                {level.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderIOSGoalsSection = () => (
    <View>
      <View style={iosStyles.inputSection}>
        <Text style={iosStyles.inputLabel}>Today's Goals</Text>
        <AdvancedSpeechInput
          inputId="advanced-goals"
          value={entry.goals}
          onChangeText={(text) => setEntry(prev => ({ ...prev, goals: text }))}
          placeholder="What do you want to accomplish?"
          multiline={true}
          numberOfLines={4}
          maxLength={2000}
          style={iosStyles.inputCard}
        />
      </View>

      <View style={iosStyles.inputSection}>
        <Text style={iosStyles.inputLabel}>Challenges</Text>
        <AdvancedSpeechInput
          inputId="advanced-challenges"
          value={entry.challenges}
          onChangeText={(text) => setEntry(prev => ({ ...prev, challenges: text }))}
          placeholder="What obstacles are you facing?"
          multiline={true}
          numberOfLines={4}
          maxLength={2000}
          style={iosStyles.inputCard}
        />
      </View>

      <View style={iosStyles.inputSection}>
        <Text style={iosStyles.inputLabel}>Achievements</Text>
        <AdvancedSpeechInput
          inputId="advanced-achievements"
          value={entry.achievements}
          onChangeText={(text) => setEntry(prev => ({ ...prev, achievements: text }))}
          placeholder="What did you accomplish today?"
          multiline={true}
          numberOfLines={4}
          maxLength={2000}
          style={iosStyles.inputCard}
        />
      </View>
    </View>
  );

  const getIOSSectionContent = () => {
    switch (currentSection) {
      case 0: return renderIOSWriteSection();
      case 1: return renderIOSGoalsSection();
      default: return renderIOSWriteSection();
    }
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
            title={isEditing ? 'Edit Advanced' : 'Advanced Journal'}
            subtitle="Premium Features"
            accentColor={IOS_COLORS.primary}
            onBackPress={() => navigation.goBack()}
            rightElement={
              <Text style={iosStyles.wordCount}>{wordCount}</Text>
            }
          />

          {/* iOS Segmented Control */}
          <View style={iosStyles.segmentedContainer}>
            {sections.map((section, index) => (
              <TouchableOpacity
                key={section.key}
                style={[
                  iosStyles.segmentButton,
                  currentSection === index && iosStyles.activeSegment
                ]}
                onPress={() => switchSection(index)}
              >
                <Text style={iosStyles.segmentIcon}>{section.icon}</Text>
                <Text style={[
                  iosStyles.segmentLabel,
                  currentSection === index && iosStyles.activeSegmentLabel
                ]}>
                  {section.title}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Animated.View style={[iosStyles.content, { opacity: fadeAnim }]}>
            <ScrollView
              style={iosStyles.scrollContainer}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {getIOSSectionContent()}
              <View style={iosStyles.bottomSpacing} />
            </ScrollView>
          </Animated.View>

          {/* iOS Save Footer */}
          <IOSSaveFooter
            onSave={handleSave}
            isLoading={isLoading}
            buttonText={isEditing ? 'Update Advanced Entry' : 'Save Advanced Entry'}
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
        behavior="height"
      >
        <StatusBar barStyle="light-content" backgroundColor="#8B5CF6" />

        <LinearGradient
          colors={['#8B5CF6', '#7C3AED']}
          style={[styles.header, { paddingTop: insets.top + 10 }]}
        >
          <Animated.View style={[styles.headerContent, { opacity: fadeAnim, paddingTop: 8 }]}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.backButtonText}>← Back</Text>
            </TouchableOpacity>

            <View style={styles.headerCenter}>
              <Text style={styles.headerTitle}>{isEditing ? '✏️ Edit Advanced' : '🚀 Advanced Journal'}</Text>
              <Text style={styles.headerSubtitle}>Premium Features</Text>
            </View>

            <View style={styles.headerRight}>
              <Text style={styles.wordCountText}>{wordCount} words</Text>
            </View>
          </Animated.View>
        </LinearGradient>

        <View style={styles.tabsContainer}>
          {sections.map((section, index) => (
            <TouchableOpacity
              key={section.key}
              style={[styles.tab, currentSection === index && styles.activeTab]}
              onPress={() => switchSection(index)}
            >
              <Text style={styles.tabIcon}>{section.icon}</Text>
              <Text style={[styles.tabLabel, currentSection === index && styles.activeTabLabel]}>
                {section.title}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          <ScrollView
            style={styles.scrollContainer}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {getSectionContent()}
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
              colors={isLoading ? ['#94A3B8', '#64748B'] : ['#8B5CF6', '#7C3AED']}
              style={styles.saveButtonGradient}
            >
              <Text style={styles.saveButtonText}>
                {isLoading ? (isEditing ? 'Updating...' : 'Saving...') : (isEditing ? '🚀 Update Advanced Entry' : '🚀 Save Advanced Entry')}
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
    paddingTop: 16,
  },
  wordCount: {
    fontSize: 13,
    color: IOS_COLORS.textMuted,
    fontFamily: 'System',
  },
  segmentedContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  activeSegment: {
    backgroundColor: IOS_COLORS.primary,
  },
  segmentIcon: {
    fontSize: 16,
  },
  segmentLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  activeSegmentLabel: {
    color: '#FFFFFF',
  },
  inputSection: {
    marginBottom: 20,
  },
  inputLabel: {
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
  energyContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  energyItem: {
    flex: 1,
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: IOS_COLORS.border,
  },
  selectedEnergy: {
    borderWidth: 2,
  },
  energyDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginBottom: 6,
  },
  energyLabel: {
    fontSize: 11,
    color: IOS_COLORS.textSecondary,
    fontWeight: '500',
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
    fontSize: 22,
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
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  activeTab: {
    backgroundColor: '#8B5CF6',
  },
  tabIcon: {
    fontSize: 18,
    marginBottom: 4,
  },
  tabLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  activeTabLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  inputSection: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 8,
  },
  titleInputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.1)',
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
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.1)',
    margin: 0,
  },
  contentInput: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    minHeight: 120,
    padding: 0,
  },
  moodEnergyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  moodSection: {
    marginBottom: 16,
  },
  moodGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  moodItem: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  selectedMoodItem: {
    backgroundColor: '#FEF3F2',
    borderWidth: 2,
  },
  moodEmoji: {
    fontSize: 20,
  },
  energySection: {
    marginBottom: 8,
  },
  energySlider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  energyDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginHorizontal: 2,
  },
  selectedEnergyDot: {
    transform: [{ scale: 1.3 }],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  tagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tagItem: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  selectedTag: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  tagText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  selectedTagText: {
    color: '#FFFFFF',
  },
  weatherGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  weatherItem: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  selectedWeatherItem: {
    backgroundColor: '#EBF4FF',
    borderColor: '#3B82F6',
  },
  weatherEmoji: {
    fontSize: 20,
    marginBottom: 4,
  },
  weatherLabel: {
    fontSize: 10,
    color: '#6B7280',
    textAlign: 'center',
  },
  aiSection: {
    marginBottom: 24,
  },
  analyzeButton: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  analyzeButtonGradient: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  analyzeButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  insightContainer: {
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
  insightText: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
    fontStyle: 'italic',
  },
  goalsInputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.1)',
    margin: 0,
  },
  goalsInput: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 20,
    minHeight: 80,
    padding: 0,
  },
  bottomSpacing: {
    height: 120,
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  saveButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#8B5CF6',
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
  },
  // New styles for enhanced analysis
  analysisHelpContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  analysisHelpText: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
  },
  viewFullAnalysisButton: {
    marginTop: 12,
    backgroundColor: '#EBF4FF',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
  },
  viewFullAnalysisText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
  // Full analysis modal styles
  fullAnalysisModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    elevation: 1000,
  },
  fullAnalysisContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    margin: 20,
    maxHeight: '90%',
    width: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  fullAnalysisHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  fullAnalysisTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1E293B',
    flex: 1,
  },
  closeAnalysisButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeAnalysisText: {
    fontSize: 18,
    color: '#64748B',
    fontWeight: 'bold',
  },
  fullAnalysisScroll: {
    maxHeight: '80%',
  },
  analysisSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  analysisSectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 12,
  },
  analysisSectionContent: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
  },
  resourceItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#8B5CF6',
  },
  resourceTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  resourceDescription: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 4,
  },
  resourceType: {
    fontSize: 12,
    color: '#8B5CF6',
    fontWeight: '500',
  },
  analysisFooter: {
    padding: 20,
    backgroundColor: '#F8FAFC',
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  analysisFooterText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 16,
  },
  // Professional AI Analysis Modal Styles
  analysisModalHeader: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  analysisHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  analysisHeaderLeft: {
    flex: 1,
  },
  analysisModalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  analysisModalSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
  analysisModalScroll: {
    flex: 1,
    padding: 20,
  },
  analysisCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  cardGradient: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  cardContent: {
    padding: 16,
  },
  emotionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryEmotion: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1E293B',
    letterSpacing: 1,
  },
  intensityBadge: {
    backgroundColor: '#8B5CF6',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  intensityText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  emotionReasoning: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
    fontStyle: 'italic',
  },
  insightGroup: {
    marginBottom: 20,
  },
  insightLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 8,
  },

});

export default AdvancedJournalScreen;