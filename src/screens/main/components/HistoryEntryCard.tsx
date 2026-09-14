import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';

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

interface HistoryEntryCardProps {
  entry: TherapyEntry;
  onPress: () => void;
  onComparePress?: () => void;
  style?: ViewStyle;
}

const HistoryEntryCard: React.FC<HistoryEntryCardProps> = ({
  entry,
  onPress,
  onComparePress,
  style,
}) => {
  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return 'Today';
    if (diffDays === 2) return 'Yesterday';
    if (diffDays <= 7) return `${diffDays - 1} days ago`;
    
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined 
    });
  };

  // Format time spent
  const formatTimeSpent = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) {
      return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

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
        name: 'Mindfulness', 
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

  // Get mood change indicator
  const getMoodChange = () => {
    if (!entry.moodBefore || !entry.moodAfter) return null;
    
    const change = entry.moodAfter - entry.moodBefore;
    if (change > 0) {
      return {
        icon: 'trending-up',
        color: '#10b981',
        text: `+${change}`,
      };
    } else if (change < 0) {
      return {
        icon: 'trending-down',
        color: '#ef4444',
        text: `${change}`,
      };
    } else {
      return {
        icon: 'remove',
        color: '#6b7280',
        text: '0',
      };
    }
  };

  // Get progress color
  const getProgressColor = (rating?: number) => {
    if (!rating) return '#9ca3af';
    if (rating >= 8) return '#10b981';
    if (rating >= 6) return '#f59e0b';
    if (rating >= 4) return '#ef4444';
    return '#ef4444';
  };

  const categoryInfo = getCategoryInfo(entry.category);
  const moodChange = getMoodChange();
  const responseCount = Object.keys(entry.responses || {}).length;

  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.card}>
        {/* Header */}
        <View style={styles.header}>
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
          <Text style={styles.dateText}>{formatDate(entry.createdAt)}</Text>
        </View>

        {/* Title */}
        <Text style={styles.title} numberOfLines={2}>
          {entry.promptTitle}
        </Text>

        {/* Emotional Tags */}
        {entry.emotionalTags && entry.emotionalTags.length > 0 && (
          <View style={styles.emotionalTagsContainer}>
            <Icon name="heart" size={14} color="#f59e0b" />
            <Text style={styles.emotionalTagsText} numberOfLines={1}>
              {entry.emotionalTags.slice(0, 3).join(', ')}
              {entry.emotionalTags.length > 3 && ` +${entry.emotionalTags.length - 3}`}
            </Text>
          </View>
        )}

        {/* Metrics Row */}
        <View style={styles.metricsRow}>
          {/* Mood Change */}
          {moodChange && (
            <View style={styles.metric}>
              <Icon 
                name={moodChange.icon} 
                size={16} 
                color={moodChange.color} 
              />
              <Text style={[styles.metricText, { color: moodChange.color }]}>
                {entry.moodBefore}→{entry.moodAfter}
              </Text>
            </View>
          )}

          {/* Progress Rating */}
          {entry.progressRating && (
            <View style={styles.metric}>
              <Icon 
                name="star" 
                size={16} 
                color={getProgressColor(entry.progressRating)} 
              />
              <Text style={[styles.metricText, { color: getProgressColor(entry.progressRating) }]}>
                {entry.progressRating}/10
              </Text>
            </View>
          )}

          {/* Time Spent */}
          <View style={styles.metric}>
            <Icon name="time" size={16} color="#6b7280" />
            <Text style={styles.metricText}>
              {formatTimeSpent(entry.timeSpent)}
            </Text>
          </View>

          {/* Response Count */}
          <View style={styles.metric}>
            <Icon name="chatbubbles" size={16} color="#6b7280" />
            <Text style={styles.metricText}>
              {responseCount} responses
            </Text>
          </View>
        </View>

        {/* Insights Preview */}
        {entry.insights && (
          <View style={styles.insightsContainer}>
            <Icon name="bulb" size={14} color="#f59e0b" />
            <Text style={styles.insightsText} numberOfLines={2}>
              {entry.insights}
            </Text>
          </View>
        )}

        {/* Footer Actions */}
        <View style={styles.footer}>
          <View style={styles.actionButton}>
            <Icon name="eye" size={16} color="#667eea" />
            <Text style={styles.actionButtonText}>View Responses</Text>
          </View>
          
          <TouchableOpacity 
            style={styles.compareButton}
            onPress={onComparePress}
          >
            <Icon name="git-compare" size={16} color="#6b7280" />
            <Text style={styles.compareButtonText}>Compare</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    borderWidth: 0.5,
    borderColor: '#e5e7eb',
  },
  header: {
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
  dateText: {
    fontSize: 12,
    color: '#9ca3af',
    fontWeight: '400',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    lineHeight: 22,
    marginBottom: 8,
  },
  emotionalTagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  emotionalTagsText: {
    fontSize: 13,
    color: '#f59e0b',
    marginLeft: 6,
    fontWeight: '500',
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  metric: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    marginBottom: 4,
  },
  metricText: {
    fontSize: 13,
    marginLeft: 4,
    fontWeight: '500',
    color: '#6b7280',
  },
  insightsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fef3c7',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  insightsText: {
    fontSize: 13,
    color: '#92400e',
    marginLeft: 6,
    flex: 1,
    lineHeight: 18,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 0.5,
    borderTopColor: '#e5e7eb',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  actionButtonText: {
    fontSize: 14,
    color: '#667eea',
    fontWeight: '500',
    marginLeft: 6,
  },
  compareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f9fafb',
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: '#e5e7eb',
  },
  compareButtonText: {
    fontSize: 13,
    color: '#6b7280',
    fontWeight: '500',
    marginLeft: 4,
  },
});

export default HistoryEntryCard;