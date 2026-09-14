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
  Modal,
  Share,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { JournalStackParamList } from '../../types/navigation';
import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toastService } from '../../services/toastService';
import { therapeuticJournalAPI } from '../../services/api';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface JournalEntry {
  id: string;
  promptId: string;
  promptTitle: string;
  category: string;
  responses: { [questionIndex: number]: string };
  completedAt: Date;
  timeSpent: number;
  moodBefore?: number;
  moodAfter?: number;
}

interface AnalyticsData {
  totalEntries: number;
  totalTimeSpent: number;
  averageSessionTime: number;
  currentStreak: number;
  longestStreak: number;
  categoriesUsed: { [category: string]: number };
  weeklyProgress: number[];
  moodTrends: { before: number[], after: number[] };
  recentEntries: JournalEntry[];
  insights: string[];
}

interface CategoryProgress {
  category: string;
  title: string;
  icon: string;
  color: string[];
  completed: number;
  total: number;
  percentage: number;
}

const TherapeuticJournalAnalyticsScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<JournalStackParamList>>();
  
  // State management
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [selectedTimeframe, setSelectedTimeframe] = useState<'week' | 'month' | 'all'>('month');
  const [showInsightsModal, setShowInsightsModal] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<JournalEntry | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    loadAnalyticsData();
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
  }, [selectedTimeframe]);

  const loadAnalyticsData = async () => {
    try {
      setLoading(true);
      
      // Try to load from database first
      try {
        const response = await therapeuticJournalAPI.getAnalytics({ 
          timeframe: selectedTimeframe 
        });
        
        if (response.success) {
          setAnalyticsData(response.data);
          console.log('✅ Loaded analytics from database');
          return;
        }
      } catch (dbError) {
        // Expected when backend routes don't exist yet
        if (dbError.response?.status === 404) {
          console.log('📱 Backend analytics not implemented yet, calculating locally');
        } else {
          console.warn('Database analytics failed, falling back to local:', dbError.message);
        }
      }
      
      // Fallback to local storage
      const stored = await AsyncStorage.getItem('therapeutic_journal_entries');
      const entries: JournalEntry[] = stored ? JSON.parse(stored) : [];
      
      // Filter entries based on timeframe
      const filteredEntries = filterEntriesByTimeframe(entries, selectedTimeframe);
      
      const analytics = calculateAnalytics(filteredEntries);
      setAnalyticsData(analytics);
    } catch (error) {
      console.error('Failed to load analytics data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterEntriesByTimeframe = (entries: JournalEntry[], timeframe: string): JournalEntry[] => {
    const now = new Date();
    const cutoffDate = new Date();
    
    switch (timeframe) {
      case 'week':
        cutoffDate.setDate(now.getDate() - 7);
        break;
      case 'month':
        cutoffDate.setDate(now.getDate() - 30);
        break;
      case 'all':
      default:
        return entries;
    }
    
    return entries.filter(entry => new Date(entry.completedAt) >= cutoffDate);
  };

  const calculateAnalytics = (entries: JournalEntry[]): AnalyticsData => {
    const totalEntries = entries.length;
    const totalTimeSpent = entries.reduce((sum, entry) => sum + (entry.timeSpent || 0), 0);
    const averageSessionTime = totalEntries > 0 ? Math.round(totalTimeSpent / totalEntries) : 0;
    
    // Calculate streaks
    const { currentStreak, longestStreak } = calculateStreaks(entries);
    
    // Category usage
    const categoriesUsed: { [category: string]: number } = {};
    entries.forEach(entry => {
      categoriesUsed[entry.category] = (categoriesUsed[entry.category] || 0) + 1;
    });
    
    // Weekly progress (last 7 days)
    const weeklyProgress = calculateWeeklyProgress(entries);
    
    // Mood trends
    const moodTrends = calculateMoodTrends(entries);
    
    // Generate insights
    const insights = generateInsights(entries, categoriesUsed, currentStreak, moodTrends);
    
    return {
      totalEntries,
      totalTimeSpent,
      averageSessionTime,
      currentStreak,
      longestStreak,
      categoriesUsed,
      weeklyProgress,
      moodTrends,
      recentEntries: entries.slice(0, 5),
      insights,
    };
  };

  const calculateStreaks = (entries: JournalEntry[]) => {
    const sortedEntries = entries
      .map(entry => new Date(entry.completedAt).toDateString())
      .filter((date, index, arr) => arr.indexOf(date) === index)
      .sort();
    
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() - i);
      const dateString = checkDate.toDateString();
      
      if (sortedEntries.includes(dateString)) {
        tempStreak++;
        if (i === 0 || tempStreak === 1) {
          currentStreak = tempStreak;
        }
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        if (tempStreak > 0 && i > 0) break;
        tempStreak = 0;
      }
    }
    
    longestStreak = Math.max(longestStreak, tempStreak);
    
    return { currentStreak, longestStreak };
  };

  const calculateWeeklyProgress = (entries: JournalEntry[]): number[] => {
    const progress = Array(7).fill(0);
    const today = new Date();
    
    for (let i = 0; i < 7; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() - i);
      const dateString = checkDate.toDateString();
      
      const dayEntries = entries.filter(
        entry => new Date(entry.completedAt).toDateString() === dateString
      );
      
      progress[6 - i] = dayEntries.length;
    }
    
    return progress;
  };

  const calculateMoodTrends = (entries: JournalEntry[]) => {
    const before: number[] = [];
    const after: number[] = [];
    
    entries.forEach(entry => {
      if (entry.moodBefore) before.push(entry.moodBefore);
      if (entry.moodAfter) after.push(entry.moodAfter);
    });
    
    return { before, after };
  };

  const generateInsights = (
    entries: JournalEntry[],
    categories: { [category: string]: number },
    streak: number,
    moodTrends: { before: number[], after: number[] }
  ): string[] => {
    const insights: string[] = [];
    
    // Streak insights
    if (streak >= 7) {
      insights.push(`🔥 Amazing! You've maintained a ${streak}-day therapeutic journaling streak. This consistency is building strong emotional awareness habits.`);
    } else if (streak >= 3) {
      insights.push(`🌱 Great start! Your ${streak}-day streak shows you're building a healthy journaling practice. Keep it up!`);
    }
    
    // Category insights
    const mostUsedCategory = Object.entries(categories).reduce((a, b) => a[1] > b[1] ? a : b, ['', 0]);
    if (mostUsedCategory[1] > 0) {
      const categoryNames: { [key: string]: string } = {
        'emotion_processing': 'emotion processing',
        'anxiety_depression': 'anxiety & depression support',
        'mindfulness_gratitude': 'mindfulness & gratitude',
        'cbt_therapy': 'CBT therapy techniques'
      };
      insights.push(`🎯 You've been focusing most on ${categoryNames[mostUsedCategory[0]] || mostUsedCategory[0]} prompts. This suggests you're actively working on this area of wellness.`);
    }
    
    // Mood trend insights
    if (moodTrends.before.length > 2 && moodTrends.after.length > 2) {
      const avgBefore = moodTrends.before.reduce((a, b) => a + b, 0) / moodTrends.before.length;
      const avgAfter = moodTrends.after.reduce((a, b) => a + b, 0) / moodTrends.after.length;
      
      if (avgAfter > avgBefore + 0.5) {
        insights.push(`📈 Your mood consistently improves after journaling sessions. This shows therapeutic journaling is having a positive impact on your emotional state.`);
      }
    }
    
    // Entry frequency insights
    if (entries.length >= 10) {
      insights.push(`📚 With ${entries.length} therapeutic journal entries, you're building a valuable record of your emotional journey and growth patterns.`);
    }
    
    // Time investment insights
    const totalHours = entries.reduce((sum, entry) => sum + (entry.timeSpent || 0), 0) / 3600;
    if (totalHours >= 2) {
      insights.push(`⏰ You've invested ${totalHours.toFixed(1)} hours in therapeutic journaling. This mindful self-reflection time is an investment in your mental health.`);
    }
    
    return insights;
  };

  const categoryProgress: CategoryProgress[] = [
    {
      category: 'emotion_processing',
      title: 'Emotion Processing',
      icon: 'heart-outline',
      color: ['#BE185D', '#DC2626'],
      completed: analyticsData?.categoriesUsed.emotion_processing || 0,
      total: 4,
      percentage: ((analyticsData?.categoriesUsed.emotion_processing || 0) / 4) * 100,
    },
    {
      category: 'anxiety_depression',
      title: 'Anxiety & Depression',
      icon: 'shield-outline',
      color: ['#1E3A8A', '#1E40AF'],
      completed: analyticsData?.categoriesUsed.anxiety_depression || 0,
      total: 5,
      percentage: ((analyticsData?.categoriesUsed.anxiety_depression || 0) / 5) * 100,
    },
    {
      category: 'mindfulness_gratitude',
      title: 'Mindfulness & Gratitude',
      icon: 'leaf-outline',
      color: ['#059669', '#0D9488'],
      completed: analyticsData?.categoriesUsed.mindfulness_gratitude || 0,
      total: 5,
      percentage: ((analyticsData?.categoriesUsed.mindfulness_gratitude || 0) / 5) * 100,
    },
    {
      category: 'cbt_therapy',
      title: 'CBT Therapy',
      icon: 'bulb-outline',
      color: ['#1E40AF', '#0C4A6E'],
      completed: analyticsData?.categoriesUsed.cbt_therapy || 0,
      total: 2,
      percentage: ((analyticsData?.categoriesUsed.cbt_therapy || 0) / 2) * 100,
    },
  ];

  const exportJournalData = async () => {
    try {
      if (!analyticsData) return;

      let exportText = `Therapeutic Journal Summary\n`;
      exportText += `Generated: ${new Date().toLocaleDateString()}\n\n`;
      
      exportText += `📊 ANALYTICS OVERVIEW\n`;
      exportText += `Total Entries: ${analyticsData.totalEntries}\n`;
      exportText += `Current Streak: ${analyticsData.currentStreak} days\n`;
      exportText += `Average Session Time: ${Math.floor(analyticsData.averageSessionTime / 60)}m ${analyticsData.averageSessionTime % 60}s\n\n`;
      
      exportText += `🎯 CATEGORY PROGRESS\n`;
      categoryProgress.forEach(category => {
        exportText += `${category.title}: ${category.completed}/${category.total} prompts (${Math.round(category.percentage)}%)\n`;
      });
      
      exportText += `\n💡 KEY INSIGHTS\n`;
      analyticsData.insights.forEach((insight, index) => {
        exportText += `${index + 1}. ${insight.replace(/[🔥🌱🎯📈📚⏰]/g, '')}\n`;
      });

      await Share.share({
        message: exportText,
        title: 'Therapeutic Journal Summary',
      });
    } catch (error) {
      console.error('Failed to export journal data:', error);
      toastService.show({
        title: 'Export Failed',
        message: 'Unable to export your journal data. Please try again.',
        type: 'error'
      });
    }
  };

  const renderTimeframeSelector = () => (
    <View style={styles.timeframeContainer}>
      {(['week', 'month', 'all'] as const).map((timeframe) => (
        <TouchableOpacity
          key={timeframe}
          style={[
            styles.timeframeButton,
            selectedTimeframe === timeframe && styles.selectedTimeframeButton
          ]}
          onPress={() => setSelectedTimeframe(timeframe)}
        >
          <Text style={[
            styles.timeframeText,
            selectedTimeframe === timeframe && styles.selectedTimeframeText
          ]}>
            {timeframe === 'week' ? '7 Days' : timeframe === 'month' ? '30 Days' : 'All Time'}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderOverviewCards = () => (
    <View style={styles.overviewContainer}>
      <View style={styles.overviewRow}>
        <LinearGradient
          colors={['#667eea', '#764ba2']}
          style={styles.overviewCard}
        >
          <Icon name="document-text-outline" size={24} color="#FFFFFF" />
          <Text style={styles.overviewNumber}>{analyticsData?.totalEntries || 0}</Text>
          <Text style={styles.overviewLabel}>Total Entries</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#f093fb', '#f5576c']}
          style={styles.overviewCard}
        >
          <Icon name="flame-outline" size={24} color="#FFFFFF" />
          <Text style={styles.overviewNumber}>{analyticsData?.currentStreak || 0}</Text>
          <Text style={styles.overviewLabel}>Current Streak</Text>
        </LinearGradient>
      </View>

      <View style={styles.overviewRow}>
        <LinearGradient
          colors={['#a8edea', '#fed6e3']}
          style={styles.overviewCard}
        >
          <Icon name="time-outline" size={24} color="#FFFFFF" />
          <Text style={styles.overviewNumber}>
            {Math.floor((analyticsData?.averageSessionTime || 0) / 60)}m
          </Text>
          <Text style={styles.overviewLabel}>Avg Session</Text>
        </LinearGradient>

        <LinearGradient
          colors={['#ffecd2', '#fcb69f']}
          style={styles.overviewCard}
        >
          <Icon name="trophy-outline" size={24} color="#FFFFFF" />
          <Text style={styles.overviewNumber}>{analyticsData?.longestStreak || 0}</Text>
          <Text style={styles.overviewLabel}>Longest Streak</Text>
        </LinearGradient>
      </View>
    </View>
  );

  const renderCategoryProgress = () => (
    <View style={styles.categoryProgressContainer}>
      <Text style={styles.sectionTitle}>Category Progress</Text>
      <Text style={styles.sectionSubtitle}>Your exploration across different therapeutic areas</Text>
      
      {categoryProgress.map((category) => (
        <View key={category.category} style={styles.categoryProgressCard}>
          <View style={styles.categoryHeader}>
            <LinearGradient
              colors={category.color}
              style={styles.categoryIcon}
            >
              <Icon name={category.icon} size={20} color="#FFFFFF" />
            </LinearGradient>
            <View style={styles.categoryInfo}>
              <Text style={styles.categoryTitle}>{category.title}</Text>
              <Text style={styles.categoryProgress}>
                {category.completed}/{category.total} prompts completed
              </Text>
            </View>
            <Text style={styles.categoryPercentage}>
              {Math.round(category.percentage)}%
            </Text>
          </View>
          
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarBackground}>
              <LinearGradient
                colors={category.color}
                style={[styles.progressBarFill, { width: `${category.percentage}%` }]}
              />
            </View>
          </View>
        </View>
      ))}
    </View>
  );

  const renderWeeklyProgress = () => {
    const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const maxEntries = Math.max(...(analyticsData?.weeklyProgress || [1]));
    
    return (
      <View style={styles.weeklyProgressContainer}>
        <Text style={styles.sectionTitle}>Weekly Activity</Text>
        <Text style={styles.sectionSubtitle}>Your journaling consistency over the past 7 days</Text>
        
        <View style={styles.weeklyChart}>
          {(analyticsData?.weeklyProgress || []).map((entries, index) => (
            <View key={index} style={styles.weeklyDay}>
              <View style={styles.weeklyBarContainer}>
                <View
                  style={[
                    styles.weeklyBar,
                    {
                      height: Math.min(Math.max((entries / maxEntries) * 55, 4), 55),
                      backgroundColor: entries > 0 ? '#667eea' : '#E0E0E0',
                    }
                  ]}
                />
              </View>
              <Text style={styles.weeklyDayLabel}>{days[index]}</Text>
              <Text style={styles.weeklyDayCount}>{entries}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderInsights = () => (
    <View style={styles.insightsContainer}>
      <View style={styles.insightsHeader}>
        <Text style={styles.sectionTitle}>AI Insights</Text>
        <TouchableOpacity
          style={styles.viewAllButton}
          onPress={() => setShowInsightsModal(true)}
        >
          <Text style={styles.viewAllText}>View All</Text>
          <Icon name="chevron-forward" size={16} color="#667eea" />
        </TouchableOpacity>
      </View>
      
      {(analyticsData?.insights || []).slice(0, 2).map((insight, index) => (
        <View key={index} style={styles.insightCard}>
          <Text style={styles.insightText}>{insight}</Text>
        </View>
      ))}
    </View>
  );

  const renderInsightsModal = () => (
    <Modal
      visible={showInsightsModal}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>AI Insights</Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setShowInsightsModal(false)}
          >
            <Icon name="close" size={24} color="#333" />
          </TouchableOpacity>
        </View>
        
        <ScrollView style={styles.modalContent}>
          {(analyticsData?.insights || []).map((insight, index) => (
            <View key={index} style={styles.modalInsightCard}>
              <Text style={styles.modalInsightText}>{insight}</Text>
            </View>
          ))}
          
          <TouchableOpacity
            style={styles.exportButton}
            onPress={exportJournalData}
          >
            <Icon name="share-outline" size={20} color="#FFFFFF" />
            <Text style={styles.exportButtonText}>Export Summary</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <Text style={styles.loadingText}>Loading analytics...</Text>
      </View>
    );
  }

  return (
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
          <Text style={styles.headerTitle}>Journal Analytics</Text>
          <Text style={styles.headerSubtitle}>Track your therapeutic journaling journey</Text>
        </View>

        <TouchableOpacity
          style={styles.historyButton}
          onPress={() => navigation.navigate('TherapyHistory')}
        >
          <Icon name="library" size={18} color="#FFFFFF" />
          <Text style={styles.historyButtonText}>History</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exportHeaderButton}
          onPress={exportJournalData}
        >
          <Icon name="share-outline" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </LinearGradient>

      <Animated.ScrollView 
        style={[
          styles.content,
          { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {renderTimeframeSelector()}
        {renderOverviewCards()}
        {renderCategoryProgress()}
        {renderWeeklyProgress()}
        {renderInsights()}
        
        <View style={styles.bottomSpacing} />
      </Animated.ScrollView>

      {renderInsightsModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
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
    marginLeft: 10,
  },
  historyButtonText: {
    fontSize: 9,
    color: '#FFFFFF',
    marginTop: 2,
    fontWeight: '500',
  },
  exportHeaderButton: {
    marginLeft: 15,
  },
  content: {
    flex: 1,
  },
  timeframeContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  timeframeButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    marginHorizontal: 4,
    alignItems: 'center',
  },
  selectedTimeframeButton: {
    backgroundColor: '#667eea',
  },
  timeframeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  selectedTimeframeText: {
    color: '#FFFFFF',
  },
  overviewContainer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
  },
  overviewRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  overviewCard: {
    flex: 1,
    padding: 20,
    borderRadius: 16,
    marginHorizontal: 6,
    alignItems: 'center',
  },
  overviewNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 8,
  },
  overviewLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 4,
    textAlign: 'center',
  },
  categoryProgressContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 20,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    lineHeight: 20,
  },
  categoryProgressCard: {
    marginBottom: 16,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  categoryInfo: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  categoryProgress: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  categoryPercentage: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#667eea',
  },
  progressBarContainer: {
    marginLeft: 52,
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  weeklyProgressContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 20,
    marginBottom: 10,
  },
  weeklyChart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 100,
  },
  weeklyDay: {
    alignItems: 'center',
    flex: 1,
  },
  weeklyBarContainer: {
    height: 60,
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 8,
  },
  weeklyBar: {
    width: 20,
    borderRadius: 2,
  },
  weeklyDayLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  weeklyDayCount: {
    fontSize: 10,
    color: '#999',
    marginTop: 2,
  },
  insightsContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 20,
    marginBottom: 10,
  },
  insightsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 14,
    color: '#667eea',
    fontWeight: '600',
    marginRight: 4,
  },
  insightCard: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#667eea',
  },
  insightText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 5,
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  modalInsightCard: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#667eea',
  },
  modalInsightText: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#667eea',
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 20,
  },
  exportButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  bottomSpacing: {
    height: 40,
  },
});

export default TherapeuticJournalAnalyticsScreen;