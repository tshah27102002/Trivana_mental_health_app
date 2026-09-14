/**
 * RewardsHomeScreen - Redesigned
 * Beautiful reward overview with modern UI/UX
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Platform,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useRewards } from '../contexts/RewardsContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

// iOS Components
import {
  IOSRewardsHeader,
  IOSLevelCard,
  IOSCurrencyCard,
  IOSStatCard,
  IOSQuestCard,
} from '../components/rewards/ios';

const { width } = Dimensions.get('window');
const CARD_MARGIN = 16;
const CARD_WIDTH = (width - CARD_MARGIN * 3) / 2;
const isIOS = Platform.OS === 'ios';

// iOS Colors
const IOS_COLORS = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  primary: '#6366F1',
  border: '#E2E8F0',
};

const RewardsHomeScreen: React.FC = () => {
  const navigation = useNavigation();
  const {
    rewards,
    loading,
    refreshRewards,
    unviewedAchievements,
    activeQuests,
    getTierColor,
    getTierIcon,
    formatNumber,
  } = useRewards();

  const [refreshing, setRefreshing] = useState(false);

  // Refresh rewards when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      refreshRewards();
    }, [refreshRewards])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshRewards();
    setRefreshing(false);
  };

  if (!rewards) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Loading rewards...</Text>
      </View>
    );
  }

  const tierColor = getTierColor(rewards.tier);
  const tierIcon = getTierIcon(rewards.tier);
  // Compute XP progress client-side since backend xpProgress can be unreliable
  const xpProgress = rewards.xpForNextLevel > 0
    ? Math.min((rewards.xp / rewards.xpForNextLevel) * 100, 100)
    : 0;

  // Quick stats
  const totalActivities =
    (rewards.journalEntries || 0) +
    (rewards.breathingExercises || 0) +
    (rewards.assessmentsCompleted || 0) +
    (rewards.chatSessions || 0) +
    (rewards.moodLogs || 0);

  // CRITICAL: Add null safety for activeQuests
  const safeActiveQuests = Array.isArray(activeQuests) ? activeQuests : [];
  const unclaimedQuests = safeActiveQuests.filter((q) => q && q.canClaim).length;

  // ========================================================================
  // iOS RENDER FUNCTIONS
  // ========================================================================

  const renderIOSContent = () => (
    <View style={iosStyles.container}>
      {/* iOS Header */}
      <IOSRewardsHeader
        title="Rewards"
        subtitle={`${tierIcon} ${rewards.tier} Tier`}
        showBack={false}
        showSettings={true}
        onSettingsPress={() => { }}
      />

      <ScrollView
        style={iosStyles.scrollView}
        contentContainerStyle={iosStyles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366F1" />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Level Card */}
        <IOSLevelCard
          level={rewards.level}
          tier={rewards.tier}
          tierIcon={tierIcon}
          xp={rewards.xp}
          xpForNextLevel={rewards.xpForNextLevel}
          xpProgress={xpProgress}
          accentColor="#6366F1"
        />

        {/* Currency Cards */}
        <View style={iosStyles.currencyRow}>
          <IOSCurrencyCard
            value={formatNumber(rewards.gems)}
            label="Gems"
            emoji="💎"
            color="#10B981"
          />
          <IOSCurrencyCard
            value={rewards.currentStreak}
            label="Day Streak"
            emoji="🔥"
            color="#EF4444"
            badgeText={rewards.streakMultiplier > 1 ? `${rewards.streakMultiplier}x Bonus` : undefined}
          />
        </View>

        {/* Activity Stats */}
        <IOSStatCard
          title="Activity Summary"
          stats={[
            { icon: 'document-text', value: rewards.journalEntries, label: 'Journals', color: '#6366F1' },
            { icon: 'leaf', value: rewards.breathingExercises, label: 'Breathing', color: '#10B981' },
            { icon: 'chatbubbles', value: rewards.chatSessions, label: 'Chat', color: '#8B5CF6' },
            { icon: 'happy', value: rewards.moodLogs, label: 'Mood', color: '#F59E0B' },
          ]}
          totalLabel="Total Activities"
          totalValue={totalActivities}
        />

        {/* Achievements Card */}
        <TouchableOpacity style={iosStyles.achievementCard} activeOpacity={0.7}>
          <View style={iosStyles.achievementContent}>
            <View style={iosStyles.achievementIconCircle}>
              <Icon name="trophy" size={28} color="#F59E0B" />
            </View>
            <View style={iosStyles.achievementInfo}>
              <Text style={iosStyles.achievementCount}>{(rewards.achievements || []).length}</Text>
              <Text style={iosStyles.achievementLabel}>Achievements Unlocked</Text>
            </View>
            {Array.isArray(unviewedAchievements) && unviewedAchievements.length > 0 && (
              <View style={iosStyles.newBadge}>
                <Text style={iosStyles.newBadgeText}>{unviewedAchievements.length} New</Text>
              </View>
            )}
            <Icon name="chevron-forward" size={20} color="#94A3B8" />
          </View>
        </TouchableOpacity>

        {/* Active Quests */}
        <View style={iosStyles.section}>
          <Text style={iosStyles.sectionTitle}>Active Quests</Text>
          {safeActiveQuests.length > 0 ? (
            safeActiveQuests.slice(0, 3).map((quest) => (
              <IOSQuestCard
                key={quest._id}
                id={quest._id}
                name={quest.name}
                icon={quest.icon}
                currentProgress={quest.currentProgress}
                target={quest.target}
                progressPercentage={quest.progressPercentage}
                gemsReward={quest.gemsReward}
                xpReward={quest.xpReward}
                canClaim={quest.canClaim}
              />
            ))
          ) : (
            <View style={iosStyles.emptyCard}>
              <Icon name="checkmark-done-circle-outline" size={40} color="#94A3B8" />
              <Text style={iosStyles.emptyText}>No active quests</Text>
              <Text style={iosStyles.emptySubtext}>New quests coming soon!</Text>
            </View>
          )}
        </View>

        {/* Activity History Link */}
        <TouchableOpacity
          style={iosStyles.historyCard}
          activeOpacity={0.7}
          onPress={() => {
            // @ts-ignore
            navigation.navigate('ActivityHistory');
          }}
        >
          <View style={iosStyles.historyContent}>
            <View style={iosStyles.historyIconCircle}>
              <Icon name="time-outline" size={24} color="#8B5CF6" />
            </View>
            <View style={iosStyles.historyInfo}>
              <Text style={iosStyles.historyTitle}>Activity History</Text>
              <Text style={iosStyles.historySubtitle}>View all activities and rewards</Text>
            </View>
            <Icon name="chevron-forward" size={20} color="#94A3B8" />
          </View>
        </TouchableOpacity>

        {/* Longest Streak */}
        {rewards.longestStreak > 0 && (
          <View style={iosStyles.streakCard}>
            <Icon name="flame" size={28} color="#EF4444" />
            <View style={iosStyles.streakInfo}>
              <Text style={iosStyles.streakLabel}>Longest Streak</Text>
              <Text style={iosStyles.streakValue}>{rewards.longestStreak} Days</Text>
            </View>
          </View>
        )}

        <View style={iosStyles.bottomPadding} />
      </ScrollView>
    </View>
  );

  // ========================================================================
  // PLATFORM-BASED RETURN
  // ========================================================================

  if (isIOS) {
    return renderIOSContent();
  }

  // Android/Default Return
  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#6366F1']} />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Beautiful Header with Gradient */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6']}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.greeting}>Your Rewards</Text>
            <View style={styles.tierRow}>
              <Text style={styles.tierIcon}>{tierIcon}</Text>
              <Text style={styles.tier}>{rewards.tier} Tier</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.settingsButton}>
            <Icon name="settings-outline" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Level Card with Glassmorphism */}
        <View style={styles.levelCard}>
          <View style={styles.levelBadge}>
            <Text style={styles.levelLabel}>LEVEL</Text>
            <Text style={styles.levelValue}>{rewards.level}</Text>
          </View>

          <View style={styles.xpSection}>
            <View style={styles.xpHeader}>
              <Text style={styles.xpLabel}>Experience Points</Text>
              <Text style={styles.xpValue}>
                {formatNumber(rewards.xp)} / {formatNumber(rewards.xpForNextLevel)}
              </Text>
            </View>

            <View style={styles.progressBarContainer}>
              <View style={styles.progressBarBackground}>
                <LinearGradient
                  colors={['#F59E0B', '#FBBF24']}
                  style={[styles.progressBarFill, { width: `${Math.max(Math.min(xpProgress, 100), 2)}%` }]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                />
              </View>
              <Text style={styles.progressPercentage}>{Math.round(xpProgress)}%</Text>
            </View>

            <Text style={styles.xpRemaining}>
              {formatNumber(rewards.xpForNextLevel - rewards.xp)} XP to Level {rewards.level + 1}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {/* Currency Cards */}
      <View style={styles.currencySection}>
        {/* Gems Card */}
        <View style={styles.currencyCard}>
          <LinearGradient
            colors={['#10B981', '#059669']}
            style={styles.currencyGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.currencyIconCircle}>
              <Text style={styles.currencyIconText}>💎</Text>
            </View>
            <Text style={styles.currencyValue}>{formatNumber(rewards.gems)}</Text>
            <Text style={styles.currencyLabel}>Gems</Text>
          </LinearGradient>
        </View>

        {/* Streak Card */}
        <View style={styles.currencyCard}>
          <LinearGradient
            colors={['#EF4444', '#DC2626']}
            style={styles.currencyGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.currencyIconCircle}>
              <Text style={styles.currencyIconText}>🔥</Text>
            </View>
            <Text style={styles.currencyValue}>{rewards.currentStreak}</Text>
            <Text style={styles.currencyLabel}>Day Streak</Text>
            {rewards.streakMultiplier > 1 && (
              <View style={styles.multiplierBadge}>
                <Text style={styles.multiplierText}>{rewards.streakMultiplier}x Bonus</Text>
              </View>
            )}
          </LinearGradient>
        </View>
      </View>

      {/* Quick Stats Grid */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Activity Summary</Text>
        <View style={styles.statsCard}>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <View style={[styles.statIconCircle, { backgroundColor: '#EEF2FF' }]}>
                <Icon name="document-text" size={20} color="#6366F1" />
              </View>
              <Text style={styles.statValue}>{rewards.journalEntries}</Text>
              <Text style={styles.statLabel}>Journals</Text>
            </View>

            <View style={styles.statItem}>
              <View style={[styles.statIconCircle, { backgroundColor: '#ECFDF5' }]}>
                <Icon name="leaf" size={20} color="#10B981" />
              </View>
              <Text style={styles.statValue}>{rewards.breathingExercises}</Text>
              <Text style={styles.statLabel}>Breathing</Text>
            </View>

            <View style={styles.statItem}>
              <View style={[styles.statIconCircle, { backgroundColor: '#F5F3FF' }]}>
                <Icon name="chatbubbles" size={20} color="#8B5CF6" />
              </View>
              <Text style={styles.statValue}>{rewards.chatSessions}</Text>
              <Text style={styles.statLabel}>Chat</Text>
            </View>

            <View style={styles.statItem}>
              <View style={[styles.statIconCircle, { backgroundColor: '#FFFBEB' }]}>
                <Icon name="happy" size={20} color="#F59E0B" />
              </View>
              <Text style={styles.statValue}>{rewards.moodLogs}</Text>
              <Text style={styles.statLabel}>Mood</Text>
            </View>
          </View>

          {/* Total Activities */}
          <View style={styles.totalActivitiesBar}>
            <Text style={styles.totalLabel}>Total Activities Completed</Text>
            <Text style={styles.totalValue}>{totalActivities}</Text>
          </View>
        </View>
      </View>

      {/* Achievements Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          {/* View All button removed to prevent crash */}
        </View>

        <TouchableOpacity
          style={styles.achievementsCard}
          activeOpacity={1} // Disable feedback
        // Navigation disabled to prevent crash
        >
          <LinearGradient
            colors={['#FBBF24', '#F59E0B']}
            style={styles.achievementsGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.achievementsContent}>
              <View style={styles.achievementsTrophy}>
                <Icon name="trophy" size={48} color="#FFFFFF" />
              </View>
              <View style={styles.achievementsStats}>
                <Text style={styles.achievementsCount}>{(rewards.achievements || []).length}</Text>
                <Text style={styles.achievementsLabel}>Unlocked</Text>
                {Array.isArray(unviewedAchievements) && unviewedAchievements.length > 0 && (
                  <View style={styles.newBadge}>
                    <Text style={styles.newBadgeText}>{unviewedAchievements.length} New!</Text>
                  </View>
                )}
              </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Active Quests Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Active Quests</Text>
          {/* View All button removed to prevent crash */}
        </View>

        {safeActiveQuests.length > 0 ? (
          <View style={styles.questsContainer}>
            {safeActiveQuests.slice(0, 3).map((quest, index) => (
              <View key={quest._id} style={styles.questCard}>
                <View style={styles.questHeader}>
                  <View style={styles.questIconCircle}>
                    <Text style={styles.questEmoji}>{quest.icon}</Text>
                  </View>
                  <View style={styles.questInfo}>
                    <Text style={styles.questTitle} numberOfLines={1}>
                      {quest.name}
                    </Text>
                    <View style={styles.questRewards}>
                      <View style={styles.rewardBadge}>
                        <Text style={styles.rewardBadgeText}>💎 {quest.gemsReward}</Text>
                      </View>
                      <View style={styles.rewardBadge}>
                        <Text style={styles.rewardBadgeText}>⭐ {quest.xpReward}</Text>
                      </View>
                    </View>
                  </View>
                  {quest.canClaim && (
                    <View style={styles.claimBadge}>
                      <Text style={styles.claimBadgeText}>Claim!</Text>
                    </View>
                  )}
                </View>

                <View style={styles.questProgressSection}>
                  <View style={styles.questProgressBar}>
                    <LinearGradient
                      colors={['#6366F1', '#8B5CF6']}
                      style={[styles.questProgressFill, { width: `${quest.progressPercentage}%` }]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    />
                  </View>
                  <Text style={styles.questProgressText}>
                    {quest.currentProgress} / {quest.target}
                  </Text>
                </View>
              </View>
            ))}

            {unclaimedQuests > 0 && (
              <TouchableOpacity
                style={styles.claimAllButton}
                activeOpacity={1} // Disable feedback
              // Navigation disabled to prevent crash
              >
                <LinearGradient
                  colors={['#10B981', '#059669']}
                  style={styles.claimAllGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Icon name="gift" size={20} color="#FFFFFF" />
                  <Text style={styles.claimAllText}>
                    {unclaimedQuests} Quest{unclaimedQuests > 1 ? 's' : ''} Ready to Claim
                  </Text>
                  <Icon name="arrow-forward" size={18} color="#FFFFFF" />
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Icon name="checkmark-done-circle-outline" size={48} color="#9CA3AF" />
            <Text style={styles.emptyText}>No active quests</Text>
            <Text style={styles.emptySubtext}>New quests coming soon!</Text>
          </View>
        )}
      </View>

      {/* Activity History Card */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <TouchableOpacity
            onPress={() => {
              // @ts-ignore
              navigation.navigate('ActivityHistory');
            }}
          >
            <Text style={styles.viewAllButton}>View All →</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.activityHistoryCard}
          onPress={() => {
            // @ts-ignore
            navigation.navigate('ActivityHistory');
          }}
          activeOpacity={0.7}
        >
          <LinearGradient
            colors={['#8B5CF6', '#7C3AED']}
            style={styles.activityHistoryGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.activityHistoryHeader}>
              <Icon name="time-outline" size={28} color="#FFFFFF" />
              <Text style={styles.activityHistoryTitle}>Track Your Journey</Text>
            </View>
            <Text style={styles.activityHistorySubtitle}>
              View detailed history of all activities and rewards
            </Text>
            <View style={styles.activityHistoryStats}>
              <View style={styles.activityHistoryStat}>
                <Text style={styles.activityHistoryStatValue}>{totalActivities}</Text>
                <Text style={styles.activityHistoryStatLabel}>Activities</Text>
              </View>
              <View style={styles.activityHistoryDivider} />
              <View style={styles.activityHistoryStat}>
                <Text style={styles.activityHistoryStatValue}>{rewards.achievements.length}</Text>
                <Text style={styles.activityHistoryStatLabel}>Achievements</Text>
              </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Navigation Grid - Temporarily disabled per tester feedback */}
      {/* <View style={styles.section}>
        <Text style={styles.sectionTitle}>Explore More</Text>
        <View style={styles.navGrid}>
          <TouchableOpacity
            style={styles.navCard}
            onPress={() => {
              // @ts-ignore
              navigation.navigate('Leaderboard');
            }}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#6366F1', '#4F46E5']}
              style={styles.navGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.navIconCircle}>
                <Icon name="trophy" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.navTitle}>Leaderboard</Text>
              <Text style={styles.navSubtitle}>See your rank</Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* Friends feature disabled per professor requirement */}
      {/* <TouchableOpacity
            style={styles.navCard}
            onPress={() => {
              // @ts-ignore
              navigation.navigate('Friends');
            }}
            activeOpacity={0.7}
          >
            <LinearGradient
              colors={['#EC4899', '#DB2777']}
              style={styles.navGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.navIconCircle}>
                <Icon name="people" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.navTitle}>Friends</Text>
              <Text style={styles.navSubtitle}>Coming Soon</Text>
            </LinearGradient>
          </TouchableOpacity> */}
      {/* </View>
      </View> */}

      {/* Streak Info */}
      {rewards.longestStreak > 0 && (
        <View style={styles.section}>
          <View style={styles.streakInfoCard}>
            <View style={styles.streakInfoLeft}>
              <Icon name="flame" size={32} color="#EF4444" />
              <View style={styles.streakInfoText}>
                <Text style={styles.streakInfoLabel}>Longest Streak</Text>
                <Text style={styles.streakInfoValue}>{rewards.longestStreak} Days</Text>
              </View>
            </View>
            <Icon name="chevron-forward" size={24} color="#9CA3AF" />
          </View>
        </View>
      )}

      {/* Bottom Padding */}
      <View style={styles.bottomPadding} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 12,
    fontWeight: '500',
  },

  // Header
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  greeting: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 6,
    fontWeight: '500',
  },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tierIcon: {
    fontSize: 28,
    marginRight: 8,
  },
  tier: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Level Card
  levelCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 100,
  },
  levelBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    paddingRight: 16,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.3)',
  },
  levelLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
    fontWeight: '600',
    letterSpacing: 1,
  },
  levelValue: {
    fontSize: 36,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  xpSection: {
    flex: 1,
  },
  xpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  xpLabel: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  xpValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressBarBackground: {
    flex: 1,
    height: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 5,
    overflow: 'hidden',
    marginRight: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  progressPercentage: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    width: 40,
    textAlign: 'right',
  },
  xpRemaining: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },

  // Currency Section
  currencySection: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 20,
  },
  currencyCard: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  currencyGradient: {
    padding: 20,
    alignItems: 'center',
  },
  currencyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  currencyIconText: {
    fontSize: 28,
  },
  currencyValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  currencyLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.95)',
    fontWeight: '600',
  },
  multiplierBadge: {
    marginTop: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  multiplierText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },

  // Sections
  section: {
    marginHorizontal: 16,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  viewAllButton: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6366F1',
  },

  // Stats Card
  statsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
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
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    justifyContent: 'space-between',
  },
  statItem: {
    width: '48%',
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 8,
  },
  statIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  totalActivitiesBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  totalLabel: {
    fontSize: 15,
    color: '#6B7280',
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#6366F1',
  },

  // Achievements Card
  achievementsCard: {
    borderRadius: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  achievementsGradient: {
    padding: 20,
  },
  achievementsContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  achievementsTrophy: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 20,
  },
  achievementsStats: {
    flex: 1,
  },
  achievementsCount: {
    fontSize: 36,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  achievementsLabel: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.95)',
    fontWeight: '600',
    marginBottom: 8,
  },
  newBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  newBadgeText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },

  // Quests
  questsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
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
  questCard: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  questHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  questIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  questEmoji: {
    fontSize: 24,
  },
  questInfo: {
    flex: 1,
    marginRight: 8,
  },
  questTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 6,
  },
  questRewards: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  rewardBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  rewardBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  claimBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  claimBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  questProgressSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  questProgressBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
    marginRight: 12,
  },
  questProgressFill: {
    height: '100%',
    borderRadius: 4,
  },
  questProgressText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '600',
    minWidth: 60,
    textAlign: 'right',
  },
  claimAllButton: {
    marginTop: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },
  claimAllGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 8,
  },
  claimAllText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    flex: 1,
    textAlign: 'center',
  },

  // Activity History Card
  activityHistoryCard: {
    borderRadius: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  activityHistoryGradient: {
    padding: 20,
  },
  activityHistoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  activityHistoryTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 12,
  },
  activityHistorySubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 16,
    lineHeight: 20,
  },
  activityHistoryStats: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 12,
    padding: 16,
  },
  activityHistoryStat: {
    flex: 1,
    alignItems: 'center',
  },
  activityHistoryStatValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  activityHistoryStatLabel: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  activityHistoryDivider: {
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: 16,
  },

  // Navigation Grid
  navGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  navCard: {
    flex: 1,
    marginHorizontal: 6,
    borderRadius: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  navGradient: {
    padding: 20,
    alignItems: 'center',
  },
  navIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  navSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },

  // Streak Info
  streakInfoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  streakInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  streakInfoText: {
    marginLeft: 12,
  },
  streakInfoLabel: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 4,
    fontWeight: '500',
  },
  streakInfoValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#EF4444',
  },

  // Empty State
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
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
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '600',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
  },

  bottomPadding: {
    height: 32,
  },
});

// iOS Specific Styles
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  currencyRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 16,
    gap: 8,
  },
  section: {
    marginHorizontal: 16,
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 12,
    fontFamily: 'System',
  },
  achievementCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  achievementContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  achievementIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  achievementInfo: {
    flex: 1,
  },
  achievementCount: {
    fontSize: 24,
    fontWeight: '700',
    color: IOS_COLORS.text,
    fontFamily: 'System',
  },
  achievementLabel: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  newBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  newBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EF4444',
    fontFamily: 'System',
  },
  emptyCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: IOS_COLORS.textSecondary,
    marginTop: 12,
    fontFamily: 'System',
  },
  emptySubtext: {
    fontSize: 14,
    color: IOS_COLORS.textMuted,
    marginTop: 4,
    fontFamily: 'System',
  },
  historyCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  historyContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3E8FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  historyInfo: {
    flex: 1,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: IOS_COLORS.text,
    fontFamily: 'System',
  },
  historySubtitle: {
    fontSize: 13,
    color: IOS_COLORS.textSecondary,
    marginTop: 2,
    fontFamily: 'System',
  },
  streakCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  streakInfo: {
    marginLeft: 14,
  },
  streakLabel: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  streakValue: {
    fontSize: 18,
    fontWeight: '600',
    color: IOS_COLORS.text,
    fontFamily: 'System',
  },
  bottomPadding: {
    height: 32,
  },
});

export default RewardsHomeScreen;
