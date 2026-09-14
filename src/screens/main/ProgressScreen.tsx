import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Animated,
  Easing
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../types/navigation';
import { useTheme } from '../../contexts';
import { SafeScreen } from '../../components/common';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface MetricCard {
  id: string;
  title: string;
  value: number;
  change: number;
  changeType: 'increase' | 'decrease' | 'stable';
  icon: string;
  color: string;
  unit: string;
  timeframe: string;
}

interface ChartData {
  label: string;
  value: number;
  color: string;
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  unlocked: boolean;
  progress?: number;
  maxProgress?: number;
}

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const ProgressScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('week');
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);
  
  const wellnessMetrics: MetricCard[] = [
    {
      id: 'mood-score',
      title: 'Avg Mood Score',
      value: 8.2,
      change: 0.5,
      changeType: 'increase',
      icon: 'happy-outline',
      color: '#EC4899',
      unit: '/10',
      timeframe: 'This week'
    },
    {
      id: 'sleep-hours',
      title: 'Sleep Quality',
      value: 7.8,
      change: -0.2,
      changeType: 'decrease',
      icon: 'moon-outline',
      color: '#8B5CF6',
      unit: '/10',
      timeframe: 'Avg per night'
    },
    {
      id: 'stress-level',
      title: 'Stress Level',
      value: 3.2,
      change: -0.8,
      changeType: 'decrease',
      icon: 'heart-outline',
      color: '#10B981',
      unit: '/10',
      timeframe: 'Lower is better'
    },
    {
      id: 'activity-score',
      title: 'Activity Score',
      value: 85,
      change: 12,
      changeType: 'increase',
      icon: 'fitness-outline',
      color: '#F59E0B',
      unit: '%',
      timeframe: 'Weekly goal'
    }
  ];
  
  const weeklyMoodData: ChartData[] = [
    { label: 'Mon', value: 7.5, color: '#EC4899' },
    { label: 'Tue', value: 8.2, color: '#EC4899' },
    { label: 'Wed', value: 6.8, color: '#EC4899' },
    { label: 'Thu', value: 9.1, color: '#EC4899' },
    { label: 'Fri', value: 8.7, color: '#EC4899' },
    { label: 'Sat', value: 9.3, color: '#EC4899' },
    { label: 'Sun', value: 8.5, color: '#EC4899' }
  ];
  
  const achievements: Achievement[] = [
    {
      id: 'week-streak',
      title: '7-Day Streak',
      description: 'Checked in 7 days in a row',
      icon: 'flame',
      color: '#FF6B35',
      unlocked: true
    },
    {
      id: 'mood-warrior',
      title: 'Mood Warrior',
      description: 'Logged mood 30 times',
      icon: 'shield',
      color: '#6366F1',
      unlocked: true
    },
    {
      id: 'sleep-master',
      title: 'Sleep Master',
      description: 'Maintain 8+ hours for a week',
      icon: 'moon',
      color: '#8B5CF6',
      unlocked: false,
      progress: 5,
      maxProgress: 7
    },
    {
      id: 'wellness-expert',
      title: 'Wellness Expert',
      description: 'Complete 50 activities',
      icon: 'star',
      color: '#F59E0B',
      unlocked: false,
      progress: 32,
      maxProgress: 50
    }
  ];
  
  const periods = [
    { id: 'week' as const, label: 'Week' },
    { id: 'month' as const, label: 'Month' },
    { id: 'year' as const, label: 'Year' }
  ];
  
  const renderMetricCard = (metric: MetricCard) => {
    const changeIcon = metric.changeType === 'increase' ? 'trending-up' : 
                      metric.changeType === 'decrease' ? 'trending-down' : 'remove';
    const changeColor = metric.changeType === 'increase' ? '#10B981' : 
                       metric.changeType === 'decrease' ? '#EF4444' : '#6B7280';
    
    return (
      <View key={metric.id} style={styles.metricCard}>
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.05)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.metricGradient}
        >
          <View style={styles.metricHeader}>
            <View style={[styles.metricIcon, { backgroundColor: metric.color }]}>
              <Icon name={metric.icon} size={20} color="#FFFFFF" />
            </View>
            <View style={styles.changeIndicator}>
              <Icon name={changeIcon} size={16} color={changeColor} />
              <Text style={[styles.changeText, { color: changeColor }]}>
                {metric.changeType === 'increase' ? '+' : metric.changeType === 'decrease' ? '' : '±'}{metric.change}
              </Text>
            </View>
          </View>
          <Text style={styles.metricTitle}>{metric.title}</Text>
          <View style={styles.metricValueContainer}>
            <Text style={styles.metricValue}>
              {metric.value}
              <Text style={styles.metricUnit}>{metric.unit}</Text>
            </Text>
          </View>
          <Text style={styles.metricTimeframe}>{metric.timeframe}</Text>
        </LinearGradient>
      </View>
    );
  };
  
  const renderChartBar = (data: ChartData, index: number) => {
    const maxValue = Math.max(...weeklyMoodData.map(d => d.value));
    const height = (data.value / maxValue) * 100;
    
    return (
      <View key={data.label} style={styles.chartBarContainer}>
        <View style={styles.chartBar}>
          <View 
            style={[
              styles.chartBarFill, 
              { 
                height: `${height}%`, 
                backgroundColor: data.color 
              }
            ]} 
          />
        </View>
        <Text style={styles.chartLabel}>{data.label}</Text>
        <Text style={styles.chartValue}>{data.value}</Text>
      </View>
    );
  };
  
  const renderAchievement = (achievement: Achievement) => (
    <View key={achievement.id} style={styles.achievementCard}>
      <LinearGradient
        colors={
          achievement.unlocked 
            ? ['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.05)']
            : ['rgba(255, 255, 255, 0.08)', 'rgba(255, 255, 255, 0.02)']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.achievementGradient}
      >
        <View style={styles.achievementHeader}>
          <View style={[
            styles.achievementIcon, 
            { 
              backgroundColor: achievement.unlocked ? achievement.color : 'rgba(255, 255, 255, 0.2)',
              opacity: achievement.unlocked ? 1 : 0.5
            }
          ]}>
            <Icon 
              name={achievement.icon} 
              size={24} 
              color={achievement.unlocked ? "#FFFFFF" : "rgba(255, 255, 255, 0.6)"} 
            />
          </View>
          {achievement.unlocked && (
            <View style={styles.unlockedBadge}>
              <Icon name="checkmark-circle" size={16} color="#10B981" />
            </View>
          )}
        </View>
        <Text style={[
          styles.achievementTitle,
          { opacity: achievement.unlocked ? 1 : 0.6 }
        ]}>
          {achievement.title}
        </Text>
        <Text style={[
          styles.achievementDescription,
          { opacity: achievement.unlocked ? 0.8 : 0.5 }
        ]}>
          {achievement.description}
        </Text>
        {!achievement.unlocked && achievement.progress && achievement.maxProgress && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View 
                style={[
                  styles.progressFill, 
                  { 
                    width: `${(achievement.progress / achievement.maxProgress) * 100}%`,
                    backgroundColor: achievement.color
                  }
                ]} 
              />
            </View>
            <Text style={styles.progressText}>
              {achievement.progress}/{achievement.maxProgress}
            </Text>
          </View>
        )}
      </LinearGradient>
    </View>
  );

  return (
    <SafeScreen
      backgroundColor="#6366F1"
      statusBarStyle="light-content"
      excludeBottom={true}
      edges={['top']}
    >
      {/* Background Gradient */}
      <LinearGradient
        colors={[
          '#6366F1', // Modern indigo
          '#8B5CF6', // Vibrant purple  
          '#EC4899', // Bright pink
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, styles.gradientOffset]}
      />
      
      {/* Animated background shapes */}
      <View style={styles.backgroundShapes}>
        <View style={styles.shape1} />
        <View style={styles.shape2} />
        <View style={styles.shape3} />
      </View>
      
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Your Progress</Text>
            <Text style={styles.headerSubtitle}>Track your wellness journey</Text>
          </View>
          
          {/* Quick Wellness Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Wellness Tools</Text>
            <View style={styles.quickActionsContainer}>
              <TouchableOpacity 
                style={styles.quickActionCard}
                onPress={() => navigation.navigate('BreathingExercise')}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#10B981', '#059669']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.quickActionGradient}
                >
                  <Icon name="leaf" size={32} color="#FFFFFF" />
                  <Text style={styles.quickActionTitle}>Breathing Exercise</Text>
                  <Text style={styles.quickActionSubtitle}>Reduce stress & improve focus</Text>
                  <View style={styles.quickActionBadge}>
                    <Text style={styles.quickActionBadgeText}>5 min</Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.quickActionCard}
                onPress={() => navigation.navigate('Chat' as never)}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#6366F1', '#8B5CF6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.quickActionGradient}
                >
                  <Icon name="chatbubble-ellipses" size={32} color="#FFFFFF" />
                  <Text style={styles.quickActionTitle}>Chat with Vana</Text>
                  <Text style={styles.quickActionSubtitle}>AI support & guidance</Text>
                  <View style={styles.quickActionBadge}>
                    <Text style={styles.quickActionBadgeText}>24/7</Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
          
          {/* Wellness Metrics */}
          {/* <View style={styles.section}>
            <Text style={styles.sectionTitle}>Wellness Metrics</Text>
            <View style={styles.metricsGrid}>
              {wellnessMetrics.map(renderMetricCard)}
            </View>
          </View> */}
          
          {/* Mood Chart */}
          {/* <View style={styles.section}>
            <Text style={styles.sectionTitle}>Mood Trends</Text>
            <View style={styles.chartCard}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.chartGradient}
              >
                <View style={styles.chartHeader}>
                  <Text style={styles.chartTitle}>Weekly Mood Score</Text>
                  <Text style={styles.chartAverage}>Avg: 8.2/10</Text>
                </View>
                <View style={styles.chart}>
                  {weeklyMoodData.map(renderChartBar)}
                </View>
              </LinearGradient>
            </View>
          </View> */}
          
          {/* Achievements */}
          {/* <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Achievements</Text>
              <TouchableOpacity style={styles.viewAllButton}>
                <Text style={styles.viewAllText}>View All</Text>
                <Icon name="chevron-forward" size={16} color="rgba(255, 255, 255, 0.8)" />
              </TouchableOpacity>
            </View>
            <View style={styles.achievementsGrid}>
              {achievements.map(renderAchievement)}
            </View>
          </View> */}
          
          {/* Insights */}
          {/* <View style={styles.section}>
            <Text style={styles.sectionTitle}>Weekly Insights</Text>
            <View style={styles.insightCard}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.insightGradient}
              >
                <View style={styles.insightContent}>
                  <Icon name="trending-up" size={32} color="#10B981" />
                  <View style={styles.insightText}>
                    <Text style={styles.insightTitle}>Great Progress!</Text>
                    <Text style={styles.insightDescription}>
                      Your mood scores have improved by 15% this week. Keep up the great work with your daily check-ins!
                    </Text>
                  </View>
                </View>
              </LinearGradient>
            </View>
          </View> */}
        </Animated.View>
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  gradientOffset: {
    top: -50,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100, // Account for tab bar
  },
  backgroundShapes: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  shape1: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.1,
    right: -100,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  shape2: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.4,
    left: -80,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  shape3: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.6,
    right: SCREEN_WIDTH * 0.2,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  content: {
    flex: 1,
    zIndex: 2,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
    fontFamily: 'System',
  },
  headerSubtitle: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'System',
  },
  periodSelector: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  periodButtons: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 4,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  periodButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  periodButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'System',
  },
  periodButtonTextActive: {
    color: '#FFFFFF',
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    paddingHorizontal: 24,
    fontFamily: 'System',
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    marginRight: 4,
    fontFamily: 'System',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 24,
    gap: 12,
  },
  metricCard: {
    width: (SCREEN_WIDTH - 60) / 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  metricGradient: {
    padding: 16,
    minHeight: 140,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  metricIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  changeText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'System',
  },
  metricTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 8,
    fontFamily: 'System',
  },
  metricValueContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  metricValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  metricUnit: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  metricTimeframe: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.6)',
    marginTop: 8,
    fontFamily: 'System',
  },
  chartCard: {
    marginHorizontal: 24,
    borderRadius: 20,
    overflow: 'hidden',
  },
  chartGradient: {
    padding: 20,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  chartAverage: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'System',
  },
  chart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 120,
  },
  chartBarContainer: {
    alignItems: 'center',
    flex: 1,
  },
  chartBar: {
    height: 80,
    width: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  chartBarFill: {
    borderRadius: 10,
    minHeight: 8,
  },
  chartLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 8,
    fontFamily: 'System',
  },
  chartValue: {
    fontSize: 10,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.6)',
    marginTop: 2,
    fontFamily: 'System',
  },
  achievementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 24,
    gap: 12,
  },
  achievementCard: {
    width: (SCREEN_WIDTH - 60) / 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  achievementGradient: {
    padding: 16,
    minHeight: 120,
  },
  achievementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  achievementIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockedBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
    fontFamily: 'System',
  },
  achievementDescription: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 16,
    fontFamily: 'System',
  },
  progressContainer: {
    marginTop: 12,
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'System',
  },
  insightCard: {
    marginHorizontal: 24,
    borderRadius: 20,
    overflow: 'hidden',
  },
  insightGradient: {
    padding: 20,
  },
  insightContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  insightText: {
    marginLeft: 16,
    flex: 1,
  },
  insightTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
    fontFamily: 'System',
  },
  insightDescription: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 20,
    fontFamily: 'System',
  },
  quickActionsContainer: {
    paddingHorizontal: 24,
    gap: 16,
  },
  quickActionCard: {
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  quickActionGradient: {
    padding: 24,
    position: 'relative',
  },
  quickActionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 4,
    fontFamily: 'System',
  },
  quickActionSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 16,
    fontFamily: 'System',
  },
  quickActionBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  quickActionBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
});

export default ProgressScreen;