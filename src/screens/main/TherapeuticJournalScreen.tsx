import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  TextInput,
  Modal,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { JournalStackParamList } from '../../types/navigation';
import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { pointsService } from '../../services/pointsService';
import { toastService } from '../../services/toastService';
import { therapeuticJournalAPI } from '../../services/api';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';
import UnifiedDatabaseService from '../../services/UnifiedDatabaseService';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import RAGIndexManager from '../../services/RAGIndexManager';
import { getUserId } from '../../utils/getUserId';
import WellnessProbeService from '../../services/WellnessProbeService';
import { useWellnessCard } from '../../contexts/WellnessCardContext';

// iOS Components
import {
  IOSTherapeuticHeader,
  IOSTherapeuticPromptModal,
} from '../../components/journal/ios';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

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
  // Category backgrounds
  emotionBg: '#EDE9FE',
  anxietyBg: '#FEF3C7',
  mindfulnessBg: '#D1FAE5',
  cbtBg: '#DBEAFE',
  traumaBg: '#FCE7F3',
  relationshipBg: '#FEF9C3',
};

// Re-export from shared data file for backwards compatibility
export type { TherapeuticPrompt, PromptCategory } from '../../data/therapeuticPrompts';
export { therapeuticPrompts } from '../../data/therapeuticPrompts';
import type { TherapeuticPrompt, PromptCategory } from '../../data/therapeuticPrompts';
import { therapeuticPrompts } from '../../data/therapeuticPrompts';

export interface JournalEntry {
  id: string;
  promptId: string;
  promptTitle: string;
  category: PromptCategory;
  responses: { [questionIndex: number]: string };
  questions?: { [key: string]: string };
  completedAt: Date;
  timeSpent: number; // seconds
  moodBefore?: number;
  moodAfter?: number;
  insights?: string;
  nextSteps?: string;
  pendingSync?: boolean; // For offline-first functionality
}


const TherapeuticJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<JournalStackParamList>>();
  const { showCard } = useWellnessCard();

  // State management
  const [selectedCategory, setSelectedCategory] = useState<PromptCategory | 'all'>('all');
  const [selectedPrompt, setSelectedPrompt] = useState<TherapeuticPrompt | null>(null);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<{ [key: number]: string }>({});
  const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);
  const [moodBefore, setMoodBefore] = useState<number>(3);
  const [completedPrompts, setCompletedPrompts] = useState<string[]>([]);

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    loadCompletedPrompts();
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const loadCompletedPrompts = async () => {
    try {
      // Try to load from database first
      const response = await therapeuticJournalAPI.getDailyCompletions();
      if (response.success) {
        setCompletedPrompts(response.data.completedPrompts || []);
        console.log('✅ Loaded completed prompts from database');
        return;
      }
    } catch (error) {
      // Expected when backend routes don't exist yet
      if (error.response?.status === 404) {
        console.log('📱 Backend routes not implemented yet, using local storage');
      } else {
        console.warn('Database connection issue, falling back to local storage:', error.message);
      }
    }

    // Fallback to local storage (this is normal for now)
    try {
      const stored = await AsyncStorage.getItem('therapeutic_journal_completed');
      if (stored) {
        const completed = JSON.parse(stored);
        const today = new Date().toDateString();
        setCompletedPrompts(completed[today] || []);
        console.log('📱 Loaded completed prompts from local storage');
      }
    } catch (localError) {
      console.error('Local storage fallback failed:', localError);
    }
  };

  const categories = {
    all: { title: 'All Prompts', icon: 'library-outline', color: '#4C1D95' },
    emotion_processing: { title: 'Emotion Processing', icon: 'heart-outline', color: '#BE185D' },
    anxiety_depression: { title: 'Anxiety & Depression', icon: 'shield-outline', color: '#1E3A8A' },
    mindfulness_gratitude: { title: 'Mindfulness & Gratitude', icon: 'leaf-outline', color: '#059669' },
    cbt_therapy: { title: 'CBT Therapy', icon: 'bulb-outline', color: '#1E40AF' },
  };

  const filteredPrompts = selectedCategory === 'all'
    ? therapeuticPrompts
    : therapeuticPrompts.filter(p => p.category === selectedCategory);

  const startPrompt = (prompt: TherapeuticPrompt) => {
    if (completedPrompts.includes(prompt.id)) {
      toastService.show({
        title: 'Already Completed',
        message: 'You\'ve already completed this prompt today. Try a different one or come back tomorrow!',
        type: 'warning'
      });
      return;
    }

    setSelectedPrompt(prompt);
    setCurrentQuestionIndex(0);
    setResponses({});
    setSessionStartTime(new Date());
    setShowPromptModal(true);
  };

  const handleResponseChange = (text: string) => {
    setResponses(prev => ({
      ...prev,
      [currentQuestionIndex]: text
    }));
  };

  const goToNextQuestion = () => {
    if (selectedPrompt && currentQuestionIndex < selectedPrompt.questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const goToPreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const completePrompt = async () => {
    if (!selectedPrompt || !sessionStartTime) return;

    try {
      const timeSpent = Math.floor((new Date().getTime() - sessionStartTime.getTime()) / 1000);

      // Create questions object with same keys as responses
      const questions: { [key: string]: string } = {};
      Object.keys(responses).forEach(key => {
        const questionIndex = parseInt(key);
        questions[key] = selectedPrompt.questions[questionIndex] || `Question ${questionIndex + 1}`;
      });

      const now = new Date();
      const entryData = {
        promptId: selectedPrompt.id,
        promptTitle: selectedPrompt.title,
        category: selectedPrompt.category,
        responses,
        questions,
        timeSpent,
        moodBefore,
        sessionDate: now.toISOString().split('T')[0],
        completedAt: now.toISOString()
      };

      // Save locally (no backend — context is served from SQLite + RAG below)
      const entryId = Date.now().toString();
      const entry: JournalEntry = {
        id: entryId,
        promptId: selectedPrompt.id,
        promptTitle: selectedPrompt.title,
        category: selectedPrompt.category,
        responses,
        questions,
        completedAt: new Date(),
        timeSpent,
        moodBefore,
      };

      const stored = await AsyncStorage.getItem('therapeutic_journal_entries');
      const entries: JournalEntry[] = stored ? JSON.parse(stored) : [];
      entries.unshift(entry);
      await AsyncStorage.setItem('therapeutic_journal_entries', JSON.stringify(entries));

      // Mark as completed
      const completedStored = await AsyncStorage.getItem('therapeutic_journal_completed');
      const completedData = completedStored ? JSON.parse(completedStored) : {};
      const today = new Date().toDateString();
      if (!completedData[today]) completedData[today] = [];
      completedData[today].push(selectedPrompt.id);
      await AsyncStorage.setItem('therapeutic_journal_completed', JSON.stringify(completedData));

      // Build Q&A content (used for SQLite, RAG, and journal list display)
      const qaPairs = Object.keys(responses)
        .sort((a, b) => parseInt(a) - parseInt(b))
        .map(key => {
          const idx = parseInt(key);
          const question = selectedPrompt.questions[idx] || `Question ${idx + 1}`;
          const answer = responses[idx] || '';
          return `Q: ${question}\nA: ${answer}`;
        });
      const allResponses = [
        `Therapy Session: ${selectedPrompt.title}`,
        `Category: ${selectedPrompt.category.replace(/_/g, ' ')}`,
        `Date: ${new Date().toLocaleDateString()}`,
        `Mood before session: ${moodBefore}/10`,
        '',
        ...qaPairs,
      ].join('\n');

      // Save to journalEntries for journal list + JournalRead (no userId needed)
      try {
        const journalListEntry = {
          id: entryId,
          title: selectedPrompt.title,
          content: allResponses,
          type: 'therapeutic',
          mood: moodBefore,
          tags: [selectedPrompt.category.replace(/_/g, ' ')],
          gratitude: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          wordCount: allResponses.trim().split(/\s+/).filter((w: string) => w.length > 0).length,
          isFavorite: false,
        };
        const existingJournals = await AsyncStorage.getItem('journalEntries');
        const journalList = existingJournals ? JSON.parse(existingJournals) : [];
        journalList.unshift(journalListEntry);
        await AsyncStorage.setItem('journalEntries', JSON.stringify(journalList));
      } catch (listError) {
        console.warn('[TherapeuticJournal] journalEntries save failed:', listError);
      }

      // Save to SQLite + RAG (scoped by userId for Vana context)
      try {
        const sqliteUserId = await getUserId();
        if (sqliteUserId) {
          await UnifiedDatabaseService.saveJournalIndex({
            id: entryId,
            userId: sqliteUserId,
            journalType: 'therapeutic',
            title: selectedPrompt.title,
            contentPreview: allResponses?.substring(0, 500) || '',
            moodBefore,
            moodAfter,
            wordCount: allResponses.trim().split(/\s+/).filter((w: string) => w.length > 0).length,
            createdAt: Date.now(),
          });

          OnDeviceRAGService.addDocument(
            allResponses,
            'therapy_session',
            `therapy_session_${entryId}`,
            ['therapy_session', 'therapeutic', selectedPrompt.category],
            true,
            sqliteUserId
          ).catch(e => console.warn('[TherapeuticJournal] RAG index failed:', e));
          RAGIndexManager.queueRebuild(sqliteUserId);
          setTimeout(() => {
            WellnessProbeService.checkAndRecommend(sqliteUserId, 'journal', showCard, allResponses);
          }, 2000);
        }
      } catch (sqliteError) {
        console.warn('[TherapeuticJournal] SQLite/RAG save failed:', sqliteError);
      }

      // Award points
      const pointsResult = await pointsService.awardPoints(
        'Therapeutic Journaling',
        'journal',
        `Completed: ${selectedPrompt.title}`
      );

      if (pointsResult.success) {
        toastService.show({
          title: '🧠 Therapeutic Journal Complete!',
          message: `Great work on your emotional wellness! You earned ${pointsResult.pointsAwarded} points.`,
          type: 'success',
          vibrate: true
        });
      }

      // Update local state
      setCompletedPrompts(prev => [...prev, selectedPrompt.id]);
      setShowPromptModal(false);
      setSelectedPrompt(null);

    } catch (error) {
      console.error('Failed to save therapeutic journal entry:', error);
      toastService.show({
        title: 'Error',
        message: 'Failed to save your journal entry. Please try again.',
        type: 'error'
      });
    }
  };

  const renderCategoryFilter = () => (
    <View style={styles.categoryContainer}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {Object.entries(categories).map(([key, category]) => (
          <TouchableOpacity
            key={key}
            style={[
              styles.categoryButton,
              selectedCategory === key && styles.selectedCategoryButton
            ]}
            onPress={() => setSelectedCategory(key as any)}
          >
            <Icon
              name={category.icon}
              size={20}
              color={selectedCategory === key ? '#FFFFFF' : category.color}
            />
            <Text style={[
              styles.categoryText,
              selectedCategory === key && styles.selectedCategoryText
            ]}>
              {category.title}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  // iOS prompt card render
  const renderIOSPromptCard = (prompt: TherapeuticPrompt) => {
    const isCompleted = completedPrompts.includes(prompt.id);
    const getCategoryBg = () => {
      switch (prompt.category) {
        case 'emotion_processing': return IOS_COLORS.emotionBg;
        case 'anxiety_depression': return IOS_COLORS.anxietyBg;
        case 'mindfulness_gratitude': return IOS_COLORS.mindfulnessBg;
        case 'cbt_therapy': return IOS_COLORS.cbtBg;
        case 'trauma_healing': return IOS_COLORS.traumaBg;
        case 'relationship_dynamics': return IOS_COLORS.relationshipBg;
        default: return '#F1F5F9';
      }
    };

    return (
      <TouchableOpacity
        key={prompt.id}
        style={styles.iosPromptCard}
        onPress={() => startPrompt(prompt)}
        disabled={isCompleted}
      >
        <View style={[styles.iosPromptIconContainer, { backgroundColor: isCompleted ? '#E5E7EB' : getCategoryBg() }]}>
          <Icon name={prompt.icon} size={24} color={isCompleted ? '#9CA3AF' : prompt.color[0]} />
        </View>
        <View style={styles.iosPromptContent}>
          <View style={styles.iosPromptHeader}>
            <Text style={[styles.iosPromptTitle, isCompleted && styles.iosCompletedTitle]}>
              {prompt.title}
            </Text>
            {isCompleted && <Icon name="checkmark-circle" size={18} color="#10B981" />}
          </View>
          <Text style={[styles.iosPromptDescription, isCompleted && styles.iosCompletedDesc]}>
            {prompt.description}
          </Text>
          <View style={styles.iosPromptMeta}>
            <View style={styles.iosMetaItem}>
              <Icon name="time-outline" size={14} color={IOS_COLORS.textMuted} />
              <Text style={styles.iosMetaText}>{prompt.estimatedTime} min</Text>
            </View>
            <View style={[styles.iosDifficultyBadge, { backgroundColor: getCategoryBg() }]}>
              <Text style={styles.iosDifficultyText}>{prompt.difficulty}</Text>
            </View>
          </View>
        </View>
        <Icon name="chevron-forward" size={20} color={IOS_COLORS.textMuted} />
      </TouchableOpacity>
    );
  };

  // Android prompt card render (original)
  const renderPromptCard = (prompt: TherapeuticPrompt) => {
    // Use iOS design on iOS
    if (Platform.OS === 'ios') {
      return renderIOSPromptCard(prompt);
    }

    const isCompleted = completedPrompts.includes(prompt.id);

    return (
      <TouchableOpacity
        key={prompt.id}
        style={[styles.promptCard, isCompleted && styles.completedPromptCard]}
        onPress={() => startPrompt(prompt)}
        disabled={isCompleted}
      >
        <LinearGradient
          colors={isCompleted ? ['#E0E0E0', '#BDBDBD'] : prompt.color}
          style={styles.promptGradient}
        >
          <View style={styles.promptHeader}>
            <Icon
              name={prompt.icon}
              size={24}
              color={isCompleted ? '#757575' : '#FFFFFF'}
            />
            <Text style={[styles.promptTitle, isCompleted && styles.completedPromptTitle]}>
              {prompt.title}
            </Text>
            {isCompleted && (
              <Icon name="checkmark-circle" size={20} color="#4CAF50" />
            )}
          </View>

          <Text style={[styles.promptDescription, isCompleted && styles.completedPromptDescription]}>
            {prompt.description}
          </Text>

          <View style={styles.promptMeta}>
            <View style={styles.metaItem}>
              <Icon name="time-outline" size={16} color={isCompleted ? '#757575' : '#FFFFFF'} />
              <Text style={[styles.metaText, isCompleted && styles.completedMetaText]}>
                {prompt.estimatedTime} min
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Icon name="bar-chart-outline" size={16} color={isCompleted ? '#757575' : '#FFFFFF'} />
              <Text style={[styles.metaText, isCompleted && styles.completedMetaText]}>
                {prompt.difficulty}
              </Text>
            </View>
          </View>

          <View style={styles.benefitsContainer}>
            {prompt.benefits.slice(0, 2).map((benefit, index) => (
              <View key={index} style={[styles.benefitTag, isCompleted && styles.completedBenefitTag]}>
                <Text style={[styles.benefitText, isCompleted && styles.completedBenefitText]}>
                  {benefit}
                </Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  const renderPromptModal = () => {
    if (!selectedPrompt) return null;

    const currentQuestion = selectedPrompt.questions[currentQuestionIndex];
    const isLastQuestion = currentQuestionIndex === selectedPrompt.questions.length - 1;
    const progress = ((currentQuestionIndex + 1) / selectedPrompt.questions.length) * 100;

    return (
      <Modal
        visible={showPromptModal}
        animationType="slide"
        presentationStyle="fullScreen"
      >
        <LinearGradient
          colors={selectedPrompt.color}
          style={styles.modalContainer}
        >
          <StatusBar barStyle="light-content" />

          {/* Header */}
          <View style={[styles.modalHeader, { paddingTop: insets.top + 10 }]}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowPromptModal(false)}
            >
              <Icon name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <View style={styles.modalTitleContainer}>
              <Text style={styles.modalTitle}>{selectedPrompt.title}</Text>
              <Text style={styles.modalSubtitle}>
                Question {currentQuestionIndex + 1} of {selectedPrompt.questions.length}
              </Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
          </View>

          {/* Question Content */}
          <ScrollView style={styles.questionContainer}>
            <Text style={styles.questionText}>{currentQuestion}</Text>

            {selectedPrompt.tips && currentQuestionIndex === 0 && (
              <View style={styles.tipsContainer}>
                <Text style={styles.tipsTitle}>💡 Tips:</Text>
                {selectedPrompt.tips.map((tip, index) => (
                  <Text key={index} style={styles.tipText}>• {tip}</Text>
                ))}
              </View>
            )}

            <AdvancedSpeechInput
              value={responses[currentQuestionIndex] || ''}
              onChangeText={handleResponseChange}
              placeholder="Write or speak your thoughts here..."
              multiline={true}
              style={styles.responseInputContainer}
              inputId={`therapeutic-q${currentQuestionIndex}`}
            />
          </ScrollView>

          {/* Navigation */}
          <View style={styles.navigationContainer}>
            <TouchableOpacity
              style={[styles.navButton, currentQuestionIndex === 0 && styles.disabledButton]}
              onPress={goToPreviousQuestion}
              disabled={currentQuestionIndex === 0}
            >
              <Icon name="chevron-back" size={20} color="#FFFFFF" />
              <Text style={styles.navButtonText}>Previous</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.navButton,
                styles.primaryNavButton,
                (!responses[currentQuestionIndex] || responses[currentQuestionIndex].trim().length < 10) && styles.disabledButton
              ]}
              onPress={isLastQuestion ? completePrompt : goToNextQuestion}
              disabled={!responses[currentQuestionIndex] || responses[currentQuestionIndex].trim().length < 10}
            >
              <Text style={styles.navButtonText}>
                {isLastQuestion ? 'Complete' : 'Next'}
              </Text>
              {!isLastQuestion && <Icon name="chevron-forward" size={20} color="#FFFFFF" />}
              {isLastQuestion && <Icon name="checkmark" size={20} color="#FFFFFF" />}
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </Modal>
    );
  };

  // ============ iOS RENDER ============
  if (Platform.OS === 'ios') {
    return (
      <SpeechProvider>
        <View style={styles.container}>
          <StatusBar barStyle="dark-content" />

          {/* iOS Header */}
          <IOSTherapeuticHeader
            onBackPress={() => navigation.goBack()}
            onHistoryPress={() => navigation.navigate('TherapyHistory')}
          />

          <Animated.View
            style={[
              styles.content,
              { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }
            ]}
          >
            {renderCategoryFilter()}

            <ScrollView
              style={styles.promptsList}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.sectionTitle}>
                {selectedCategory === 'all' ? 'All Therapeutic Prompts' : categories[selectedCategory as keyof typeof categories].title}
              </Text>
              <Text style={styles.sectionSubtitle}>
                Complete one prompt per day to earn points and build emotional awareness
              </Text>

              {filteredPrompts.map(renderIOSPromptCard)}

              <View style={styles.bottomSpacing} />
            </ScrollView>
          </Animated.View>

          {/* iOS Prompt Modal */}
          {selectedPrompt && (
            <IOSTherapeuticPromptModal
              visible={showPromptModal}
              promptTitle={selectedPrompt.title}
              promptColor={selectedPrompt.color}
              currentQuestionIndex={currentQuestionIndex}
              totalQuestions={selectedPrompt.questions.length}
              currentQuestion={selectedPrompt.questions[currentQuestionIndex]}
              tips={selectedPrompt.tips}
              response={responses[currentQuestionIndex] || ''}
              onResponseChange={handleResponseChange}
              onClose={() => setShowPromptModal(false)}
              onPrevious={goToPreviousQuestion}
              onNext={goToNextQuestion}
              onComplete={completePrompt}
              isPreviousDisabled={currentQuestionIndex === 0}
              isNextDisabled={!responses[currentQuestionIndex] || responses[currentQuestionIndex].trim().length < 10}
              isLastQuestion={currentQuestionIndex === selectedPrompt.questions.length - 1}
            />
          )}
        </View>
      </SpeechProvider>
    );
  }

  // ============ ANDROID RENDER ============
  return (
    <SpeechProvider>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />

        {/* Header */}
        <LinearGradient
          colors={['#667eea', '#764ba2']}
          style={[styles.header, { paddingTop: insets.top + 10 }]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Therapeutic Journaling</Text>
            <Text style={styles.headerSubtitle}>Evidence-based prompts for emotional wellness</Text>
          </View>

          <TouchableOpacity
            style={styles.historyButton}
            onPress={() => navigation.navigate('TherapyHistory')}
          >
            <Icon name="library" size={22} color="#FFFFFF" />
            <Text style={styles.historyButtonText}>History</Text>
          </TouchableOpacity>
        </LinearGradient>

        <Animated.View
          style={[
            styles.content,
            { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }
          ]}
        >
          {renderCategoryFilter()}

          <ScrollView
            style={styles.promptsList}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionTitle}>
              {selectedCategory === 'all' ? 'All Therapeutic Prompts' : categories[selectedCategory as keyof typeof categories].title}
            </Text>
            <Text style={styles.sectionSubtitle}>
              Complete one prompt per day to earn points and build emotional awareness
            </Text>

            {filteredPrompts.map(renderPromptCard)}

            <View style={styles.bottomSpacing} />
          </ScrollView>
        </Animated.View>

        {renderPromptModal()}
      </View>
    </SpeechProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 15,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  historyButton: {
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  historyButtonText: {
    fontSize: 10,
    color: '#FFFFFF',
    marginTop: 2,
    fontWeight: '500',
  },
  content: {
    flex: 1,
  },
  categoryContainer: {
    paddingVertical: 15,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginHorizontal: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  selectedCategoryButton: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  categoryText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  selectedCategoryText: {
    color: '#FFFFFF',
  },
  promptsList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 20,
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    lineHeight: 20,
  },
  promptCard: {
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  completedPromptCard: {
    opacity: 0.7,
  },
  promptGradient: {
    padding: 20,
  },
  promptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  promptTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    flex: 1,
    marginLeft: 10,
  },
  completedPromptTitle: {
    color: '#757575',
  },
  promptDescription: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 16,
    lineHeight: 20,
  },
  completedPromptDescription: {
    color: '#757575',
  },
  promptMeta: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
  },
  metaText: {
    marginLeft: 4,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    textTransform: 'capitalize',
  },
  completedMetaText: {
    color: '#757575',
  },
  benefitsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  benefitTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
    marginBottom: 4,
  },
  completedBenefitTag: {
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  benefitText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  completedBenefitText: {
    color: '#757575',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 15,
  },
  closeButton: {
    marginRight: 15,
  },
  modalTitleContainer: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  modalSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
  },
  progressContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },
  questionContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  questionText: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '600',
    lineHeight: 26,
    marginBottom: 20,
  },
  tipsContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  tipsTitle: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: 'bold',
    marginBottom: 8,
  },
  tipText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 20,
    marginBottom: 4,
  },
  responseInputContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
    elevation: 0,
  },
  responseInput: {
    fontSize: 16,
    color: '#FFFFFF',
    minHeight: 120,
    textAlignVertical: 'top',
    backgroundColor: 'transparent',
  },
  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  primaryNavButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  disabledButton: {
    opacity: 0.5,
  },
  navButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginHorizontal: 4,
  },
  bottomSpacing: {
    height: 40,
  },

  // ============ iOS PROMPT CARD STYLES ============
  iosPromptCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  iosPromptIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iosPromptContent: {
    flex: 1,
  },
  iosPromptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  iosPromptTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: IOS_COLORS.text,
    fontFamily: 'System',
    flex: 1,
    marginRight: 8,
  },
  iosCompletedTitle: {
    color: IOS_COLORS.textMuted,
  },
  iosPromptDescription: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
    marginBottom: 8,
  },
  iosCompletedDesc: {
    color: IOS_COLORS.textMuted,
  },
  iosPromptMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iosMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  iosMetaText: {
    fontSize: 12,
    color: IOS_COLORS.textMuted,
    fontFamily: 'System',
    marginLeft: 4,
  },
  iosDifficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  iosDifficultyText: {
    fontSize: 11,
    fontWeight: '500',
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
    textTransform: 'capitalize',
  },
});

export default TherapeuticJournalScreen;