import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface TherapyEntry {
  _id: string;
  promptId: string;
  promptTitle: string;
  category: string;
  responses: { [key: string]: string };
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

interface SummaryStats {
  totalEntries: number;
  totalTimeSpent: number;
  avgMoodBefore: number;
  avgMoodAfter: number;
  avgProgressRating: number;
  moodImprovement: number;
  emotionalTagFrequency: { [key: string]: number };
  therapyGoalFrequency: { [key: string]: number };
}

interface TimelineViewProps {
  history: TherapyEntry[];
  summaryStats: SummaryStats | null;
}

interface TimelineGroup {
  date: string;
  displayDate: string;
  entries: TherapyEntry[];
  avgMood?: number;
  totalTime: number;
}

const TimelineView: React.FC<TimelineViewProps> = ({ history, summaryStats }) => {
  const [selectedView, setSelectedView] = useState<'timeline' | 'insights' | 'trends'>('timeline');
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, [selectedView]);

  // Group entries by date
  const groupEntriesByDate = (): TimelineGroup[] => {
    const groups: { [key: string]: TimelineGroup } = {};
    
    history.forEach(entry => {
      const date = entry.sessionDate || entry.createdAt.split('T')[0];
      
      if (!groups[date]) {
        groups[date] = {
          date,
          displayDate: formatDisplayDate(date),
          entries: [],
          totalTime: 0,
        };
      }
      
      groups[date].entries.push(entry);
      groups[date].totalTime += entry.timeSpent;
      
      // Calculate average mood for the day
      const moodEntries = groups[date].entries.filter(e => e.moodAfter);
      if (moodEntries.length > 0) {
        groups[date].avgMood = moodEntries.reduce((sum, e) => sum + (e.moodAfter || 0), 0) / moodEntries.length;
      }
    });

    return Object.values(groups).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  // Format display date
  const formatDisplayDate = (dateString: string): string => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      });
    }
  };

  // Format time spent
  const formatTimeSpent = (seconds: number): string => {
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

  // Get mood emoji
  const getMoodEmoji = (mood: number): string => {
    if (mood >= 4.5) return '😊';
    if (mood >= 3.5) return '🙂';
    if (mood >= 2.5) return '😐';
    if (mood >= 1.5) return '😔';
    return '😢';
  };

  // Calculate weekly progress
  const getWeeklyProgress = () => {
    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const today = new Date();
    const weekData = [];

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const dayEntries = history.filter(entry => 
        (entry.sessionDate || entry.createdAt.split('T')[0]) === dateStr
      );
      
      weekData.push({
        day: weekDays[date.getDay()],
        date: dateStr,
        count: dayEntries.length,
        totalTime: dayEntries.reduce((sum, entry) => sum + entry.timeSpent, 0),
      });
    }

    return weekData;
  };

  // Get most common emotional tags
  const getTopEmotionalTags = () => {
    const tagCounts: { [key: string]: number } = {};
    
    history.forEach(entry => {
      entry.emotionalTags?.forEach(tag => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });

    return Object.entries(tagCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([tag, count]) => ({ tag, count }));
  };

  const timelineGroups = groupEntriesByDate();
  const weeklyProgress = getWeeklyProgress();
  const topTags = getTopEmotionalTags();

  // Render timeline view
  const renderTimelineView = () => (
    <Animated.View style={[styles.viewContainer, { opacity: fadeAnim }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {timelineGroups.map((group, groupIndex) => (
          <View key={group.date} style={styles.timelineGroup}>
            {/* Date Header */}
            <View style={styles.dateHeader}>
              <View style={styles.dateLine} />
              <View style={styles.dateContainer}>
                <Text style={styles.dateText}>{group.displayDate}</Text>
                <Text style={styles.dateSubtext}>
                  {group.entries.length} session{group.entries.length !== 1 ? 's' : ''} • {formatTimeSpent(group.totalTime)}
                </Text>
              </View>
              <View style={styles.dateLine} />
            </View>

            {/* Day Summary */}
            {group.avgMood && (
              <View style={styles.daySummary}>
                <Text style={styles.daySummaryText}>
                  Average mood: {getMoodEmoji(group.avgMood)} {group.avgMood.toFixed(1)}
                </Text>
              </View>
            )}

            {/* Entries */}
            {group.entries.map((entry, entryIndex) => {
              const categoryInfo = getCategoryInfo(entry.category);
              
              return (
                <View key={entry._id} style={styles.timelineEntry}>
                  <View style={styles.timelineDot}>
                    <View style={[styles.dot, { backgroundColor: categoryInfo.color }]} />
                    {entryIndex < group.entries.length - 1 && <View style={styles.timelineLine} />}
                  </View>
                  
                  <View style={styles.entryContent}>
                    <View style={styles.entryHeader}>
                      <Text style={styles.entryTitle} numberOfLines={2}>
                        {entry.promptTitle}
                      </Text>
                      <Text style={styles.entryTime}>
                        {new Date(entry.createdAt).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                    
                    <View style={styles.entryMeta}>
                      <View style={styles.categoryBadge}>
                        <Text style={styles.categoryEmoji}>{categoryInfo.emoji}</Text>
                        <Text style={styles.categoryName}>{categoryInfo.name}</Text>
                      </View>
                      
                      <View style={styles.entryMetrics}>
                        {entry.moodBefore && entry.moodAfter && (
                          <View style={styles.moodChange}>
                            <Text style={styles.moodText}>
                              {entry.moodBefore}→{entry.moodAfter}
                            </Text>
                          </View>
                        )}
                        <Text style={styles.timeSpent}>{formatTimeSpent(entry.timeSpent)}</Text>
                      </View>
                    </View>

                    {entry.insights && (
                      <View style={styles.insightPreview}>
                        <Icon name="bulb" size={12} color="#f59e0b" />
                        <Text style={styles.insightText} numberOfLines={2}>
                          {entry.insights}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </Animated.View>
  );

  // Render insights view
  const renderInsightsView = () => (
    <Animated.View style={[styles.viewContainer, { opacity: fadeAnim }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Journey Overview */}
        <View style={styles.insightCard}>
          <View style={styles.insightHeader}>
            <Icon name="map" size={20} color="#667eea" />
            <Text style={styles.insightTitle}>Your Journey Overview</Text>
          </View>
          <Text style={styles.insightContent}>
            You've completed {history.length} therapy sessions, investing {formatTimeSpent(summaryStats?.totalTimeSpent || 0)} in your mental health journey.
          </Text>
        </View>

        {/* Mood Progress */}
        {summaryStats && summaryStats.avgMoodBefore > 0 && (
          <View style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <Icon name="happy" size={20} color="#10b981" />
              <Text style={styles.insightTitle}>Mood Improvement</Text>
            </View>
            <Text style={styles.insightContent}>
              Your average mood has improved by {summaryStats.moodImprovement.toFixed(1)} points, 
              from {summaryStats.avgMoodBefore.toFixed(1)} to {summaryStats.avgMoodAfter.toFixed(1)}.
            </Text>
          </View>
        )}

        {/* Most Common Emotions */}
        {topTags.length > 0 && (
          <View style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <Icon name="heart" size={20} color="#f59e0b" />
              <Text style={styles.insightTitle}>Most Common Emotions</Text>
            </View>
            <View style={styles.tagsContainer}>
              {topTags.map(({ tag, count }) => (
                <View key={tag} style={styles.emotionTag}>
                  <Text style={styles.emotionTagText}>{tag}</Text>
                  <Text style={styles.emotionTagCount}>{count}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Consistency Pattern */}
        <View style={styles.insightCard}>
          <View style={styles.insightHeader}>
            <Icon name="calendar" size={20} color="#8b5cf6" />
            <Text style={styles.insightTitle}>Consistency Pattern</Text>
          </View>
          <Text style={styles.insightContent}>
            You're most active on therapy journaling during {getConsistencyInsight()}.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </Animated.View>
  );

  // Get consistency insight
  const getConsistencyInsight = (): string => {
    const dayOfWeekCounts: { [key: number]: number } = {};
    
    history.forEach(entry => {
      const dayOfWeek = new Date(entry.createdAt).getDay();
      dayOfWeekCounts[dayOfWeek] = (dayOfWeekCounts[dayOfWeek] || 0) + 1;
    });

    const mostActiveDay = Object.entries(dayOfWeekCounts)
      .sort(([,a], [,b]) => b - a)[0];

    const dayNames = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
    
    return mostActiveDay ? dayNames[parseInt(mostActiveDay[0])] : 'weekdays';
  };

  // Render trends view
  const renderTrendsView = () => (
    <Animated.View style={[styles.viewContainer, { opacity: fadeAnim }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Weekly Activity */}
        <View style={styles.trendsCard}>
          <Text style={styles.trendsTitle}>Weekly Activity</Text>
          <View style={styles.weeklyChart}>
            {weeklyProgress.map((day, index) => (
              <View key={index} style={styles.chartDay}>
                <View style={styles.chartBar}>
                  <View
                    style={[
                      styles.chartBarFill,
                      {
                        height: Math.max((day.count / Math.max(...weeklyProgress.map(d => d.count), 1)) * 60, 4),
                        backgroundColor: day.count > 0 ? '#667eea' : '#e5e7eb',
                      }
                    ]}
                  />
                </View>
                <Text style={styles.chartDayLabel}>{day.day}</Text>
                <Text style={styles.chartDayCount}>{day.count}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Category Distribution */}
        <View style={styles.trendsCard}>
          <Text style={styles.trendsTitle}>Category Focus</Text>
          {Object.entries(summaryStats?.emotionalTagFrequency || {})
            .sort(([,a], [,b]) => b - a)
            .slice(0, 4)
            .map(([category, count]) => {
              const categoryInfo = getCategoryInfo(category);
              const percentage = (count / history.length) * 100;
              
              return (
                <View key={category} style={styles.categoryRow}>
                  <View style={styles.categoryInfo}>
                    <Text style={styles.categoryEmoji}>{categoryInfo.emoji}</Text>
                    <Text style={styles.categoryLabel}>{categoryInfo.name}</Text>
                  </View>
                  <View style={styles.categoryProgress}>
                    <View style={styles.progressBar}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${percentage}%`,
                            backgroundColor: categoryInfo.color,
                          }
                        ]}
                      />
                    </View>
                    <Text style={styles.percentageText}>{Math.round(percentage)}%</Text>
                  </View>
                </View>
              );
            })}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      {/* View Selector */}
      <View style={styles.viewSelector}>
        {[
          { key: 'timeline', icon: 'list', label: 'Timeline' },
          { key: 'insights', icon: 'bulb', label: 'Insights' },
          { key: 'trends', icon: 'trending-up', label: 'Trends' },
        ].map(({ key, icon, label }) => (
          <TouchableOpacity
            key={key}
            style={[
              styles.viewTab,
              selectedView === key && styles.activeViewTab,
            ]}
            onPress={() => setSelectedView(key as any)}
          >
            <Icon
              name={icon}
              size={16}
              color={selectedView === key ? '#667eea' : '#9ca3af'}
            />
            <Text
              style={[
                styles.viewTabText,
                selectedView === key && styles.activeViewTabText,
              ]}
            >
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      {selectedView === 'timeline' && renderTimelineView()}
      {selectedView === 'insights' && renderInsightsView()}
      {selectedView === 'trends' && renderTrendsView()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  viewSelector: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  viewTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
  },
  activeViewTab: {
    backgroundColor: '#f0f4ff',
  },
  viewTabText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '500',
    color: '#9ca3af',
  },
  activeViewTabText: {
    color: '#667eea',
    fontWeight: '600',
  },
  viewContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  timelineGroup: {
    marginBottom: 24,
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dateLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e5e7eb',
  },
  dateContainer: {
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  dateText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  dateSubtext: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  daySummary: {
    backgroundColor: '#f3f4f6',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    alignItems: 'center',
  },
  daySummaryText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  timelineEntry: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  timelineDot: {
    alignItems: 'center',
    marginRight: 16,
    width: 20,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 6,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: '#e5e7eb',
    marginTop: 8,
  },
  entryContent: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  entryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    flex: 1,
    lineHeight: 20,
  },
  entryTime: {
    fontSize: 12,
    color: '#9ca3af',
    marginLeft: 12,
  },
  entryMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoryEmoji: {
    fontSize: 12,
    marginRight: 4,
  },
  categoryName: {
    fontSize: 11,
    color: '#6b7280',
    fontWeight: '500',
  },
  entryMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  moodChange: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginRight: 8,
  },
  moodText: {
    fontSize: 11,
    color: '#16a34a',
    fontWeight: '500',
  },
  timeSpent: {
    fontSize: 12,
    color: '#6b7280',
  },
  insightPreview: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fef3c7',
    padding: 8,
    borderRadius: 6,
  },
  insightText: {
    fontSize: 12,
    color: '#92400e',
    marginLeft: 6,
    flex: 1,
    lineHeight: 16,
  },
  insightCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  insightTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginLeft: 8,
  },
  insightContent: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emotionTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f4ff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  emotionTagText: {
    fontSize: 12,
    color: '#667eea',
    fontWeight: '500',
  },
  emotionTagCount: {
    fontSize: 10,
    color: '#667eea',
    fontWeight: '600',
    marginLeft: 4,
    backgroundColor: '#667eea',
    color: '#ffffff',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  trendsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  trendsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 16,
  },
  weeklyChart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 100,
  },
  chartDay: {
    alignItems: 'center',
    flex: 1,
  },
  chartBar: {
    height: 60,
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 8,
  },
  chartBarFill: {
    width: 20,
    borderRadius: 2,
  },
  chartDayLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  chartDayCount: {
    fontSize: 10,
    color: '#9ca3af',
    marginTop: 2,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 120,
  },
  categoryLabel: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '500',
  },
  categoryProgress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#e5e7eb',
    borderRadius: 3,
    marginRight: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  percentageText: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
    width: 30,
  },
});

export default TimelineView;