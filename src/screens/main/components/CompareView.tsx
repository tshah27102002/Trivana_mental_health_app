import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Dimensions,
  Animated,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { therapeuticJournalAPI } from '../../../services/api';
import { toastService } from '../../../services/toastService';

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

interface CompareViewProps {
  visible: boolean;
  onClose: () => void;
  selectedEntry?: TherapyEntry;
  allEntries: TherapyEntry[];
}

interface ComparisonResult {
  entries: TherapyEntry[];
  comparison: {
    moodChange: {
      entry1: number;
      entry2: number;
    };
    progressDifference: number;
    timeDifference: number;
    emotionalEvolution: {
      entry1: string[];
      entry2: string[];
      newTags: string[];
      resolvedTags: string[];
    };
  };
}

const CompareView: React.FC<CompareViewProps> = ({
  visible,
  onClose,
  selectedEntry,
  allEntries,
}) => {
  const insets = useSafeAreaInsets();
  const [compareEntry, setCompareEntry] = useState<TherapyEntry | null>(null);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [slideAnim] = useState(new Animated.Value(SCREEN_HEIGHT));
  const [fadeAnim] = useState(new Animated.Value(0));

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

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTimeSpent = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) {
      return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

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

  const performComparison = async (entry1: TherapyEntry, entry2: TherapyEntry) => {
    setLoading(true);
    try {
      // Calculate local comparison
      const moodChange1 = (entry1.moodAfter || 0) - (entry1.moodBefore || 0);
      const moodChange2 = (entry2.moodAfter || 0) - (entry2.moodBefore || 0);
      
      const progressDifference = (entry2.progressRating || 0) - (entry1.progressRating || 0);
      const timeDifference = Math.abs(entry2.timeSpent - entry1.timeSpent);
      
      const tags1 = entry1.emotionalTags || [];
      const tags2 = entry2.emotionalTags || [];
      
      const newTags = tags2.filter(tag => !tags1.includes(tag));
      const resolvedTags = tags1.filter(tag => !tags2.includes(tag));

      const comparisonResult: ComparisonResult = {
        entries: [entry1, entry2],
        comparison: {
          moodChange: {
            entry1: moodChange1,
            entry2: moodChange2,
          },
          progressDifference,
          timeDifference,
          emotionalEvolution: {
            entry1: tags1,
            entry2: tags2,
            newTags,
            resolvedTags,
          },
        },
      };

      setComparison(comparisonResult);
    } catch (error) {
      console.error('Error performing comparison:', error);
      toastService.show('Failed to compare entries', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEntrySelect = (entry: TherapyEntry) => {
    setCompareEntry(entry);
    if (selectedEntry) {
      performComparison(selectedEntry, entry);
    }
  };

  const renderEntryCard = (entry: TherapyEntry, isSelected: boolean = false) => {
    const categoryInfo = getCategoryInfo(entry.category);
    
    return (
      <TouchableOpacity
        key={entry._id}
        style={[
          styles.entryCard,
          isSelected && styles.selectedEntryCard,
        ]}
        onPress={() => handleEntrySelect(entry)}
        disabled={entry._id === selectedEntry?._id}
      >
        <View style={styles.entryHeader}>
          <View style={styles.categoryContainer}>
            <View 
              style={[
                styles.categoryDot, 
                { backgroundColor: categoryInfo.color }
              ]} 
            />
            <Text style={styles.categoryText}>
              {categoryInfo.emoji} {categoryInfo.name}
            </Text>
          </View>
          <Text style={styles.entryDate}>{formatDate(entry.createdAt)}</Text>
        </View>
        
        <Text style={styles.entryTitle} numberOfLines={2}>
          {entry.promptTitle}
        </Text>
        
        <View style={styles.entryMetrics}>
          <View style={styles.metric}>
            <Icon name="time" size={14} color="#6b7280" />
            <Text style={styles.metricText}>{formatTimeSpent(entry.timeSpent)}</Text>
          </View>
          
          {entry.moodBefore && entry.moodAfter && (
            <View style={styles.metric}>
              <Icon name="happy" size={14} color="#f59e0b" />
              <Text style={styles.metricText}>
                {entry.moodBefore}→{entry.moodAfter}
              </Text>
            </View>
          )}
          
          {entry.progressRating && (
            <View style={styles.metric}>
              <Icon name="star" size={14} color="#10b981" />
              <Text style={styles.metricText}>{entry.progressRating}/10</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderComparison = () => {
    if (!comparison) return null;

    const { entries, comparison: comp } = comparison;
    const [entry1, entry2] = entries;

    return (
      <ScrollView style={styles.comparisonContainer}>
        <Text style={styles.comparisonTitle}>Comparison Results</Text>
        
        {/* Timeline */}
        <View style={styles.timelineContainer}>
          <View style={styles.timelineItem}>
            <View style={styles.timelineDate}>
              <Text style={styles.timelineDateText}>{formatDate(entry1.createdAt)}</Text>
            </View>
            <View style={styles.timelineLine} />
            <View style={styles.timelineDate}>
              <Text style={styles.timelineDateText}>{formatDate(entry2.createdAt)}</Text>
            </View>
          </View>
          
          <View style={styles.timelineLabels}>
            <Text style={styles.timelineLabel}>Earlier Session</Text>
            <Text style={styles.timelineLabel}>Later Session</Text>
          </View>
        </View>

        {/* Mood Comparison */}
        <View style={styles.comparisonSection}>
          <Text style={styles.sectionTitle}>🎭 Mood Changes</Text>
          <View style={styles.comparisonRow}>
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonValue}>
                {comp.moodChange.entry1 > 0 ? '+' : ''}{comp.moodChange.entry1}
              </Text>
              <Text style={styles.comparisonLabel}>Earlier</Text>
            </View>
            <Icon name="arrow-forward" size={20} color="#667eea" />
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonValue}>
                {comp.moodChange.entry2 > 0 ? '+' : ''}{comp.moodChange.entry2}
              </Text>
              <Text style={styles.comparisonLabel}>Later</Text>
            </View>
          </View>
        </View>

        {/* Progress Comparison */}
        <View style={styles.comparisonSection}>
          <Text style={styles.sectionTitle}>📊 Progress Rating</Text>
          <View style={styles.comparisonRow}>
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonValue}>{entry1.progressRating || 0}/10</Text>
              <Text style={styles.comparisonLabel}>Earlier</Text>
            </View>
            <Icon name="arrow-forward" size={20} color="#667eea" />
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonValue}>{entry2.progressRating || 0}/10</Text>
              <Text style={styles.comparisonLabel}>Later</Text>
            </View>
          </View>
          <Text style={styles.progressDifference}>
            {comp.progressDifference > 0 ? '↗️' : comp.progressDifference < 0 ? '↘️' : '➡️'} 
            {comp.progressDifference > 0 ? ' Improved by ' : comp.progressDifference < 0 ? ' Decreased by ' : ' No change '}
            {Math.abs(comp.progressDifference)} point{Math.abs(comp.progressDifference) !== 1 ? 's' : ''}
          </Text>
        </View>

        {/* Time Comparison */}
        <View style={styles.comparisonSection}>
          <Text style={styles.sectionTitle}>⏱️ Time Spent</Text>
          <View style={styles.comparisonRow}>
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonValue}>{formatTimeSpent(entry1.timeSpent)}</Text>
              <Text style={styles.comparisonLabel}>Earlier</Text>
            </View>
            <Icon name="arrow-forward" size={20} color="#667eea" />
            <View style={styles.comparisonItem}>
              <Text style={styles.comparisonValue}>{formatTimeSpent(entry2.timeSpent)}</Text>
              <Text style={styles.comparisonLabel}>Later</Text>
            </View>
          </View>
          <Text style={styles.timeDifference}>
            Difference: {formatTimeSpent(comp.timeDifference)}
          </Text>
        </View>

        {/* Emotional Evolution */}
        <View style={styles.comparisonSection}>
          <Text style={styles.sectionTitle}>💭 Emotional Evolution</Text>
          
          {comp.emotionalEvolution.newTags.length > 0 && (
            <View style={styles.emotionalSection}>
              <Text style={styles.emotionalSectionTitle}>✨ New Emotions</Text>
              <View style={styles.tagsContainer}>
                {comp.emotionalEvolution.newTags.map((tag, index) => (
                  <View key={index} style={[styles.tag, styles.newTag]}>
                    <Text style={styles.newTagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          
          {comp.emotionalEvolution.resolvedTags.length > 0 && (
            <View style={styles.emotionalSection}>
              <Text style={styles.emotionalSectionTitle}>🌟 Resolved Emotions</Text>
              <View style={styles.tagsContainer}>
                {comp.emotionalEvolution.resolvedTags.map((tag, index) => (
                  <View key={index} style={[styles.tag, styles.resolvedTag]}>
                    <Text style={styles.resolvedTagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Insights Comparison */}
        {(entry1.insights || entry2.insights) && (
          <View style={styles.comparisonSection}>
            <Text style={styles.sectionTitle}>💡 Insights</Text>
            <View style={styles.insightsComparison}>
              <View style={styles.insightItem}>
                <Text style={styles.insightTitle}>Earlier Session</Text>
                <Text style={styles.insightText}>
                  {entry1.insights || 'No insights recorded'}
                </Text>
              </View>
              <View style={styles.insightItem}>
                <Text style={styles.insightTitle}>Later Session</Text>
                <Text style={styles.insightText}>
                  {entry2.insights || 'No insights recorded'}
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    );
  };

  if (!visible) return null;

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
          colors={['#667eea', '#764ba2']}
          style={styles.header}
        >
          <View style={styles.headerContent}>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Icon name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
            
            <Text style={styles.headerTitle}>Compare Sessions</Text>
            
            <View style={styles.headerSpacer} />
          </View>
        </LinearGradient>

        {/* Content */}
        {!compareEntry ? (
          <View style={styles.selectionContainer}>
            <Text style={styles.selectionTitle}>
              Select a session to compare with:
            </Text>
            <Text style={styles.selectedEntryTitle}>
              "{selectedEntry?.promptTitle}"
            </Text>
            
            <ScrollView style={styles.entriesList}>
              {allEntries
                .filter(entry => entry._id !== selectedEntry?._id)
                .map(entry => renderEntryCard(entry))}
            </ScrollView>
          </View>
        ) : (
          renderComparison()
        )}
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
    justifyContent: 'space-between',
  },
  closeButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 32,
  },
  selectionContainer: {
    flex: 1,
    padding: 20,
  },
  selectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  selectedEntryTitle: {
    fontSize: 14,
    color: '#667eea',
    fontWeight: '500',
    marginBottom: 20,
  },
  entriesList: {
    flex: 1,
  },
  entryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  selectedEntryCard: {
    borderColor: '#667eea',
    borderWidth: 2,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  categoryText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
    flex: 1,
  },
  entryDate: {
    fontSize: 12,
    color: '#9ca3af',
    fontWeight: '400',
  },
  entryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  entryMetrics: {
    flexDirection: 'row',
    gap: 12,
  },
  metric: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricText: {
    fontSize: 12,
    color: '#6b7280',
    marginLeft: 4,
  },
  comparisonContainer: {
    flex: 1,
    padding: 20,
  },
  comparisonTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 20,
    textAlign: 'center',
  },
  timelineContainer: {
    marginBottom: 24,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  timelineDate: {
    backgroundColor: '#667eea',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flex: 1,
  },
  timelineDateText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  timelineLine: {
    height: 2,
    backgroundColor: '#667eea',
    flex: 0.5,
    marginHorizontal: 8,
  },
  timelineLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timelineLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
    flex: 1,
    textAlign: 'center',
  },
  comparisonSection: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  comparisonItem: {
    alignItems: 'center',
    flex: 1,
  },
  comparisonValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  comparisonLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  progressDifference: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '500',
  },
  timeDifference: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '500',
  },
  emotionalSection: {
    marginBottom: 12,
  },
  emotionalSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  newTag: {
    backgroundColor: '#dcfce7',
  },
  resolvedTag: {
    backgroundColor: '#fef3c7',
  },
  newTagText: {
    fontSize: 12,
    color: '#15803d',
    fontWeight: '500',
  },
  resolvedTagText: {
    fontSize: 12,
    color: '#92400e',
    fontWeight: '500',
  },
  insightsComparison: {
    gap: 12,
  },
  insightItem: {
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 6,
  },
  insightText: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
});

export default CompareView;