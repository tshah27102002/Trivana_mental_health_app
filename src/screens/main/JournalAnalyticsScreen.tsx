import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  Alert,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { JournalStackParamList } from '../../types/navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');

interface AnalyticsData {
  totalEntries: number;
  currentStreak: number;
  longestStreak: number;
  avgMood: number;
  avgEnergy: number;
  topTags: Array<{ tag: string; count: number }>;
  moodTrend: Array<{ date: string; mood: number; energy: number }>;
  wordCount: number;
  gratitudePractice: number;
  weeklyStats: Array<{ day: string; entries: number; avgMood: number }>;
  monthlyGoals: Array<{ goal: string; progress: number; target: number }>;
  insights: Array<{ title: string; description: string; trend: 'up' | 'down' | 'stable' }>;
}

type NavigationProp = NativeStackNavigationProp<JournalStackParamList>;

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
  // Stats card backgrounds
  entriesBg: '#EDE9FE',
  streakBg: '#D1FAE5',
  moodBg: '#FEF3C7',
  wordsBg: '#DBEAFE',
};

const JournalAnalyticsScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('month');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  const periods = [
    { key: 'week', label: 'This Week' },
    { key: 'month', label: 'This Month' },
    { key: 'year', label: 'This Year' },
  ];

  const moodEmojis = ['😢', '😔', '😐', '😊', '😄', '🤩', '😍', '🥳', '🚀', '⭐'];

  useEffect(() => {
    loadAnalytics();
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
    ]).start();
  }, [selectedPeriod]);

  // Reload analytics when screen comes back into focus
  useFocusEffect(
    React.useCallback(() => {
      console.log('🔄 Analytics screen focused - reloading data');
      loadAnalytics();
    }, [selectedPeriod])
  );

  const calculateRealAnalytics = (entries: any[], period: 'week' | 'month' | 'year'): AnalyticsData => {
    console.log(`📋 Calculating analytics for ${entries.length} entries over ${period}`);

    if (entries.length === 0) {
      return {
        totalEntries: 0,
        currentStreak: 0,
        longestStreak: 0,
        avgMood: 0,
        avgEnergy: 0,
        topTags: [],
        moodTrend: [],
        wordCount: 0,
        gratitudePractice: 0,
        weeklyStats: [
          { day: 'Mon', entries: 0, avgMood: 0 },
          { day: 'Tue', entries: 0, avgMood: 0 },
          { day: 'Wed', entries: 0, avgMood: 0 },
          { day: 'Thu', entries: 0, avgMood: 0 },
          { day: 'Fri', entries: 0, avgMood: 0 },
          { day: 'Sat', entries: 0, avgMood: 0 },
          { day: 'Sun', entries: 0, avgMood: 0 },
        ],
        monthlyGoals: [
          { goal: 'Daily Journaling', progress: 0, target: 30 },
          { goal: 'Gratitude Practice', progress: 0, target: 30 },
          { goal: 'Mood Above 7', progress: 0, target: 25 },
        ],
        insights: [{
          title: 'Start Your Journey',
          description: 'Begin writing to see personalized insights about your journal patterns',
          trend: 'stable',
        }],
      };
    }

    // Filter entries based on selected period
    const now = new Date();
    const filteredEntries = entries.filter(entry => {
      const entryDate = new Date(entry.createdAt);
      const diffTime = now.getTime() - entryDate.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (period === 'week') return diffDays <= 7;
      if (period === 'month') return diffDays <= 30;
      if (period === 'year') return diffDays <= 365;
      return true;
    });

    console.log(`📊 Filtered to ${filteredEntries.length} entries for ${period} period`);

    // Calculate basic stats
    const totalEntries = filteredEntries.length;
    const totalWordCount = filteredEntries.reduce((sum, entry) => sum + (entry.wordCount || 0), 0);

    // Calculate mood and energy averages
    const entriesWithMood = filteredEntries.filter(e => e.mood !== undefined);
    const entriesWithEnergy = filteredEntries.filter(e => e.energy !== undefined);
    const avgMood = entriesWithMood.length > 0
      ? entriesWithMood.reduce((sum, e) => sum + e.mood, 0) / entriesWithMood.length
      : 0;
    const avgEnergy = entriesWithEnergy.length > 0
      ? entriesWithEnergy.reduce((sum, e) => sum + e.energy, 0) / entriesWithEnergy.length
      : 0;

    // Calculate streaks
    const { currentStreak, longestStreak } = calculateStreaks(entries);

    // Calculate top tags
    const tagCounts: { [key: string]: number } = {};
    filteredEntries.forEach(entry => {
      (entry.tags || []).forEach((tag: string) => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });
    const topTags = Object.entries(tagCounts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Calculate gratitude practice percentage
    const gratitudeEntries = filteredEntries.filter(entry =>
      entry.type === 'gratitude' || (entry.gratitude && entry.gratitude.some((g: string) => g.trim().length > 0))
    );
    const gratitudePractice = totalEntries > 0 ? Math.round((gratitudeEntries.length / totalEntries) * 100) : 0;

    // Calculate mood trend (last 7 days)
    const moodTrend = calculateMoodTrend(entries);

    // Calculate weekly stats
    const weeklyStats = calculateWeeklyStats(filteredEntries);

    // Calculate monthly goals
    const monthlyGoals = calculateMonthlyGoals(entries);

    // Generate insights
    const insights = generateInsights(filteredEntries, avgMood, avgEnergy, gratitudePractice, currentStreak);

    return {
      totalEntries,
      currentStreak,
      longestStreak,
      avgMood: parseFloat(avgMood.toFixed(1)),
      avgEnergy: parseFloat(avgEnergy.toFixed(1)),
      topTags,
      moodTrend,
      wordCount: totalWordCount,
      gratitudePractice,
      weeklyStats,
      monthlyGoals,
      insights,
    };
  };

  const calculateStreaks = (entries: any[]) => {
    if (entries.length === 0) return { currentStreak: 0, longestStreak: 0 };

    // Sort entries by date
    const sortedEntries = entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Get unique dates
    const uniqueDates = [...new Set(sortedEntries.map(entry =>
      new Date(entry.createdAt).toDateString()
    ))];

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;

    const today = new Date();

    // Check current streak
    for (let i = 0; i < uniqueDates.length; i++) {
      const entryDate = new Date(uniqueDates[i]);
      const daysDiff = Math.floor((today.getTime() - entryDate.getTime()) / (1000 * 60 * 60 * 24));

      if (i === 0 && daysDiff <= 1) {
        currentStreak = 1;
        tempStreak = 1;
      } else if (daysDiff === i + 1 || (i === 0 && daysDiff === 0)) {
        currentStreak++;
        tempStreak++;
      } else {
        break;
      }
    }

    // Calculate longest streak
    tempStreak = 1;
    for (let i = 1; i < uniqueDates.length; i++) {
      const prevDate = new Date(uniqueDates[i - 1]);
      const currDate = new Date(uniqueDates[i]);
      const daysDiff = Math.floor((prevDate.getTime() - currDate.getTime()) / (1000 * 60 * 60 * 24));

      if (daysDiff === 1) {
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);

    return { currentStreak, longestStreak };
  };

  const calculateMoodTrend = (entries: any[]) => {
    const last7Days = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);

      const dayEntries = entries.filter(entry => {
        const entryDate = new Date(entry.createdAt);
        return entryDate.toDateString() === date.toDateString();
      });

      const avgMood = dayEntries.length > 0 && dayEntries.some(e => e.mood)
        ? dayEntries.filter(e => e.mood).reduce((sum, e) => sum + e.mood, 0) / dayEntries.filter(e => e.mood).length
        : 0;

      const avgEnergy = dayEntries.length > 0 && dayEntries.some(e => e.energy)
        ? dayEntries.filter(e => e.energy).reduce((sum, e) => sum + e.energy, 0) / dayEntries.filter(e => e.energy).length
        : 0;

      last7Days.push({
        date: date.toISOString().split('T')[0],
        mood: parseFloat(avgMood.toFixed(1)),
        energy: parseFloat(avgEnergy.toFixed(1)),
      });
    }

    return last7Days;
  };

  const calculateWeeklyStats = (entries: any[]) => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    return days.map((day, index) => {
      const dayEntries = entries.filter(entry => {
        const entryDate = new Date(entry.createdAt);
        const dayOfWeek = (entryDate.getDay() + 6) % 7; // Convert Sunday=0 to Monday=0
        return dayOfWeek === index;
      });

      const avgMood = dayEntries.length > 0 && dayEntries.some(e => e.mood)
        ? dayEntries.filter(e => e.mood).reduce((sum, e) => sum + e.mood, 0) / dayEntries.filter(e => e.mood).length
        : 0;

      return {
        day,
        entries: dayEntries.length,
        avgMood: parseFloat(avgMood.toFixed(1)),
      };
    });
  };

  const calculateMonthlyGoals = (entries: any[]) => {
    const thisMonth = entries.filter(entry => {
      const entryDate = new Date(entry.createdAt);
      const now = new Date();
      return entryDate.getMonth() === now.getMonth() && entryDate.getFullYear() === now.getFullYear();
    });

    const gratitudeCount = thisMonth.filter(entry =>
      entry.type === 'gratitude' || (entry.gratitude && entry.gratitude.some((g: string) => g.trim().length > 0))
    ).length;

    const highMoodCount = thisMonth.filter(entry => entry.mood && entry.mood >= 7).length;

    return [
      { goal: 'Daily Journaling', progress: thisMonth.length, target: 30 },
      { goal: 'Gratitude Practice', progress: gratitudeCount, target: 20 },
      { goal: 'Mood Above 7', progress: highMoodCount, target: 15 },
    ];
  };

  const generateInsights = (entries: any[], avgMood: number, avgEnergy: number, gratitudePractice: number, currentStreak: number) => {
    const insights = [];

    if (currentStreak >= 7) {
      insights.push({
        title: 'Amazing Streak!',
        description: `You've maintained a ${currentStreak}-day writing streak! Keep up the great work.`,
        trend: 'up' as const,
      });
    } else if (currentStreak >= 3) {
      insights.push({
        title: 'Building Momentum',
        description: `${currentStreak} days in a row! You're developing a great habit.`,
        trend: 'up' as const,
      });
    }

    if (avgMood >= 7) {
      insights.push({
        title: 'Positive Mindset',
        description: `Your average mood is ${avgMood.toFixed(1)}/10. You're maintaining great mental wellness!`,
        trend: 'up' as const,
      });
    } else if (avgMood > 0 && avgMood < 5) {
      insights.push({
        title: 'Focus on Self-Care',
        description: `Your mood average is ${avgMood.toFixed(1)}/10. Consider adding more self-care activities.`,
        trend: 'down' as const,
      });
    }

    if (gratitudePractice >= 50) {
      insights.push({
        title: 'Gratitude Champion',
        description: `${gratitudePractice}% of your entries include gratitude practice. This boosts happiness!`,
        trend: 'up' as const,
      });
    }

    if (avgEnergy >= 7) {
      insights.push({
        title: 'High Energy Levels',
        description: `Your average energy is ${avgEnergy.toFixed(1)}/10. You're feeling energetic and motivated!`,
        trend: 'up' as const,
      });
    }

    if (entries.length >= 10) {
      const recentEntries = entries.slice(0, 5);
      const olderEntries = entries.slice(5, 10);

      const recentMood = recentEntries.filter(e => e.mood).reduce((sum, e) => sum + e.mood, 0) / recentEntries.filter(e => e.mood).length || 0;
      const olderMood = olderEntries.filter(e => e.mood).reduce((sum, e) => sum + e.mood, 0) / olderEntries.filter(e => e.mood).length || 0;

      if (recentMood > olderMood + 0.5) {
        insights.push({
          title: 'Mood Improving',
          description: 'Your recent entries show improved mood compared to earlier ones!',
          trend: 'up' as const,
        });
      }
    }

    if (insights.length === 0) {
      insights.push({
        title: 'Keep Writing',
        description: 'Continue journaling to unlock personalized insights about your patterns and growth.',
        trend: 'stable' as const,
      });
    }

    return insights;
  };

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      console.log('📈 Loading real analytics data from storage...');

      const storedEntries = await AsyncStorage.getItem('journalEntries');
      let entries: any[] = [];

      if (storedEntries) {
        entries = JSON.parse(storedEntries).map((entry: any) => ({
          ...entry,
          createdAt: new Date(entry.createdAt),
          updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(entry.createdAt),
        }));
      }

      const realData = calculateRealAnalytics(entries, selectedPeriod);
      setAnalyticsData(realData);
    } catch (error) {
      Alert.alert('Error', 'Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  };

  const getStatsCardGradient = (title: string) => {
    switch (title) {
      case 'Total Entries':
        return ['#4F46E5', '#7C3AED', '#EC4899']; // Indigo to purple to pink
      case 'Current Streak':
        return ['#059669', '#0891B2', '#6366F1']; // Emerald to cyan to indigo
      case 'Average Mood':
        return ['#DC2626', '#EA580C', '#F59E0B']; // Red to orange to amber
      case 'Words Written':
        return ['#7C3AED', '#A855F7', '#C084FC']; // Purple gradient
      default:
        return ['#6366F1', '#8B5CF6', '#C084FC']; // Default indigo gradient
    }
  };

  const getIOSStatsCardBg = (title: string) => {
    switch (title) {
      case 'Total Entries': return IOS_COLORS.entriesBg;
      case 'Current Streak': return IOS_COLORS.streakBg;
      case 'Average Mood': return IOS_COLORS.moodBg;
      case 'Words Written': return IOS_COLORS.wordsBg;
      default: return '#F1F5F9';
    }
  };

  const renderStatsCard = (title: string, value: string | number, subtitle?: string, emoji?: string) => {
    // iOS Card Design
    if (Platform.OS === 'ios') {
      return (
        <Animated.View
          style={[
            styles.iosStatsCard,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
          ]}
        >
          <View style={[styles.iosStatsIconContainer, { backgroundColor: getIOSStatsCardBg(title) }]}>
            <Text style={styles.iosStatsEmoji}>{emoji}</Text>
          </View>
          <View style={styles.iosStatsContent}>
            <Text style={styles.iosStatsValue}>{value}</Text>
            <Text style={styles.iosStatsTitle}>{title}</Text>
            {subtitle && <Text style={styles.iosStatsSubtitle}>{subtitle}</Text>}
          </View>
        </Animated.View>
      );
    }

    // Android Card Design (Original)
    return (
      <Animated.View
        style={[
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }]
          }
        ]}
      >
        <LinearGradient
          colors={getStatsCardGradient(title)}
          style={styles.statsCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          {/* Background shapes for depth */}
          <View style={styles.cardBackgroundShapes}>
            <View style={styles.cardShape1} />
            <View style={styles.cardShape2} />
          </View>

          <Text style={styles.statsEmoji}>{emoji}</Text>
          <Text style={styles.statsValue}>{value}</Text>
          <Text style={styles.statsTitle}>{title}</Text>
          {subtitle && <Text style={styles.statsSubtitle}>{subtitle}</Text>}
        </LinearGradient>
      </Animated.View>
    );
  };

  const renderMoodChart = () => {
    if (!analyticsData) return null;

    const maxMood = Math.max(...analyticsData.moodTrend.map(d => d.mood));
    const maxEnergy = Math.max(...analyticsData.moodTrend.map(d => d.energy));

    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>📊 Mood & Energy Trends</Text>
        <View style={styles.chart}>
          <View style={styles.chartGrid}>
            {[10, 8, 6, 4, 2, 0].map((value) => (
              <View key={value} style={styles.gridLine}>
                <Text style={styles.gridLabel}>{value}</Text>
                <View style={styles.gridLineBar} />
              </View>
            ))}
          </View>
          <View style={styles.chartData}>
            {analyticsData.moodTrend.map((point, index) => (
              <View key={index} style={styles.chartPoint}>
                <View style={styles.chartBars}>
                  <View
                    style={[
                      styles.moodBar,
                      { height: (point.mood / 10) * 100 }
                    ]}
                  />
                  <View
                    style={[
                      styles.energyBar,
                      { height: (point.energy / 10) * 100 }
                    ]}
                  />
                </View>
                <Text style={styles.chartDate}>
                  {new Date(point.date).getDate()}
                </Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.chartLegend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: '#3B82F6' }]} />
            <Text style={styles.legendText}>Mood</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: '#10B981' }]} />
            <Text style={styles.legendText}>Energy</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderWeeklyPattern = () => {
    if (!analyticsData) return null;

    return (
      <View style={styles.patternContainer}>
        <Text style={styles.patternTitle}>📅 Weekly Writing Pattern</Text>
        <View style={styles.weeklyGrid}>
          {analyticsData.weeklyStats.map((day) => (
            <View key={day.day} style={styles.dayColumn}>
              <View
                style={[
                  styles.dayBar,
                  {
                    height: Math.min((day.entries / 3) * 60, 65),
                    backgroundColor: day.avgMood >= 7 ? '#10B981' : day.avgMood >= 5 ? '#F59E0B' : '#EF4444'
                  }
                ]}
              />
              <Text style={styles.dayLabel}>{day.day}</Text>
              <Text style={styles.dayCount}>{day.entries}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.patternNote}>
          Height = entries, Color = average mood
        </Text>
      </View>
    );
  };

  const renderGoalsProgress = () => {
    if (!analyticsData) return null;

    return (
      <View style={styles.goalsContainer}>
        <Text style={styles.goalsTitle}>🎯 Monthly Goals Progress</Text>
        {analyticsData.monthlyGoals.map((goal, index) => (
          <View key={index} style={styles.goalItem}>
            <View style={styles.goalHeader}>
              <Text style={styles.goalName}>{goal.goal}</Text>
              <Text style={styles.goalProgress}>
                {goal.progress}/{goal.target}
              </Text>
            </View>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${(goal.progress / goal.target) * 100}%`,
                    backgroundColor: goal.progress >= goal.target ? '#10B981' :
                      goal.progress >= goal.target * 0.7 ? '#F59E0B' : '#3B82F6'
                  }
                ]}
              />
            </View>
            <Text style={styles.goalPercentage}>
              {Math.round((goal.progress / goal.target) * 100)}% complete
            </Text>
          </View>
        ))}
      </View>
    );
  };

  const renderInsights = () => {
    if (!analyticsData) return null;

    return (
      <View style={styles.insightsContainer}>
        <Text style={styles.insightsTitle}>🔍 AI-Powered Insights</Text>
        {analyticsData.insights.map((insight, index) => (
          <View key={index} style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <Text style={styles.insightTitle}>{insight.title}</Text>
              <Text style={styles.insightTrend}>
                {insight.trend === 'up' && '📈'}
                {insight.trend === 'down' && '📉'}
                {insight.trend === 'stable' && '➡️'}
              </Text>
            </View>
            <Text style={styles.insightDescription}>{insight.description}</Text>
          </View>
        ))}
      </View>
    );
  };

  const renderTopTags = () => {
    if (!analyticsData) return null;

    return (
      <View style={styles.tagsContainer}>
        <Text style={styles.tagsTitle}>🏷️ Most Used Tags</Text>
        <View style={styles.tagsList}>
          {analyticsData.topTags.map((tag, index) => (
            <View key={index} style={styles.tagItem}>
              <Text style={styles.tagName}>{tag.tag}</Text>
              <View style={styles.tagBar}>
                <View
                  style={[
                    styles.tagBarFill,
                    { width: `${(tag.count / analyticsData.topTags[0].count) * 100}%` }
                  ]}
                />
              </View>
              <Text style={styles.tagCount}>{tag.count}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingEmoji}>📊</Text>
        <Text style={styles.loadingText}>Analyzing your journal data...</Text>
      </View>
    );
  }

  // ===== iOS RENDER =====
  if (Platform.OS === 'ios') {
    return (
      <View style={iosStyles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        {/* iOS Header */}
        <View style={[iosStyles.header, { paddingTop: insets.top + 8 }]}>
          <View style={iosStyles.headerContent}>
            <TouchableOpacity
              style={iosStyles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Text style={iosStyles.backButtonText}>← Back</Text>
            </TouchableOpacity>
            <View style={iosStyles.titleContainer}>
              <Text style={iosStyles.title}>Journal Analytics</Text>
              <Text style={iosStyles.subtitle}>Insights into your writing journey</Text>
            </View>
            <View style={{ width: 60 }} />
          </View>

          {/* iOS Period Selector */}
          <View style={iosStyles.segmentedContainer}>
            {periods.map((period) => (
              <TouchableOpacity
                key={period.key}
                style={[
                  iosStyles.segmentButton,
                  selectedPeriod === period.key && iosStyles.activeSegment
                ]}
                onPress={() => setSelectedPeriod(period.key as any)}
              >
                <Text style={[
                  iosStyles.segmentLabel,
                  selectedPeriod === period.key && iosStyles.activeSegmentLabel
                ]}>
                  {period.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <ScrollView style={iosStyles.content} showsVerticalScrollIndicator={false}>
          {analyticsData && (
            <>
              <View style={iosStyles.statsGrid}>
                {renderStatsCard('Total Entries', analyticsData.totalEntries, 'All time', '📝')}
                {renderStatsCard('Current Streak', `${analyticsData.currentStreak} days`, 'Keep it up!', '🔥')}
                {renderStatsCard('Average Mood', analyticsData.avgMood.toFixed(1), moodEmojis[Math.floor(analyticsData.avgMood)], '😊')}
                {renderStatsCard('Words Written', analyticsData.wordCount.toLocaleString(), 'Total count', '✍️')}
              </View>

              {renderMoodChart()}
              {renderWeeklyPattern()}
              {renderGoalsProgress()}
              {renderInsights()}
              {renderTopTags()}

              <View style={iosStyles.exportContainer}>
                <Text style={iosStyles.sectionTitle}>📤 Export & Share</Text>
                <View style={iosStyles.exportButtons}>
                  <TouchableOpacity style={iosStyles.exportButton}>
                    <Text style={iosStyles.exportButtonText}>📊 Export Report</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={iosStyles.exportButton}>
                    <Text style={iosStyles.exportButtonText}>📱 Share Insights</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={{ height: 40 }} />
            </>
          )}
        </ScrollView>
      </View>
    );
  }

  // ===== ANDROID RENDER =====
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#4F46E5" />

      <LinearGradient
        colors={['#4F46E5', '#7C3AED', '#EC4899']}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Enhanced background shapes for depth */}
        <View style={styles.backgroundShapes}>
          <View style={styles.shape1} />
          <View style={styles.shape2} />
          <View style={styles.shape3} />
        </View>
        <View style={[styles.headerTop, { paddingTop: 8 }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Journal Analytics</Text>
            <Text style={styles.headerSubtitle}>Insights into your writing journey</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.periodSelector}>
          {periods.map((period) => (
            <TouchableOpacity
              key={period.key}
              style={[
                styles.periodButton,
                selectedPeriod === period.key && styles.activePeriodButton
              ]}
              onPress={() => setSelectedPeriod(period.key as any)}
            >
              <Text style={[
                styles.periodText,
                selectedPeriod === period.key && styles.activePeriodText
              ]}>
                {period.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {analyticsData && (
          <>
            <View style={styles.statsGrid}>
              {renderStatsCard('Total Entries', analyticsData.totalEntries, 'All time', '📝')}
              {renderStatsCard('Current Streak', `${analyticsData.currentStreak} days`, 'Keep it up!', '🔥')}
              {renderStatsCard('Average Mood', analyticsData.avgMood.toFixed(1), moodEmojis[Math.floor(analyticsData.avgMood)], '😊')}
              {renderStatsCard('Words Written', analyticsData.wordCount.toLocaleString(), 'Total count', '✍️')}
            </View>

            {renderMoodChart()}
            {renderWeeklyPattern()}
            {renderGoalsProgress()}
            {renderInsights()}
            {renderTopTags()}

            <View style={styles.exportContainer}>
              <Text style={styles.exportTitle}>📤 Export & Share</Text>
              <View style={styles.exportButtons}>
                <TouchableOpacity style={styles.exportButton}>
                  <Text style={styles.exportButtonText}>📊 Export Report</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.exportButton}>
                  <Text style={styles.exportButtonText}>📱 Share Insights</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.bottomSpacing} />
          </>
        )}
      </ScrollView>
    </View>
  );
};

// ===== iOS STYLES =====
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  header: {
    backgroundColor: IOS_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: IOS_COLORS.border,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backButton: {
    width: 60,
  },
  backButtonText: {
    fontSize: 16,
    color: IOS_COLORS.primary,
    fontWeight: '500',
    fontFamily: 'System',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: IOS_COLORS.text,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: 12,
    color: IOS_COLORS.textSecondary,
    marginTop: 2,
    fontFamily: 'System',
  },
  segmentedContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    backgroundColor: IOS_COLORS.background,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 7,
    alignItems: 'center',
  },
  activeSegment: {
    backgroundColor: IOS_COLORS.primary,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  activeSegmentLabel: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
    gap: 12,
  },
  exportContainer: {
    marginTop: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 12,
    fontFamily: 'System',
  },
  exportButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  exportButton: {
    flex: 1,
    backgroundColor: IOS_COLORS.surface,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  exportButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: IOS_COLORS.text,
    fontFamily: 'System',
  },
});

// ===== ANDROID STYLES =====
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  loadingText: {
    fontSize: 18,
    color: '#64748B',
    fontWeight: '500',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 24,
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
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    minHeight: 56,
    position: 'relative',
    zIndex: 1,
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 60,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  periodSelector: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 4,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  activePeriodButton: {
    backgroundColor: '#FFFFFF',
  },
  periodText: {
    fontSize: 14,
    color: '#CBD5E1',
    fontWeight: '500',
  },
  activePeriodText: {
    color: '#1E293B',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  statsCard: {
    width: (width - 60) / 2,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  statsEmoji: {
    fontSize: 32,
    marginBottom: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    position: 'relative',
    zIndex: 1,
  },
  statsValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
    position: 'relative',
    zIndex: 1,
  },
  statsTitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '600',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
    position: 'relative',
    zIndex: 1,
  },
  statsSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
    position: 'relative',
    zIndex: 1,
  },
  cardBackgroundShapes: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cardShape1: {
    position: 'absolute',
    top: -20,
    right: -15,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  cardShape2: {
    position: 'absolute',
    bottom: -15,
    left: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  chartContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginVertical: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  chart: {
    height: 120,
    flexDirection: 'row',
  },
  chartGrid: {
    width: 30,
    justifyContent: 'space-between',
  },
  gridLine: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 20,
  },
  gridLabel: {
    fontSize: 10,
    color: '#94A3B8',
    width: 15,
  },
  gridLineBar: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
    marginLeft: 4,
  },
  chartData: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingLeft: 10,
  },
  chartPoint: {
    alignItems: 'center',
    flex: 1,
  },
  chartBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 100,
    marginBottom: 8,
  },
  moodBar: {
    width: 8,
    backgroundColor: '#3B82F6',
    marginRight: 2,
    borderRadius: 2,
  },
  energyBar: {
    width: 8,
    backgroundColor: '#10B981',
    borderRadius: 2,
  },
  chartDate: {
    fontSize: 10,
    color: '#64748B',
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
  },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 2,
    marginRight: 6,
  },
  legendText: {
    fontSize: 12,
    color: '#64748B',
  },
  patternContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  patternTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  weeklyGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 80,
    marginBottom: 12,
  },
  dayColumn: {
    alignItems: 'center',
  },
  dayBar: {
    width: 20,
    borderRadius: 10,
    marginBottom: 8,
  },
  dayLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  dayCount: {
    fontSize: 10,
    color: '#94A3B8',
  },
  patternNote: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  goalsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  goalsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  goalItem: {
    marginBottom: 16,
  },
  goalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  goalName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  goalProgress: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3B82F6',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  goalPercentage: {
    fontSize: 12,
    color: '#64748B',
  },
  insightsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  insightsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  insightCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  insightHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  insightTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
  },
  insightTrend: {
    fontSize: 20,
  },
  insightDescription: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
  },
  tagsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  tagsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  tagsList: {
    marginTop: 8,
  },
  tagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  tagName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    width: 80,
  },
  tagBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    marginHorizontal: 12,
  },
  tagBarFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 4,
  },
  tagCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3B82F6',
    width: 30,
    textAlign: 'right',
  },
  exportContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  exportTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  exportButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  exportButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    flex: 1,
    marginHorizontal: 8,
    alignItems: 'center',
  },
  exportButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  bottomSpacing: {
    height: 40,
  },

  // ============ iOS STATS CARD STYLES ============
  iosStatsCard: {
    width: (width - 60) / 2,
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
  iosStatsIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  iosStatsEmoji: {
    fontSize: 22,
  },
  iosStatsContent: {
    flex: 1,
  },
  iosStatsValue: {
    fontSize: 22,
    fontWeight: '700',
    color: IOS_COLORS.text,
    fontFamily: 'System',
  },
  iosStatsTitle: {
    fontSize: 13,
    color: IOS_COLORS.textMuted,
    fontWeight: '500',
    fontFamily: 'System',
    marginTop: 2,
  },
  iosStatsSubtitle: {
    fontSize: 11,
    color: IOS_COLORS.textMuted,
    fontFamily: 'System',
    marginTop: 2,
  },
});

export default JournalAnalyticsScreen;