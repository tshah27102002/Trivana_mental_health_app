import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
  StatusBar,
  Vibration,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { journalService, JournalEntry, MoodType, CategoryType, EmotionType } from '../../services/journalService';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import { getUserId } from '../../utils/getUserId';
import { useRewards } from '../../contexts/RewardsContext';
import { ToastManager } from '../../components/RewardToast';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface RouteParams {
  entry?: JournalEntry;
  isEditing?: boolean;
  draftId?: string;
}

const JournalEntryScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { entry, isEditing, draftId } = (route.params as RouteParams) || {};
  const { awardActivity, refreshRewards } = useRewards();
  
  // Refs
  const titleInputRef = useRef<TextInput>(null);
  const contentInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  
  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  
  // Form state
  const [formData, setFormData] = useState({
    title: entry?.title || '',
    content: entry?.content || '',
    mood: entry?.mood || 'neutral' as MoodType,
    moodIntensity: entry?.moodIntensity || 5,
    emotions: entry?.emotions || [] as EmotionType[],
    sleepQuality: entry?.sleepQuality || undefined,
    energyLevel: entry?.energyLevel || undefined,
    stressLevel: entry?.stressLevel || undefined,
    category: entry?.category || 'daily' as CategoryType,
    tags: entry?.tags || [] as string[],
    isPrivate: entry?.isPrivate ?? true,
  });
  
  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showMoodSelector, setShowMoodSelector] = useState(false);
  const [showEmotionSelector, setShowEmotionSelector] = useState(false);
  const [showCategorySelector, setShowCategorySelector] = useState(false);
  const [activeSection, setActiveSection] = useState<'basic' | 'mood' | 'wellness' | 'meta'>('basic');
  const [tagInput, setTagInput] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [startTime] = useState(Date.now());
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  
  // Mood and emotion data
  const moods: { value: MoodType; emoji: string; label: string; color: string }[] = [
    { value: 'very-sad', emoji: '😢', label: 'Very Sad', color: '#3B82F6' },
    { value: 'sad', emoji: '😔', label: 'Sad', color: '#6366F1' },
    { value: 'neutral', emoji: '😐', label: 'Neutral', color: '#6B7280' },
    { value: 'happy', emoji: '😊', label: 'Happy', color: '#10B981' },
    { value: 'very-happy', emoji: '😄', label: 'Very Happy', color: '#F59E0B' },
    { value: 'anxious', emoji: '😰', label: 'Anxious', color: '#EF4444' },
    { value: 'stressed', emoji: '😫', label: 'Stressed', color: '#F97316' },
    { value: 'calm', emoji: '😌', label: 'Calm', color: '#06B6D4' },
    { value: 'excited', emoji: '🤩', label: 'Excited', color: '#8B5CF6' },
    { value: 'grateful', emoji: '🙏', label: 'Grateful', color: '#EC4899' },
  ];
  
  const emotions: { value: EmotionType; emoji: string; label: string }[] = [
    { value: 'joy', emoji: '😊', label: 'Joy' },
    { value: 'love', emoji: '❤️', label: 'Love' },
    { value: 'gratitude', emoji: '🙏', label: 'Gratitude' },
    { value: 'hope', emoji: '✨', label: 'Hope' },
    { value: 'excitement', emoji: '🎉', label: 'Excitement' },
    { value: 'pride', emoji: '🏆', label: 'Pride' },
    { value: 'relief', emoji: '😌', label: 'Relief' },
    { value: 'confidence', emoji: '💪', label: 'Confidence' },
    { value: 'sadness', emoji: '😢', label: 'Sadness' },
    { value: 'anxiety', emoji: '😰', label: 'Anxiety' },
    { value: 'stress', emoji: '😫', label: 'Stress' },
    { value: 'anger', emoji: '😠', label: 'Anger' },
    { value: 'fear', emoji: '😨', label: 'Fear' },
    { value: 'disappointment', emoji: '😞', label: 'Disappointment' },
    { value: 'shame', emoji: '😳', label: 'Shame' },
    { value: 'guilt', emoji: '😔', label: 'Guilt' },
    { value: 'loneliness', emoji: '😞', label: 'Loneliness' },
    { value: 'calm', emoji: '😌', label: 'Calm' },
  ];
  
  const categories: { value: CategoryType; icon: string; label: string; color: string }[] = [
    { value: 'daily', icon: 'calendar-outline', label: 'Daily', color: '#6366F1' },
    { value: 'reflection', icon: 'bulb-outline', label: 'Reflection', color: '#8B5CF6' },
    { value: 'gratitude', icon: 'heart-outline', label: 'Gratitude', color: '#EC4899' },
    { value: 'goal', icon: 'flag-outline', label: 'Goal', color: '#10B981' },
    { value: 'challenge', icon: 'fitness-outline', label: 'Challenge', color: '#F59E0B' },
    { value: 'achievement', icon: 'trophy-outline', label: 'Achievement', color: '#F97316' },
    { value: 'dream', icon: 'moon-outline', label: 'Dream', color: '#3B82F6' },
    { value: 'memory', icon: 'camera-outline', label: 'Memory', color: '#06B6D4' },
    { value: 'therapy', icon: 'medical-outline', label: 'Therapy', color: '#EF4444' },
    { value: 'other', icon: 'ellipsis-horizontal-outline', label: 'Other', color: '#6B7280' },
  ];

  useEffect(() => {
    loadDraftIfExists();
    startEntranceAnimation();
    
    // Auto-save timer
    const autoSaveInterval = setInterval(() => {
      if (autoSaveEnabled && (formData.title || formData.content)) {
        saveDraft();
      }
    }, 30000); // Auto-save every 30 seconds
    
    return () => clearInterval(autoSaveInterval);
  }, []);

  useEffect(() => {
    // Update word count
    const words = formData.content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  }, [formData.content]);

  const loadDraftIfExists = async () => {
    if (draftId) {
      try {
        const drafts = await journalService.getDrafts();
        const draft = drafts[draftId];
        if (draft) {
          setFormData(prev => ({ ...prev, ...draft }));
        }
      } catch (error) {
        console.error('Failed to load draft:', error);
      }
    }
  };

  const startEntranceAnimation = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const saveDraft = async () => {
    try {
      await journalService.saveDraft({
        ...formData,
        _id: draftId || `draft_${Date.now()}`,
      });
    } catch (error) {
      console.error('Failed to save draft:', error);
    }
  };

  const handleSave = async () => {
    if (!formData.title.trim() || !formData.content.trim()) {
      Alert.alert('Missing Information', 'Please provide both a title and content for your journal entry.');
      return;
    }

    setIsSaving(true);
    Vibration.vibrate(50);

    try {
      const writingTime = Math.floor((Date.now() - startTime) / 1000);
      
      const journalData = {
        ...formData,
        writingTime,
        entryDate: new Date(),
      };

      let savedJournalId: string | undefined;

      let rewardErrorMessage = null;

      console.log('📘 [JournalEntry] About to save journal');
      console.log('📘 [JournalEntry] isEditing:', isEditing);
      console.log('📘 [JournalEntry] entry?._id:', entry?._id);

      if (isEditing && entry?._id) {
        console.log('📘 [JournalEntry] Taking UPDATE path');
        await journalService.updateJournal(entry._id, journalData);
        savedJournalId = entry._id;
      } else {
        console.log('📘 [JournalEntry] Taking CREATE path');
        const result = await journalService.createJournal(journalData);
        console.log('📘 [JournalEntry] Create result:', result);
        savedJournalId = result._id || `journal-${Date.now()}`;
        // Check if backend returned a reward error (e.g., daily limit reached)
        rewardErrorMessage = result.rewardError;
      }

      console.log('📘 [JournalEntry] Saved successfully, ID:', savedJournalId);

      // Delete draft if it exists
      if (draftId) {
        await journalService.deleteDraft(draftId);
      }

      // Index journal entries into RAG system for chatbot
      try {
        const userId = await getUserId();
        if (userId) {
          console.log('📔 Indexing journal entries into RAG after save...');
          await OnDeviceRAGService.indexJournalEntries(userId, 50);
          console.log('✅ Journal entries indexed successfully');
        }
      } catch (ragError) {
        console.warn('⚠️ Could not index journal into RAG:', ragError);
      }

      // NOTE: Backend already awards rewards in journalController.createJournal()
      // We just need to refresh rewards to update UI
      if (!isEditing) {
        try {
          // Refresh rewards to get latest data from backend
          await refreshRewards();
        } catch (rewardError) {
          console.error('Failed to refresh rewards after journal save:', rewardError);
        }
      }

      // Display reward error if present (e.g., daily limit reached)
      if (rewardErrorMessage) {
        Alert.alert(
          'Journal Saved',
          `Your journal entry was saved successfully, but rewards could not be awarded: ${rewardErrorMessage}`,
          [{ text: 'OK' }]
        );
      }

      // Success feedback
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.1,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();

      setTimeout(() => {
        navigation.goBack();
      }, 300);

    } catch (error) {
      console.error('Save journal error:', error);
      Alert.alert('Save Failed', 'Unable to save your journal entry. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const updateFormData = useCallback((field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  const toggleEmotion = useCallback((emotion: EmotionType) => {
    setFormData(prev => ({
      ...prev,
      emotions: prev.emotions.includes(emotion)
        ? prev.emotions.filter(e => e !== emotion)
        : [...prev.emotions, emotion]
    }));
    Vibration.vibrate(30);
  }, []);

  const addTag = useCallback(() => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !formData.tags.includes(tag)) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, tag]
      }));
      setTagInput('');
    }
  }, [tagInput, formData.tags]);

  const removeTag = useCallback((tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  }, []);

  const getCurrentMood = () => moods.find(m => m.value === formData.mood) || moods[2];
  const getCurrentCategory = () => categories.find(c => c.value === formData.category) || categories[0];

  const renderSectionTabs = () => (
    <View style={styles.sectionTabs}>
      {[
        { key: 'basic', icon: 'document-text-outline', label: 'Write' },
        { key: 'mood', icon: 'happy-outline', label: 'Mood' },
        { key: 'wellness', icon: 'fitness-outline', label: 'Wellness' },
        { key: 'meta', icon: 'pricetag-outline', label: 'Tags' },
      ].map((section) => (
        <TouchableOpacity
          key={section.key}
          style={[
            styles.sectionTab,
            activeSection === section.key && styles.sectionTabActive
          ]}
          onPress={() => setActiveSection(section.key as any)}
          activeOpacity={0.7}
        >
          <Icon 
            name={section.icon} 
            size={20} 
            color={activeSection === section.key ? '#FFFFFF' : '#6B7280'} 
          />
          <Text style={[
            styles.sectionTabText,
            activeSection === section.key && styles.sectionTabTextActive
          ]}>
            {section.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderBasicSection = () => (
    <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
      {/* Title Input */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Title</Text>
        <AdvancedSpeechInput
          inputId="journal-title"
          value={formData.title}
          onChangeText={(text) => updateFormData('title', text)}
          placeholder="What's on your mind?"
          multiline={false}
          numberOfLines={1}
          maxLength={100}
          style={styles.titleInputContainer}
        />
      </View>

      {/* Content Input */}
      <View style={styles.inputContainer}>
        <View style={styles.contentHeader}>
          <Text style={styles.inputLabel}>Your thoughts</Text>
          <Text style={styles.wordCount}>{wordCount} words</Text>
        </View>
        <AdvancedSpeechInput
          inputId="journal-content"
          value={formData.content}
          onChangeText={(text) => updateFormData('content', text)}
          placeholder="Write your thoughts, feelings, or experiences here..."
          multiline={true}
          numberOfLines={8}
          maxLength={5000}
          style={styles.contentInputContainer}
        />
      </View>
    </Animated.View>
  );

  const renderMoodSection = () => (
    <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
      {/* Mood Selector */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>How are you feeling?</Text>
        <View style={styles.moodGrid}>
          {moods.map((mood) => (
            <TouchableOpacity
              key={mood.value}
              style={[
                styles.moodOption,
                formData.mood === mood.value && styles.moodOptionSelected,
                { borderColor: mood.color }
              ]}
              onPress={() => {
                updateFormData('mood', mood.value);
                Vibration.vibrate(30);
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.moodEmoji}>{mood.emoji}</Text>
              <Text style={[
                styles.moodLabel,
                formData.mood === mood.value && styles.moodLabelSelected
              ]}>
                {mood.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Mood Intensity */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>
          Intensity: {formData.moodIntensity}/10
        </Text>
        <View style={styles.intensitySlider}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((intensity) => (
            <TouchableOpacity
              key={intensity}
              style={[
                styles.intensityDot,
                intensity <= formData.moodIntensity && styles.intensityDotActive,
                { backgroundColor: intensity <= formData.moodIntensity ? getCurrentMood().color : '#E5E7EB' }
              ]}
              onPress={() => {
                updateFormData('moodIntensity', intensity);
                Vibration.vibrate(20);
              }}
            />
          ))}
        </View>
      </View>

      {/* Emotions */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>What emotions are you experiencing?</Text>
        <View style={styles.emotionGrid}>
          {emotions.map((emotion) => (
            <TouchableOpacity
              key={emotion.value}
              style={[
                styles.emotionChip,
                formData.emotions.includes(emotion.value) && styles.emotionChipSelected
              ]}
              onPress={() => toggleEmotion(emotion.value)}
              activeOpacity={0.7}
            >
              <Text style={styles.emotionEmoji}>{emotion.emoji}</Text>
              <Text style={[
                styles.emotionLabel,
                formData.emotions.includes(emotion.value) && styles.emotionLabelSelected
              ]}>
                {emotion.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Animated.View>
  );

  const renderWellnessSection = () => (
    <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
      {/* Sleep Quality */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>
          Sleep Quality {formData.sleepQuality ? `(${formData.sleepQuality}/10)` : '(optional)'}
        </Text>
        <View style={styles.wellnessSlider}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((value) => (
            <TouchableOpacity
              key={value}
              style={[
                styles.wellnessDot,
                value <= (formData.sleepQuality || 0) && styles.wellnessDotActive
              ]}
              onPress={() => {
                updateFormData('sleepQuality', value);
                Vibration.vibrate(20);
              }}
            >
              <Text style={styles.wellnessValue}>{value}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Energy Level */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>
          Energy Level {formData.energyLevel ? `(${formData.energyLevel}/10)` : '(optional)'}
        </Text>
        <View style={styles.wellnessSlider}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((value) => (
            <TouchableOpacity
              key={value}
              style={[
                styles.wellnessDot,
                value <= (formData.energyLevel || 0) && styles.wellnessDotActive
              ]}
              onPress={() => {
                updateFormData('energyLevel', value);
                Vibration.vibrate(20);
              }}
            >
              <Text style={styles.wellnessValue}>{value}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Stress Level */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>
          Stress Level {formData.stressLevel ? `(${formData.stressLevel}/10)` : '(optional)'}
        </Text>
        <View style={styles.wellnessSlider}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((value) => (
            <TouchableOpacity
              key={value}
              style={[
                styles.wellnessDot,
                value <= (formData.stressLevel || 0) && styles.wellnessDotActive
              ]}
              onPress={() => {
                updateFormData('stressLevel', value);
                Vibration.vibrate(20);
              }}
            >
              <Text style={styles.wellnessValue}>{value}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Animated.View>
  );

  const renderMetaSection = () => (
    <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
      {/* Category */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Category</Text>
        <View style={styles.categoryGrid}>
          {categories.map((category) => (
            <TouchableOpacity
              key={category.value}
              style={[
                styles.categoryOption,
                formData.category === category.value && styles.categoryOptionSelected,
                { borderColor: category.color }
              ]}
              onPress={() => {
                updateFormData('category', category.value);
                Vibration.vibrate(30);
              }}
              activeOpacity={0.7}
            >
              <Icon 
                name={category.icon} 
                size={24} 
                color={formData.category === category.value ? category.color : '#6B7280'} 
              />
              <Text style={[
                styles.categoryLabel,
                formData.category === category.value && styles.categoryLabelSelected
              ]}>
                {category.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Tags */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Tags</Text>
        <View style={styles.tagInputContainer}>
          <TextInput
            style={styles.tagInput}
            value={tagInput}
            onChangeText={setTagInput}
            placeholder="Add a tag..."
            placeholderTextColor="#9CA3AF"
            onSubmitEditing={addTag}
            returnKeyType="done"
          />
          <TouchableOpacity style={styles.tagAddButton} onPress={addTag}>
            <Icon name="add" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        
        {formData.tags.length > 0 && (
          <View style={styles.tagsList}>
            {formData.tags.map((tag, index) => (
              <TouchableOpacity
                key={index}
                style={styles.tag}
                onPress={() => removeTag(tag)}
              >
                <Text style={styles.tagText}>{tag}</Text>
                <Icon name="close" size={16} color="#6B7280" />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Privacy Toggle */}
      <View style={styles.inputContainer}>
        <TouchableOpacity
          style={styles.privacyToggle}
          onPress={() => updateFormData('isPrivate', !formData.isPrivate)}
          activeOpacity={0.7}
        >
          <View style={styles.privacyToggleLeft}>
            <Icon 
              name={formData.isPrivate ? 'lock-closed' : 'lock-open'} 
              size={20} 
              color={formData.isPrivate ? '#10B981' : '#6B7280'} 
            />
            <Text style={styles.privacyToggleText}>
              {formData.isPrivate ? 'Private' : 'Shared'}
            </Text>
          </View>
          <View style={[
            styles.privacyToggleSwitch,
            formData.isPrivate && styles.privacyToggleSwitchActive
          ]}>
            <View style={[
              styles.privacyToggleIndicator,
              formData.isPrivate && styles.privacyToggleIndicatorActive
            ]} />
          </View>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );

  return (
    <SpeechProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#6366F1" />
      
      {/* Header */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="chevron-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>
              {isEditing ? 'Edit Entry' : 'New Journal Entry'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {new Date().toLocaleDateString('en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            </Text>
          </View>
          
          <TouchableOpacity 
            style={[styles.headerButton, styles.saveButton]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <Icon name="ellipsis-horizontal" size={24} color="#FFFFFF" />
            ) : (
              <Icon name="checkmark" size={24} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Section Tabs */}
      {renderSectionTabs()}

      {/* Content */}
      <KeyboardAvoidingView 
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <Animated.View style={[
          styles.contentContainer,
          { 
            transform: [
              { translateY: slideAnim },
              { scale: scaleAnim }
            ]
          }
        ]}>
          <ScrollView
            ref={scrollViewRef}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {activeSection === 'basic' && renderBasicSection()}
            {activeSection === 'mood' && renderMoodSection()}
            {activeSection === 'wellness' && renderWellnessSection()}
            {activeSection === 'meta' && renderMetaSection()}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </SpeechProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
  saveButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  sectionTabs: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    paddingHorizontal: 4,
  },
  sectionTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginHorizontal: 2,
  },
  sectionTabActive: {
    backgroundColor: '#6366F1',
  },
  sectionTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginLeft: 6,
  },
  sectionTabTextActive: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  section: {
    flex: 1,
  },
  inputContainer: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  titleInputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
  },
  titleInput: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    backgroundColor: 'transparent',
  },
  contentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  wordCount: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  contentInputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
  },
  contentInput: {
    fontSize: 16,
    color: '#374151',
    minHeight: 200,
    backgroundColor: 'transparent',
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginHorizontal: -4,
  },
  moodOption: {
    width: (SCREEN_WIDTH - 64) / 3,
    aspectRatio: 1,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    marginBottom: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  moodOptionSelected: {
    borderWidth: 3,
    backgroundColor: 'rgba(99, 102, 241, 0.05)',
  },
  moodEmoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  moodLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    textAlign: 'center',
  },
  moodLabelSelected: {
    color: '#374151',
  },
  intensitySlider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  intensityDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E5E7EB',
  },
  intensityDotActive: {
    backgroundColor: '#6366F1',
  },
  emotionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  emotionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emotionChipSelected: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  emotionEmoji: {
    fontSize: 16,
    marginRight: 6,
  },
  emotionLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
  },
  emotionLabelSelected: {
    color: '#FFFFFF',
  },
  wellnessSlider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  wellnessDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  wellnessDotActive: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  wellnessValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginHorizontal: -4,
  },
  categoryOption: {
    width: (SCREEN_WIDTH - 64) / 3,
    aspectRatio: 1.2,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    marginBottom: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  categoryOptionSelected: {
    borderWidth: 3,
    backgroundColor: 'rgba(99, 102, 241, 0.05)',
  },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
  },
  categoryLabelSelected: {
    color: '#374151',
  },
  tagInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
  },
  tagInput: {
    flex: 1,
    padding: 16,
    fontSize: 16,
    color: '#374151',
  },
  tagAddButton: {
    backgroundColor: '#6366F1',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 4,
    borderRadius: 12,
  },
  tagsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    marginHorizontal: -4,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginHorizontal: 4,
    marginBottom: 8,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6B7280',
    marginRight: 6,
  },
  privacyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  privacyToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  privacyToggleText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginLeft: 12,
  },
  privacyToggleSwitch: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E5E7EB',
    position: 'relative',
  },
  privacyToggleSwitchActive: {
    backgroundColor: '#10B981',
  },
  privacyToggleIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    position: 'absolute',
    top: 2,
    left: 2,
  },
  privacyToggleIndicatorActive: {
    left: 22,
  },
});

export default JournalEntryScreen;