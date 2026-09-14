import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Easing,
  RefreshControl,
  Vibration,
  Platform,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../types/navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts';
import { useRewards } from '../../contexts/RewardsContext';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { moodTrackingService } from '../../services/moodTrackingService';
import { toastService } from '../../services/toastService';
import DailyMoodModal from '../../components/DailyMoodModal';
import moodCheckService from '../../services/moodCheckService';
import rewardsService from '../../services/rewardsService';
import WellnessProbeService from '../../services/WellnessProbeService';
import { useWellnessCard } from '../../contexts/WellnessCardContext';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

// ============================================================================
// THEME CONSTANTS
// ============================================================================

const COLORS = {
  primary: '#6366F1',
  primaryLight: '#818CF8',
  secondary: '#8B5CF6',
  background: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAFC',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  success: '#10B981',
  successLight: '#D1FAE5',
  warning: '#F59E0B',
  warningLight: '#FEF3C7',
  pink: '#EC4899',
  pinkLight: '#FCE7F3',
};

// ============================================================================
// BACKGROUND COMPONENT
// ============================================================================

const DashboardBackground: React.FC = () => {
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Subtle gradient from theme colors */}
      <LinearGradient
        colors={[
          'rgba(99, 102, 241, 0.08)',  // Primary with very low opacity
          'rgba(139, 92, 246, 0.04)',   // Secondary even softer
          COLORS.background,             // Blend into background
        ]}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      {/* Decorative shapes */}
      <View style={bgStyles.shapeContainer}>
        <View style={[bgStyles.shape, bgStyles.shape1]} />
        <View style={[bgStyles.shape, bgStyles.shape2]} />
        <View style={[bgStyles.shape, bgStyles.shape3]} />
      </View>
    </View>
  );
};

const bgStyles = StyleSheet.create({
  shapeContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  shape: {
    position: 'absolute',
    borderRadius: 999,
  },
  shape1: {
    width: 200,
    height: 200,
    top: -60,
    right: -40,
    backgroundColor: 'rgba(99, 102, 241, 0.06)',
  },
  shape2: {
    width: 150,
    height: 150,
    top: 180,
    left: -50,
    backgroundColor: 'rgba(139, 92, 246, 0.05)',
  },
  shape3: {
    width: 120,
    height: 120,
    bottom: 200,
    right: -30,
    backgroundColor: 'rgba(236, 72, 153, 0.04)',
  },
});

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const MainDashboardScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const { user } = useAuth();
  const { refreshRewards, rewards } = useRewards();
  const { showCard } = useWellnessCard();
  const insets = useSafeAreaInsets();

  // State
  const [refreshing, setRefreshing] = useState(false);
  const [showMoodModal, setShowMoodModal] = useState(false);
  const [todaysMoodLogged, setTodaysMoodLogged] = useState(false);
  const [breathingCompleted, setBreathingCompleted] = useState(false);
  const [journalCompleted, setJournalCompleted] = useState(false);
  const [chatCompleted, setChatCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.95)).current;

  const userName = user?.firstName || 'Student';
  const horizontalPadding = 20;

  // ============================================================================
  // LIFECYCLE
  // ============================================================================

  useEffect(() => {
    initializeDashboard();
    runEntranceAnimation();
    checkMoodModal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      checkTodaysMood();
      checkTodaysActivities();
      refreshRewards();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // ============================================================================
  // FUNCTIONS
  // ============================================================================

  const initializeDashboard = async () => {
    try {
      await moodTrackingService.getMoodStats();
      await moodTrackingService.syncWithBackend();
    } catch (error) {
      console.error('Dashboard init failed:', error);
    }
  };

  const checkMoodModal = async () => {
    try {
      const shouldShow = await moodCheckService.shouldShowMoodCheck();
      if (shouldShow) {
        setTimeout(() => setShowMoodModal(true), 1500);
      }
    } catch (error) {
      console.error('Mood modal check failed:', error);
    }
  };

  const checkTodaysMood = async () => {
    try {
      const lastEntry = await moodTrackingService.getLastMoodEntry();
      if (lastEntry) {
        const lastDate = new Date(lastEntry.timestamp);
        const today = new Date();
        setTodaysMoodLogged(
          lastDate.toDateString() === today.toDateString()
        );
      }
    } catch (error) {
      console.error('Check mood failed:', error);
    }
  };

  const checkTodaysActivities = async () => {
    try {
      const completed = await rewardsService.getTodayCompletedActivities();
      setBreathingCompleted(completed.breathing);
      setJournalCompleted(completed.journal);
      setChatCompleted(completed.chat);
    } catch (error) {
      console.error('Check activities failed:', error);
    }
  };

  const runEntranceAnimation = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 60,
        friction: 12,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await initializeDashboard();
    await refreshRewards();
    await checkTodaysMood();
    await checkTodaysActivities();
    setRefreshing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMoodSelect = async (moodIndex: number) => {
    try {
      setIsLoading(true);
      await moodCheckService.recordMoodCheck();
      const moodLabels = ['Struggling', 'Low', 'Okay', 'Good', 'Great'];
      const result = await moodTrackingService.recordMood(
        moodIndex + 1,
        `Feeling ${moodLabels[moodIndex]}`
      );

      if (result.success) {
        refreshRewards(); // fire-and-forget — toast uses result.rewards, not context state
        setTodaysMoodLogged(true);
        if (result.rewards) {
          toastService.show({
            title: '🎉 Mood Logged!',
            message: `+${result.rewards.gemsEarned} gems, +${result.rewards.xpEarned} XP`,
            type: 'success'
          });
        } else {
          toastService.showMoodTracked(moodLabels[moodIndex]);
        }
        if (user?.id) {
          setTimeout(() => {
            if (moodIndex <= 1) {
              WellnessProbeService.generateStrengthCard(user.id, showCard);
            } else {
              WellnessProbeService.checkAndRecommend(user.id, 'mood', showCard);
            }
          }, 2500);
        }
      }
    } catch (error: any) {
      toastService.show({
        title: 'Error',
        message: error.message || 'Failed to record mood',
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const navigateTo = (screen: string) => {
    Vibration.vibrate(30);
    navigation.navigate(screen as never);
  };

  const handleActivityTap = (type: string) => {
    Vibration.vibrate(30);
    switch (type) {
      case 'mood':
        if (!todaysMoodLogged) setShowMoodModal(true);
        else toastService.show({ title: 'Done', message: 'Already logged today!', type: 'success' });
        break;
      case 'breathing':
        navigateTo('BreathingExercise');
        break;
      case 'journal':
        navigateTo('Journal');
        break;
      case 'chat':
        navigateTo('RAGChat');
        break;
    }
  };

  // ============================================================================
  // COMPUTED
  // ============================================================================

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return { text: 'Good Morning', icon: 'sunny-outline' };
    if (hour < 17) return { text: 'Good Afternoon', icon: 'partly-sunny-outline' };
    if (hour < 21) return { text: 'Good Evening', icon: 'moon-outline' };
    return { text: 'Good Night', icon: 'cloudy-night-outline' };
  };

  const greeting = getGreeting();
  const streak = rewards?.currentStreak || 0;
  const level = rewards?.level || 1;
  const gems = rewards?.gems || 0;
  // Compute XP progress client-side since backend xpProgress can be unreliable
  const currentXP = rewards?.xp || 0;
  const xpNeeded = rewards?.xpForNextLevel || 1000;
  const xpProgress = xpNeeded > 0 ? Math.min((currentXP / xpNeeded) * 100, 100) : 0;

  const completedActivities = [todaysMoodLogged, breathingCompleted, journalCompleted, chatCompleted].filter(Boolean).length;

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <DashboardBackground />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 100 }
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        <Animated.View
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }]
            }
          ]}
        >
          {/* ============== HEADER ============== */}
          <View style={[styles.header, { paddingHorizontal: horizontalPadding }]}>
            <View style={styles.headerLeft}>
              <View style={styles.greetingRow}>
                <Icon name={greeting.icon} size={20} color={COLORS.primary} />
                <Text style={styles.greetingLabel}>{greeting.text}</Text>
              </View>
              <Text style={styles.userName}>{userName}</Text>
            </View>

            <TouchableOpacity
              style={styles.gemButton}
              onPress={() => navigateTo('Rewards')}
              activeOpacity={0.7}
            >
              <Text style={styles.gemEmoji}>💎</Text>
              <Text style={styles.gemCount}>{gems.toLocaleString()}</Text>
            </TouchableOpacity>

            {/* TEMP DEBUG BUTTON */}
            <TouchableOpacity
              style={{ marginLeft: 8, padding: 10, backgroundColor: '#FECACA', borderRadius: 20 }}
              onPress={() => setShowMoodModal(true)}
            >
              <Icon name="flask-outline" size={20} color="#EF4444" />
            </TouchableOpacity>
          </View>

          {/* ============== STATS ROW ============== */}
          <View style={[styles.statsRow, { paddingHorizontal: horizontalPadding }]}>
            {/* Streak Card */}
            <View style={[styles.statCard, styles.statCardShadow]}>
              <View style={styles.statIconWrap}>
                <Text style={styles.statEmoji}>🔥</Text>
              </View>
              <Text style={styles.statValue}>{streak}</Text>
              <Text style={styles.statLabel}>Day Streak</Text>
            </View>

            {/* Level Card */}
            <View style={[styles.statCard, styles.statCardShadow, { marginLeft: 12, marginRight: 12 }]}>
              <View style={[styles.statIconWrap, { backgroundColor: COLORS.pinkLight }]}>
                <Text style={styles.statEmoji}>⭐</Text>
              </View>
              <Text style={styles.statValue}>Lv {level}</Text>
              <Text style={styles.statLabel}>{rewards?.tier || 'Seedling'}</Text>
            </View>

            {/* Progress Card */}
            <View style={[styles.statCard, styles.statCardShadow]}>
              <View style={[styles.statIconWrap, { backgroundColor: COLORS.successLight }]}>
                <Text style={styles.statEmoji}>📈</Text>
              </View>
              <Text style={styles.statValue}>{completedActivities}/4</Text>
              <Text style={styles.statLabel}>Today</Text>
            </View>
          </View>

          {/* ============== XP PROGRESS ============== */}
          <View style={[styles.xpSection, { marginHorizontal: horizontalPadding }]}>
            <View style={styles.xpHeader}>
              <Text style={styles.xpTitle}>Level Progress</Text>
              <Text style={styles.xpPercent}>{Math.round(xpProgress)}%</Text>
            </View>
            <View style={styles.xpTrack}>
              <LinearGradient
                colors={[COLORS.primary, COLORS.secondary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.xpFill, { width: `${Math.max(xpProgress, 2)}%` }]}
              />
            </View>
            <Text style={styles.xpSubtext}>
              {(rewards?.xp || 0).toLocaleString()} / {(rewards?.xpForNextLevel || 1000).toLocaleString()} XP to Level {level + 1}
            </Text>
          </View>

          {/* ============== QUICK ACTIONS ============== */}
          <View style={[styles.section, { paddingHorizontal: horizontalPadding }]}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>

            {Platform.OS === 'ios' ? (
              // ===== iOS DESIGN =====
              <>
                <View style={styles.iosActionsRow}>
                  <TouchableOpacity
                    style={styles.iosActionCard}
                    onPress={() => navigateTo('RAGChat')}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.iosActionIcon, { backgroundColor: '#EDE9FE' }]}>
                      <Icon name="chatbubble-ellipses" size={22} color="#8B5CF6" />
                    </View>
                    <Text style={styles.iosActionTitle}>Chat with Vana</Text>
                    <Text style={styles.iosActionSub}>AI Companion</Text>
                  </TouchableOpacity>

                  <View style={styles.iosActionSpacer} />

                  <TouchableOpacity
                    style={styles.iosActionCard}
                    onPress={() => navigateTo('BreathingExercise')}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.iosActionIcon, { backgroundColor: '#D1FAE5' }]}>
                      <Icon name="leaf" size={22} color="#10B981" />
                    </View>
                    <Text style={styles.iosActionTitle}>Breathing</Text>
                    <Text style={styles.iosActionSub}>Relax & Focus</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.iosActionsRowSecond}>
                  <TouchableOpacity
                    style={styles.iosActionCard}
                    onPress={() => navigateTo('Journal')}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.iosActionIcon, { backgroundColor: '#FEF3C7' }]}>
                      <Icon name="book" size={22} color="#F59E0B" />
                    </View>
                    <Text style={styles.iosActionTitle}>Journal</Text>
                    <Text style={styles.iosActionSub}>Write & Reflect</Text>
                  </TouchableOpacity>

                  <View style={styles.iosActionSpacer} />

                  <TouchableOpacity
                    style={styles.iosActionCard}
                    onPress={() => navigateTo('MLDataDashboard')}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.iosActionIcon, { backgroundColor: '#FCE7F3' }]}>
                      <Icon name="analytics" size={22} color="#EC4899" />
                    </View>
                    <Text style={styles.iosActionTitle}>ML Dashboard</Text>
                    <Text style={styles.iosActionSub}>Track Progress</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              // ===== ANDROID DESIGN =====
              <>
                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={[styles.actionCardFlex, styles.actionCardShadow]}
                    onPress={() => navigateTo('RAGChat')}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={['#8B5CF6', '#6366F1']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.actionGradient}
                    >
                      <View style={styles.actionIconCircle}>
                        <Icon name="chatbubble-ellipses" size={24} color="#FFF" />
                      </View>
                      <Text style={styles.actionTitle}>Chat with Vana</Text>
                      <Text style={styles.actionSub}>AI Companion</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  <View style={styles.actionSpacer} />

                  <TouchableOpacity
                    style={[styles.actionCardFlex, styles.actionCardShadow]}
                    onPress={() => navigateTo('BreathingExercise')}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={['#10B981', '#059669']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.actionGradient}
                    >
                      <View style={styles.actionIconCircle}>
                        <Icon name="leaf" size={24} color="#FFF" />
                      </View>
                      <Text style={styles.actionTitle}>Breathing</Text>
                      <Text style={styles.actionSub}>Relax & Focus</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>

                <View style={[styles.actionsRow, { marginTop: 12 }]}>
                  <TouchableOpacity
                    style={[styles.actionCardFlex, styles.actionCardShadow]}
                    onPress={() => navigateTo('Journal')}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={['#F59E0B', '#D97706']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.actionGradient}
                    >
                      <View style={styles.actionIconCircle}>
                        <Icon name="book" size={24} color="#FFF" />
                      </View>
                      <Text style={styles.actionTitle}>Journal</Text>
                      <Text style={styles.actionSub}>Write & Reflect</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  <View style={styles.actionSpacer} />

                  <TouchableOpacity
                    style={[styles.actionCardFlex, styles.actionCardShadow]}
                    onPress={() => navigateTo('MLDataDashboard')}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={['#EC4899', '#DB2777']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.actionGradient}
                    >
                      <View style={styles.actionIconCircle}>
                        <Icon name="analytics" size={24} color="#FFF" />
                      </View>
                      <Text style={styles.actionTitle}>ML Dashboard</Text>
                      <Text style={styles.actionSub}>Track Progress</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>

          {/* ============== DAILY ACTIVITIES ============== */}
          <View style={[styles.section, { paddingHorizontal: horizontalPadding }]}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Today's Goals</Text>
              <View style={styles.progressPill}>
                <Text style={styles.progressPillText}>{completedActivities}/4 Done</Text>
              </View>
            </View>

            {/* Mood Check-in */}
            <TouchableOpacity
              style={[styles.goalCard, styles.goalCardShadow, todaysMoodLogged && styles.goalCardDone]}
              onPress={() => handleActivityTap('mood')}
              activeOpacity={0.7}
              disabled={isLoading}
            >
              <View style={[styles.goalIcon, { backgroundColor: todaysMoodLogged ? COLORS.successLight : COLORS.pinkLight }]}>
                <Icon
                  name={todaysMoodLogged ? 'checkmark-circle' : 'happy-outline'}
                  size={22}
                  color={todaysMoodLogged ? COLORS.success : COLORS.pink}
                />
              </View>
              <View style={styles.goalContent}>
                <Text style={styles.goalTitle}>Mood Check-in</Text>
                <Text style={styles.goalDesc}>How are you feeling today?</Text>
              </View>
              <View style={styles.goalReward}>
                {todaysMoodLogged ? (
                  <View style={styles.doneBadge}>
                    <Icon name="checkmark" size={14} color="#FFF" />
                  </View>
                ) : (
                  <>
                    <Text style={styles.rewardText}>+10 💎</Text>
                    <Text style={styles.rewardText}>+20 ⭐</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>

            {/* Breathing */}
            <TouchableOpacity
              style={[styles.goalCard, styles.goalCardShadow, breathingCompleted && styles.goalCardDone, { marginTop: 10 }]}
              onPress={() => handleActivityTap('breathing')}
              activeOpacity={0.7}
            >
              <View style={[styles.goalIcon, { backgroundColor: breathingCompleted ? COLORS.successLight : '#D1FAE5' }]}>
                <Icon
                  name={breathingCompleted ? 'checkmark-circle' : 'leaf-outline'}
                  size={22}
                  color={breathingCompleted ? COLORS.success : '#059669'}
                />
              </View>
              <View style={styles.goalContent}>
                <Text style={styles.goalTitle}>Breathing Exercise</Text>
                <Text style={styles.goalDesc}>Take 5 minutes to relax</Text>
              </View>
              <View style={styles.goalReward}>
                {breathingCompleted ? (
                  <View style={styles.doneBadge}>
                    <Icon name="checkmark" size={14} color="#FFF" />
                  </View>
                ) : (
                  <>
                    <Text style={styles.rewardText}>+15 💎</Text>
                    <Text style={styles.rewardText}>+30 ⭐</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>

            {/* Journal */}
            <TouchableOpacity
              style={[styles.goalCard, styles.goalCardShadow, journalCompleted && styles.goalCardDone, { marginTop: 10 }]}
              onPress={() => handleActivityTap('journal')}
              activeOpacity={0.7}
            >
              <View style={[styles.goalIcon, { backgroundColor: journalCompleted ? COLORS.successLight : COLORS.warningLight }]}>
                <Icon
                  name={journalCompleted ? 'checkmark-circle' : 'book-outline'}
                  size={22}
                  color={journalCompleted ? COLORS.success : COLORS.warning}
                />
              </View>
              <View style={styles.goalContent}>
                <Text style={styles.goalTitle}>Journal Entry</Text>
                <Text style={styles.goalDesc}>Write about your day</Text>
              </View>
              <View style={styles.goalReward}>
                {journalCompleted ? (
                  <View style={styles.doneBadge}>
                    <Icon name="checkmark" size={14} color="#FFF" />
                  </View>
                ) : (
                  <>
                    <Text style={styles.rewardText}>+20 💎</Text>
                    <Text style={styles.rewardText}>+40 ⭐</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>

            {/* Chat */}
            <TouchableOpacity
              style={[styles.goalCard, styles.goalCardShadow, chatCompleted && styles.goalCardDone, { marginTop: 10 }]}
              onPress={() => handleActivityTap('chat')}
              activeOpacity={0.7}
            >
              <View style={[styles.goalIcon, { backgroundColor: chatCompleted ? COLORS.successLight : '#EDE9FE' }]}>
                <Icon
                  name={chatCompleted ? 'checkmark-circle' : 'chatbubbles-outline'}
                  size={22}
                  color={chatCompleted ? COLORS.success : COLORS.secondary}
                />
              </View>
              <View style={styles.goalContent}>
                <Text style={styles.goalTitle}>Talk to Vana</Text>
                <Text style={styles.goalDesc}>Share your thoughts</Text>
              </View>
              <View style={styles.goalReward}>
                {chatCompleted ? (
                  <View style={styles.doneBadge}>
                    <Icon name="checkmark" size={14} color="#FFF" />
                  </View>
                ) : (
                  <>
                    <Text style={styles.rewardText}>+15 💎</Text>
                    <Text style={styles.rewardText}>+30 ⭐</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>
          </View>

        </Animated.View>
      </ScrollView>

      {/* Mood Modal */}
      <DailyMoodModal
        visible={showMoodModal}
        onClose={() => setShowMoodModal(false)}
        onMoodSelect={handleMoodSelect}
      />

      {/* Loading Overlay */}
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Processing...</Text>
          </View>
        </View>
      )}
    </View>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerLeft: {
    flex: 1,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  greetingLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 6,
    fontWeight: '500',
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
  userName: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
  gemButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  gemEmoji: {
    fontSize: 16,
  },
  gemCount: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginLeft: 6,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },

  // Stats Row
  statsRow: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
  },
  statCardShadow: {
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  statIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.warningLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statEmoji: {
    fontSize: 18,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif' },
    }),
  },

  // XP Section
  xpSection: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  xpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  xpTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
  xpPercent: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
  xpTrack: {
    height: 10,
    backgroundColor: COLORS.border,
    borderRadius: 5,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  xpSubtext: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 8,
    textAlign: 'center',
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif' },
    }),
  },

  // Section
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 14,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
  progressPill: {
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  progressPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.success,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },

  // iOS Action Cards
  iosActionsRow: {
    flexDirection: 'row',
  },
  iosActionsRowSecond: {
    flexDirection: 'row',
    marginTop: 12,
  },
  iosActionCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  iosActionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  iosActionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    fontFamily: 'System',
    marginBottom: 2,
  },
  iosActionSub: {
    fontSize: 13,
    color: '#64748B',
    fontFamily: 'System',
  },
  iosActionSpacer: {
    width: 12,
  },

  // Android Action Cards
  actionsRow: {
    flexDirection: 'row',
  },
  actionCardFlex: {
    flex: 1,
    borderRadius: 16,
  },
  actionSpacer: {
    width: 12,
  },
  actionCardShadow: {
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 10,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  actionGradient: {
    borderRadius: 16,
    padding: 16,
    minHeight: 120,
  },
  actionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'sans-serif-medium',
    color: '#FFF',
  },
  actionSub: {
    fontSize: 13,
    marginTop: 4,
    fontFamily: 'sans-serif',
    color: 'rgba(255,255,255,0.85)',
  },

  // Goal Cards
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
  },
  goalCardShadow: {
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  goalCardDone: {
    opacity: 0.7,
  },
  goalIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalContent: {
    flex: 1,
    marginLeft: 12,
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
  goalDesc: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif' },
    }),
  },
  goalReward: {
    alignItems: 'flex-end',
  },
  rewardText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
  doneBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.success,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Loading
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  loadingBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  loadingText: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    ...Platform.select({
      ios: { fontFamily: 'System' },
      android: { fontFamily: 'sans-serif-medium' },
    }),
  },
});

export default MainDashboardScreen;
