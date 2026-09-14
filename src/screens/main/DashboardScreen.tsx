import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Animated,
  Easing,
  Image,
  RefreshControl
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme, useAuth } from '../../contexts';
import { SafeScreen } from '../../components/common';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import DashboardGoalsWidget from '../../components/goals/DashboardGoalsWidget';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface QuickAction {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  gradient: string[];
  onPress: () => void;
}

interface ProgressCard {
  id: string;
  title: string;
  value: number;
  maxValue: number;
  unit: string;
  icon: string;
  color: string;
  trend: 'up' | 'down' | 'stable';
}

const DashboardScreen: React.FC = () => {
  const navigation = useNavigation();
  const { theme } = useTheme();
  const { user, logout } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [currentMood, setCurrentMood] = useState<string | null>(null);
  // const [streakCount] = useState(7); // Days streak
  
  const userName = user?.firstName || 'User';
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    // Start entrance animations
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
      Animated.spring(mascotScale, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
    
    // Start floating animation for mascot
    const floatingAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 3000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 8,
          duration: 3000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    
    setTimeout(() => {
      floatingAnimation.start();
    }, 1000);
    
    return () => {
      floatingAnimation.stop();
    };
  }, []);
  
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };
  
  const quickActions: QuickAction[] = [
    {
      id: 'mood-checkin',
      title: 'Daily Check-in',
      subtitle: 'How are you feeling?',
      icon: 'heart-outline',
      gradient: ['#FF6B6B', '#FF8E8E'],
      onPress: () => {
        // Navigate to mood check-in
      }
    },
    {
      id: 'chat-vana',
      title: 'Chat with Vana',
      subtitle: 'Get instant support',
      icon: 'chatbubble-outline',
      gradient: ['#4ECDC4', '#44A08D'],
      onPress: () => {
        navigation.navigate('Chat' as never);
      }
    },
    {
      id: 'breathing',
      title: 'Breathing Exercise',
      subtitle: '5 min relaxation',
      icon: 'leaf-outline',
      gradient: ['#A8E6CF', '#7FCDCD'],
      onPress: () => {
        // Navigate to breathing exercise
      }
    },
    {
      id: 'journal',
      title: 'Journal Entry',
      subtitle: 'Reflect on your day',
      icon: 'book-outline',
      gradient: ['#FFD93D', '#FF8C42'],
      onPress: () => {
        // Navigate to journal
      }
    }
  ];
  
  const progressCards: ProgressCard[] = [
    {
      id: 'wellness-score',
      title: 'Wellness Score',
      value: 78,
      maxValue: 100,
      unit: '%',
      icon: 'trending-up-outline',
      color: '#6366F1',
      trend: 'up'
    },
    {
      id: 'sleep-quality',
      title: 'Sleep Quality',
      value: 7.5,
      maxValue: 10,
      unit: '/10',
      icon: 'moon-outline',
      color: '#8B5CF6',
      trend: 'up'
    },
    {
      id: 'mood-average',
      title: 'Mood Average',
      value: 8.2,
      maxValue: 10,
      unit: '/10',
      icon: 'happy-outline',
      color: '#EC4899',
      trend: 'stable'
    }
  ];
  
  const moodOptions = [
    { emoji: '😊', label: 'Great', value: 'great' },
    { emoji: '🙂', label: 'Good', value: 'good' },
    { emoji: '😐', label: 'Okay', value: 'okay' },
    { emoji: '😔', label: 'Low', value: 'low' },
    { emoji: '😰', label: 'Struggling', value: 'struggling' }
  ];
  
  const onRefresh = () => {
    setRefreshing(true);
    // Simulate refresh
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  };
  
  const renderQuickAction = (action: QuickAction) => (
    <TouchableOpacity
      key={action.id}
      style={styles.quickActionContainer}
      onPress={action.onPress}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={action.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.quickActionGradient}
      >
        <View style={styles.quickActionContent}>
          <Icon name={action.icon} size={24} color="#FFFFFF" />
          <View style={styles.quickActionText}>
            <Text style={styles.quickActionTitle}>{action.title}</Text>
            <Text style={styles.quickActionSubtitle}>{action.subtitle}</Text>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
  
  const renderProgressCard = (card: ProgressCard) => {
    const percentage = (card.value / card.maxValue) * 100;
    
    return (
      <View key={card.id} style={styles.progressCard}>
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.progressCardGradient}
        >
          <View style={styles.progressCardHeader}>
            <View style={[styles.progressIcon, { backgroundColor: card.color }]}>
              <Icon name={card.icon} size={20} color="#FFFFFF" />
            </View>
            <Icon 
              name={
                card.trend === 'up' ? 'trending-up' : 
                card.trend === 'down' ? 'trending-down' : 'remove'
              } 
              size={16} 
              color={
                card.trend === 'up' ? '#10B981' : 
                card.trend === 'down' ? '#EF4444' : '#6B7280'
              } 
            />
          </View>
          <Text style={styles.progressTitle}>{card.title}</Text>
          <View style={styles.progressValueContainer}>
            <Text style={styles.progressValue}>
              {card.value}
              <Text style={styles.progressUnit}>{card.unit}</Text>
            </Text>
          </View>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarBackground}>
              <View 
                style={[
                  styles.progressBarFill, 
                  { width: `${percentage}%`, backgroundColor: card.color }
                ]} 
              />
            </View>
          </View>
        </LinearGradient>
      </View>
    );
  };
  
  const renderMoodOption = (option: typeof moodOptions[0]) => (
    <TouchableOpacity
      key={option.value}
      style={[
        styles.moodOption,
        currentMood === option.value && styles.moodOptionSelected
      ]}
      onPress={() => setCurrentMood(option.value)}
      activeOpacity={0.7}
    >
      <Text style={styles.moodEmoji}>{option.emoji}</Text>
      <Text style={[
        styles.moodLabel,
        currentMood === option.value && styles.moodLabelSelected
      ]}>
        {option.label}
      </Text>
    </TouchableOpacity>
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FFFFFF"
            colors={['#FFFFFF']}
          />
        }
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
          {/* Header with Mascot and Logout */}
          <View style={styles.header}>
            <View style={styles.greetingSection}>
              <Text style={styles.greeting}>{getGreeting()}, {userName}! 👋</Text>
              <Text style={styles.subtitle}>Ready to continue your wellness journey?</Text>
            </View>
            
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.logoutButton}
                onPress={logout}
                activeOpacity={0.7}
              >
                <Icon name="log-out-outline" size={24} color="rgba(255, 255, 255, 0.9)" />
              </TouchableOpacity>
              
              <Animated.View
                style={[
                  styles.mascotContainer,
                  {
                    transform: [
                      { scale: mascotScale },
                      { translateY: floatAnim }
                    ]
                  }
                ]}
              >
                <View style={styles.mascotGlow}>
                  <Image
                    source={require('../../assets/images/mascot.png')}
                    style={styles.mascotImage}
                    resizeMode="contain"
                  />
                </View>
              </Animated.View>
            </View>
          </View>
          
          {/* Wellness Streak */}
          {/* <View style={styles.streakCard}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.05)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.streakGradient}
            >
              <View style={styles.streakContent}>
                <View style={styles.streakIcon}>
                  <Icon name="flame" size={24} color="#FF6B35" />
                </View>
                <View style={styles.streakText}>
                  <Text style={styles.streakCount}>{streakCount} Day Streak!</Text>
                  <Text style={styles.streakSubtext}>Keep up the great work</Text>
                </View>
                <Icon name="chevron-forward" size={20} color="rgba(255, 255, 255, 0.8)" />
              </View>
            </LinearGradient>
          </View> */}
          
          {/* Quick Mood Check-in */}
          {/* <View style={styles.section}>
            <Text style={styles.sectionTitle}>How are you feeling today?</Text>
            <View style={styles.moodContainer}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.moodCard}
              >
                <View style={styles.moodOptions}>
                  {moodOptions.map(renderMoodOption)}
                </View>
                {currentMood && (
                  <TouchableOpacity style={styles.moodSubmitButton}>
                    <Text style={styles.moodSubmitText}>Log Mood</Text>
                  </TouchableOpacity>
                )}
              </LinearGradient>
            </View>
          </View> */}
          
          {/* Quick Actions */}
          {/* <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.quickActionsGrid}>
              {quickActions.map(renderQuickAction)}
            </View>
          </View> */}
          
          {/* Progress Overview */}
          {/* <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Your Progress</Text>
              <TouchableOpacity style={styles.viewAllButton}>
                <Text style={styles.viewAllText}>View All</Text>
                <Icon name="chevron-forward" size={16} color="rgba(255, 255, 255, 0.8)" />
              </TouchableOpacity>
            </View>
            <View style={styles.progressGrid}>
              {progressCards.map(renderProgressCard)}
            </View>
          </View> */}
          
          {/* Today's Insight */}
          {/* <View style={styles.section}>
            <Text style={styles.sectionTitle}>Today's Insight</Text>
            <View style={styles.insightCard}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.insightGradient}
              >
                <View style={styles.insightContent}>
                  <Icon name="bulb-outline" size={24} color="#FFD700" />
                  <View style={styles.insightText}>
                    <Text style={styles.insightTitle}>Mindful Moments</Text>
                    <Text style={styles.insightDescription}>
                      Taking just 5 minutes for deep breathing can reduce stress hormones by up to 25%.
                      Try our guided breathing exercise today!
                    </Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.insightButton}>
                  <Text style={styles.insightButtonText}>Try Now</Text>
                </TouchableOpacity>
              </LinearGradient>
            </View>
          </View> */}

          {/* Micro-Goals Widget */}
          <View style={styles.goalsWidgetContainer}>
            <DashboardGoalsWidget />
          </View>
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
    bottom: SCREEN_HEIGHT * 0.3,
    left: -80,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  shape3: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.5,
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  greetingSection: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  logoutButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'System',
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotGlow: {
    padding: 12,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  mascotImage: {
    width: 60,
    height: 60,
  },
  // streakCard: {
  //   marginHorizontal: 24,
  //   marginBottom: 24,
  //   borderRadius: 20,
  //   overflow: 'hidden',
  // },
  // streakGradient: {
  //   padding: 20,
  // },
  // streakContent: {
  //   flexDirection: 'row',
  //   alignItems: 'center',
  // },
  // streakIcon: {
  //   width: 48,
  //   height: 48,
  //   borderRadius: 24,
  //   backgroundColor: 'rgba(255, 255, 255, 0.15)',
  //   alignItems: 'center',
  //   justifyContent: 'center',
  //   marginRight: 16,
  // },
  // streakText: {
  //   flex: 1,
  // },
  // streakCount: {
  //   fontSize: 18,
  //   fontWeight: '700',
  //   color: '#FFFFFF',
  //   fontFamily: 'System',
  // },
  // streakSubtext: {
  //   fontSize: 14,
  //   fontWeight: '500',
  //   color: 'rgba(255, 255, 255, 0.7)',
  //   fontFamily: 'System',
  // },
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
  moodContainer: {
    paddingHorizontal: 24,
  },
  moodCard: {
    borderRadius: 20,
    padding: 20,
  },
  moodOptions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  moodOption: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    minWidth: 60,
  },
  moodOptionSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    transform: [{ scale: 1.05 }],
  },
  moodEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  moodLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'System',
  },
  moodLabelSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  moodSubmitButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignSelf: 'center',
  },
  moodSubmitText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  quickActionsGrid: {
    paddingHorizontal: 24,
    gap: 12,
  },
  quickActionContainer: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  quickActionGradient: {
    padding: 16,
  },
  quickActionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickActionText: {
    marginLeft: 16,
    flex: 1,
  },
  quickActionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  quickActionSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: 'System',
  },
  progressGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 24,
    gap: 12,
  },
  progressCard: {
    width: (SCREEN_WIDTH - 60) / 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  progressCardGradient: {
    padding: 16,
    height: 140,
  },
  progressCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 8,
    fontFamily: 'System',
  },
  progressValueContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  progressValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  progressUnit: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  progressBarContainer: {
    marginTop: 12,
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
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
    marginBottom: 16,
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
  insightButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  insightButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  goalsWidgetContainer: {
    paddingHorizontal: 24,
    marginTop: 16,
  },
});

export default DashboardScreen;