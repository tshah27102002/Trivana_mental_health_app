import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Dimensions,
  Animated,
  Share,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { toastService } from '../../../services/toastService';
import { exportService } from '../../../services/exportService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface TherapyEntry {
  _id: string;
  promptId: string;
  promptTitle: string;
  category: string;
  responses: { [key: string]: string };
  questions: { [key: string]: string };
  timeSpent: number;
  moodBefore?: number;
  moodAfter?: number;
  insights?: string;
  nextSteps?: string;
  emotionalTags?: string[];
  therapyGoals?: string[];
  progressRating?: number;
  sessionDate: string;
  createdAt: string;
}

interface ResponseViewerProps {
  entry: TherapyEntry | null;
  visible: boolean;
  onClose: () => void;
}

// Mock prompt questions mapping - in real app, this would come from a service
const getPromptQuestions = (promptId: string): string[] => {
  const questionMaps: { [key: string]: string[] } = {
    'emotion_processing_1': [
      'What emotion did you feel most strongly today?',
      'Where did you feel this emotion in your body?',
      'What do you think triggered this emotion?',
      'What would you say to comfort someone else feeling this way?',
      'How can you take care of yourself right now?'
    ],
    'anxiety_depression_1': [
      'What anxious thoughts have been most present today?',
      'How would you respond to a friend having these thoughts?',
      'What evidence supports and contradicts these worries?',
      'What small step can you take to address one concern?',
      'What would help you feel more grounded right now?'
    ],
    'mindfulness_gratitude_1': [
      'What is one thing you appreciated about yourself today?',
      'Describe a moment when you felt truly present today.',
      'What small pleasure did you notice and enjoy?',
      'How did your body feel during moments of calm?',
      'What are you grateful for right now?'
    ],
    'cbt_therapy_1': [
      'What negative thought pattern did you notice today?',
      'What evidence challenges this thought?',
      'How would a balanced perspective look?',
      'What would you tell a friend thinking this way?',
      'What more helpful thought could you practice?'
    ],
  };

  return questionMaps[promptId] || [
    'Question 1',
    'Question 2', 
    'Question 3',
    'Question 4',
    'Question 5'
  ];
};

const ResponseViewer: React.FC<ResponseViewerProps> = ({
  entry,
  visible,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [showMetadata, setShowMetadata] = useState(true);

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: SCREEN_HEIGHT,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  if (!entry) return null;

  // Get category info
  const getCategoryInfo = (category: string) => {
    const categoryMap: { [key: string]: { name: string; emoji: string; color: string } } = {
      emotion_processing: { 
        name: 'Emotion Processing', 
        emoji: '🧠', 
        color: '#667eea' 
      },
      anxiety_depression: { 
        name: 'Anxiety & Depression', 
        emoji: '🌱', 
        color: '#f093fb' 
      },
      mindfulness_gratitude: { 
        name: 'Mindfulness & Gratitude', 
        emoji: '🧘', 
        color: '#4facfe' 
      },
      cbt_therapy: { 
        name: 'CBT Therapy', 
        emoji: '🔍', 
        color: '#43e97b' 
      },
      trauma_healing: { 
        name: 'Trauma Healing', 
        emoji: '🌈', 
        color: '#fa709a' 
      },
      relationship_dynamics: { 
        name: 'Relationships', 
        emoji: '💝', 
        color: '#fee140' 
      },
    };
    
    return categoryMap[category] || { 
      name: category.replace('_', ' '), 
      emoji: '📝', 
      color: '#667eea' 
    };
  };

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Format time spent
  const formatTimeSpent = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) {
      return `${minutes} minutes`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  // Handle share
  const handleShare = async () => {
    try {
      const questions = getPromptQuestions(entry.promptId);
      let shareText = `${entry.promptTitle}\n${formatDate(entry.createdAt)}\n\n`;
      
      Object.entries(entry.responses).forEach(([key, answer], index) => {
        const questionText = entry.questions?.[key] || questions[index] || `Question ${parseInt(key) + 1}`;
        shareText += `Q: ${questionText}\nA: ${answer}\n\n`;
      });

      if (entry.insights) {
        shareText += `Insights: ${entry.insights}\n\n`;
      }

      shareText += `Session completed in ${formatTimeSpent(entry.timeSpent)}`;
      
      await Share.share({
        message: shareText,
        title: 'My Therapy Session Summary',
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  // Handle export
  const handleExport = () => {
    Alert.alert(
      'Export Options',
      'Choose how you\'d like to export this session',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Share as Text', onPress: handleShare },
        { 
          text: 'Export as File', 
          onPress: () => exportService.showExportOptions((options) => {
            // Create a single-entry export with the current entry
            const entries = [entry];
            exportService.exportData({
              ...options,
              filters: { 
                dateFrom: entry.createdAt.split('T')[0],
                dateTo: entry.createdAt.split('T')[0]
              }
            });
          })
        }
      ]
    );
  };

  const categoryInfo = getCategoryInfo(entry.category);
  const questions = getPromptQuestions(entry.promptId);

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        <TouchableOpacity
          style={StyleSheet.absoluteFillObject}
          onPress={onClose}
          activeOpacity={1}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.container,
          {
            paddingTop: insets.top,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {/* Header */}
        <LinearGradient
          colors={[categoryInfo.color, `${categoryInfo.color}dd`]}
          style={styles.header}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Icon name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
            
            <View style={styles.headerInfo}>
              <Text style={styles.headerTitle} numberOfLines={2}>
                {entry.promptTitle}
              </Text>
              <Text style={styles.headerSubtitle}>
                {categoryInfo.emoji} {categoryInfo.name} • {formatDate(entry.createdAt)}
              </Text>
            </View>

            <TouchableOpacity style={styles.shareButton} onPress={handleExport}>
              <Icon name="share-outline" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Session Metadata Toggle */}
          <TouchableOpacity
            style={styles.metadataToggle}
            onPress={() => setShowMetadata(!showMetadata)}
          >
            <View style={styles.metadataToggleContent}>
              <Icon name="analytics" size={16} color="#667eea" />
              <Text style={styles.metadataToggleText}>Session Details</Text>
              <Icon 
                name={showMetadata ? "chevron-up" : "chevron-down"} 
                size={16} 
                color="#667eea" 
              />
            </View>
          </TouchableOpacity>

          {/* Session Metadata */}
          {showMetadata && (
            <View style={styles.metadataContainer}>
              <View style={styles.metadataGrid}>
                {/* Time Spent */}
                <View style={styles.metadataItem}>
                  <Icon name="time" size={18} color="#6b7280" />
                  <Text style={styles.metadataLabel}>Duration</Text>
                  <Text style={styles.metadataValue}>
                    {formatTimeSpent(entry.timeSpent)}
                  </Text>
                </View>

                {/* Mood Change */}
                {entry.moodBefore && entry.moodAfter && (
                  <View style={styles.metadataItem}>
                    <Icon name="happy" size={18} color="#f59e0b" />
                    <Text style={styles.metadataLabel}>Mood</Text>
                    <Text style={styles.metadataValue}>
                      {entry.moodBefore} → {entry.moodAfter}
                    </Text>
                  </View>
                )}

                {/* Progress Rating */}
                {entry.progressRating && (
                  <View style={styles.metadataItem}>
                    <Icon name="star" size={18} color="#10b981" />
                    <Text style={styles.metadataLabel}>Progress</Text>
                    <Text style={styles.metadataValue}>
                      {entry.progressRating}/10
                    </Text>
                  </View>
                )}

                {/* Response Count */}
                <View style={styles.metadataItem}>
                  <Icon name="chatbubbles" size={18} color="#8b5cf6" />
                  <Text style={styles.metadataLabel}>Responses</Text>
                  <Text style={styles.metadataValue}>
                    {Object.keys(entry.responses).length}
                  </Text>
                </View>
              </View>

              {/* Emotional Tags */}
              {entry.emotionalTags && entry.emotionalTags.length > 0 && (
                <View style={styles.tagsSection}>
                  <Text style={styles.tagsLabel}>💭 Emotional Tags</Text>
                  <View style={styles.tagsContainer}>
                    {entry.emotionalTags.map((tag, index) => (
                      <View key={index} style={styles.tag}>
                        <Text style={styles.tagText}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Therapy Goals */}
              {entry.therapyGoals && entry.therapyGoals.length > 0 && (
                <View style={styles.tagsSection}>
                  <Text style={styles.tagsLabel}>🎯 Therapy Goals</Text>
                  <View style={styles.tagsContainer}>
                    {entry.therapyGoals.map((goal, index) => (
                      <View key={index} style={[styles.tag, styles.goalTag]}>
                        <Text style={[styles.tagText, styles.goalTagText]}>
                          {goal.replace('_', ' ')}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Questions and Responses */}
          <View style={styles.responsesContainer}>
            <Text style={styles.responsesTitle}>Questions & Responses</Text>
            
            {Object.entries(entry.responses).map(([key, answer], index) => {
              const questionText = entry.questions?.[key] || questions[index] || `Question ${parseInt(key) + 1}`;
              
              return (
                <View key={key} style={styles.responseItem}>
                  <View style={styles.questionContainer}>
                    <View style={styles.questionNumber}>
                      <Text style={styles.questionNumberText}>Q{index + 1}</Text>
                    </View>
                    <Text style={styles.questionText}>{questionText}</Text>
                  </View>
                  
                  <View style={styles.answerContainer}>
                    <Text style={styles.answerText}>{answer}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Insights */}
          {entry.insights && (
            <View style={styles.insightsContainer}>
              <View style={styles.insightsHeader}>
                <Icon name="bulb" size={20} color="#f59e0b" />
                <Text style={styles.insightsTitle}>Key Insights</Text>
              </View>
              <Text style={styles.insightsText}>{entry.insights}</Text>
            </View>
          )}

          {/* Next Steps */}
          {entry.nextSteps && (
            <View style={styles.nextStepsContainer}>
              <View style={styles.nextStepsHeader}>
                <Icon name="arrow-forward" size={20} color="#10b981" />
                <Text style={styles.nextStepsTitle}>Next Steps</Text>
              </View>
              <Text style={styles.nextStepsText}>{entry.nextSteps}</Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={[styles.actionButton, styles.primaryButton]}
              onPress={handleExport}
            >
              <Icon name="download" size={18} color="#ffffff" />
              <Text style={styles.primaryButtonText}>Export Session</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.actionButton, styles.secondaryButton]}
              onPress={() => {
                // Navigate back to history screen and trigger compare
                onClose();
                setTimeout(() => {
                  toastService.show('Select another session to compare', 'info');
                }, 500);
              }}
            >
              <Icon name="git-compare" size={18} color="#667eea" />
              <Text style={styles.secondaryButtonText}>Compare</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
    marginTop: 60,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  header: {
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  closeButton: {
    padding: 4,
  },
  headerInfo: {
    flex: 1,
    marginHorizontal: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    lineHeight: 24,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#ffffff',
    opacity: 0.9,
    marginTop: 4,
  },
  shareButton: {
    padding: 4,
  },
  content: {
    flex: 1,
  },
  metadataToggle: {
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  metadataToggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metadataToggleText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '500',
    color: '#667eea',
  },
  metadataContainer: {
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    padding: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  metadataGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metadataItem: {
    width: '48%',
    alignItems: 'center',
    paddingVertical: 12,
  },
  metadataLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
    fontWeight: '500',
  },
  metadataValue: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: '600',
    marginTop: 2,
  },
  tagsSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 0.5,
    borderTopColor: '#e5e7eb',
  },
  tagsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tag: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 6,
  },
  goalTag: {
    backgroundColor: '#dbeafe',
  },
  tagText: {
    fontSize: 12,
    color: '#92400e',
    fontWeight: '500',
  },
  goalTagText: {
    color: '#1e40af',
  },
  responsesContainer: {
    marginHorizontal: 16,
    marginTop: 16,
  },
  responsesTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
  },
  responseItem: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  questionContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  questionNumber: {
    backgroundColor: '#667eea',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  questionNumberText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  questionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    lineHeight: 20,
  },
  answerContainer: {
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#667eea',
  },
  answerText: {
    fontSize: 14,
    color: '#1f2937',
    lineHeight: 20,
  },
  insightsContainer: {
    backgroundColor: '#fef3c7',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 16,
  },
  insightsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  insightsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#92400e',
    marginLeft: 8,
  },
  insightsText: {
    fontSize: 14,
    color: '#92400e',
    lineHeight: 20,
  },
  nextStepsContainer: {
    backgroundColor: '#dcfce7',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 16,
  },
  nextStepsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  nextStepsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#15803d',
    marginLeft: 8,
  },
  nextStepsText: {
    fontSize: 14,
    color: '#15803d',
    lineHeight: 20,
  },
  actionButtons: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 24,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
  },
  primaryButton: {
    backgroundColor: '#667eea',
  },
  secondaryButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#667eea',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  secondaryButtonText: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
});

export default ResponseViewer;