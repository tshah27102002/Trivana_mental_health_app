/**
 * QuestsScreen
 * Display and manage daily and weekly quests
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useRewards } from '../contexts/RewardsContext';
import { Quest } from '../services/rewardsService';
import { ToastManager } from '../components/RewardToast';
import { ScreenErrorBoundary } from '../components/common';

type QuestTab = 'daily' | 'weekly';

const QuestsScreen: React.FC = () => {
  const { activeQuests, claimQuest, refreshRewards } = useRewards();
  const [selectedTab, setSelectedTab] = useState<QuestTab>('daily');
  const [refreshing, setRefreshing] = useState(false);
  const [claimingQuestId, setClaimingQuestId] = useState<string | null>(null);

  useEffect(() => {
    refreshRewards();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshRewards();
    setRefreshing(false);
  };

  const handleClaimQuest = async (quest: Quest) => {
    if (!quest.canClaim) return;

    setClaimingQuestId(quest._id);
    try {
      await claimQuest(quest._id);

      // Show success toast
      ToastManager.showQuestComplete(quest.name, quest.gemsReward, quest.xpReward);

      // Refresh quests
      await refreshRewards();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to claim quest');
    } finally {
      setClaimingQuestId(null);
    }
  };

  const getTimeRemaining = (endDate: Date | undefined | null): string => {
    if (!endDate) return 'N/A';

    const now = new Date();
    const end = new Date(endDate);

    // Check if date is valid
    if (isNaN(end.getTime())) return 'Invalid';

    const diff = end.getTime() - now.getTime();

    if (diff <= 0) return 'Expired';

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h`;
    }

    return `${hours}h ${minutes}m`;
  };

  const renderQuestCard = (quest: Quest) => {
    // Safety check - skip rendering if quest data is invalid
    if (!quest || !quest._id) {
      return null;
    }

    const isCompleted = quest.completed;
    const canClaim = quest.canClaim;
    const isClaiming = claimingQuestId === quest._id;

    return (
      <View key={quest._id} style={styles.questCard}>
        <View style={styles.questHeader}>
          {/* Icon */}
          <View style={[styles.questIconBadge, isCompleted && styles.questIconBadgeCompleted]}>
            <Text style={styles.questIcon}>{quest.icon}</Text>
          </View>

          {/* Quest Info */}
          <View style={styles.questInfo}>
            <Text style={styles.questTitle}>{quest.name}</Text>
            <Text style={styles.questDescription} numberOfLines={2}>
              {quest.description}
            </Text>

            {/* Rewards */}
            <View style={styles.rewardsRow}>
              <View style={styles.rewardBadge}>
                <Text style={styles.rewardText}>💎 {quest.gemsReward}</Text>
              </View>
              <View style={styles.rewardBadge}>
                <Text style={styles.rewardText}>⭐ {quest.xpReward} XP</Text>
              </View>
            </View>
          </View>

          {/* Time Remaining */}
          <View style={styles.timeContainer}>
            <Icon name="time-outline" size={14} color="#6B7280" />
            <Text style={styles.timeText}>{getTimeRemaining(quest.endDate)}</Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Progress</Text>
            <Text style={styles.progressValue}>
              {quest.currentProgress} / {quest.target}
            </Text>
          </View>
          <View style={styles.progressBar}>
            <LinearGradient
              colors={
                isCompleted
                  ? ['#10B981', '#059669']
                  : ['#6366F1', '#4F46E5']
              }
              style={[styles.progressFill, { width: `${quest.progressPercentage || 0}%` }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
          </View>
          <Text style={styles.progressPercentage}>{quest.progressPercentage || 0}% Complete</Text>
        </View>

        {/* Claim Button */}
        {canClaim && (
          <TouchableOpacity
            style={styles.claimButton}
            onPress={() => handleClaimQuest(quest)}
            disabled={isClaiming}
          >
            <LinearGradient
              colors={['#10B981', '#059669']}
              style={styles.claimButtonGradient}
            >
              {isClaiming ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Icon name="gift" size={20} color="#FFFFFF" />
                  <Text style={styles.claimButtonText}>Claim Reward</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        )}

        {isCompleted && !canClaim && quest.claimed && (
          <View style={styles.claimedBadge}>
            <Icon name="checkmark-circle" size={20} color="#10B981" />
            <Text style={styles.claimedText}>Claimed!</Text>
          </View>
        )}
      </View>
    );
  };

  const dailyQuests = (activeQuests || []).filter((q) => q && q.type === 'daily');
  const weeklyQuests = (activeQuests || []).filter((q) => q && q.type === 'weekly');

  const quests = selectedTab === 'daily' ? dailyQuests : weeklyQuests;
  const completedCount = quests.filter((q) => q.completed).length;
  const claimableCount = quests.filter((q) => q.canClaim).length;

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.header}>
        <Text style={styles.headerTitle}>Quests</Text>
        <Text style={styles.headerSubtitle}>Complete challenges for rewards!</Text>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{quests.length}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{completedCount}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, claimableCount > 0 && styles.statValueHighlight]}>
              {claimableCount}
            </Text>
            <Text style={styles.statLabel}>Claimable</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[styles.tab, selectedTab === 'daily' && styles.tabActive]}
          onPress={() => setSelectedTab('daily')}
        >
          <Icon
            name="sunny"
            size={20}
            color={selectedTab === 'daily' ? '#3B82F6' : '#6B7280'}
          />
          <Text style={[styles.tabText, selectedTab === 'daily' && styles.tabTextActive]}>
            Daily Quests
          </Text>
          {dailyQuests.filter((q) => q.canClaim).length > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>
                {dailyQuests.filter((q) => q.canClaim).length}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, selectedTab === 'weekly' && styles.tabActive]}
          onPress={() => setSelectedTab('weekly')}
        >
          <Icon
            name="calendar"
            size={20}
            color={selectedTab === 'weekly' ? '#3B82F6' : '#6B7280'}
          />
          <Text style={[styles.tabText, selectedTab === 'weekly' && styles.tabTextActive]}>
            Weekly Quests
          </Text>
          {weeklyQuests.filter((q) => q.canClaim).length > 0 && (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText}>
                {weeklyQuests.filter((q) => q.canClaim).length}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {quests.length > 0 ? (
          <View style={styles.questsList}>
            {quests.map(renderQuestCard).filter(Boolean)}
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <Icon name="list-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyText}>No {selectedTab} quests available</Text>
            <Text style={styles.emptySubtext}>
              Check back {selectedTab === 'daily' ? 'tomorrow' : 'next week'} for new quests!
            </Text>
          </View>
        )}

        {/* Info Card */}
        <View style={styles.infoCard}>
          <Icon name="information-circle" size={24} color="#3B82F6" />
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>How Quests Work</Text>
            <Text style={styles.infoText}>
              • Daily quests reset every day at midnight{'\n'}
              • Weekly quests reset every Monday{'\n'}
              • Complete the quest requirement, then claim your reward{'\n'}
              • Streak multipliers apply to quest rewards!
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-around',
  },
  statCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    minWidth: 90,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  statValueHighlight: {
    color: '#FCD34D',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  tabActive: {
    backgroundColor: '#EFF6FF',
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6B7280',
    marginLeft: 8,
  },
  tabTextActive: {
    color: '#3B82F6',
  },
  tabBadge: {
    backgroundColor: '#EF4444',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  questsList: {
    padding: 16,
  },
  questCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  questHeader: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  questIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  questIconBadgeCompleted: {
    backgroundColor: '#D1FAE5',
  },
  questIcon: {
    fontSize: 32,
  },
  questInfo: {
    flex: 1,
  },
  questTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  questDescription: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 8,
    lineHeight: 18,
  },
  rewardsRow: {
    flexDirection: 'row',
  },
  rewardBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  rewardText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D97706',
    marginLeft: 4,
  },
  progressContainer: {
    marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  progressValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F2937',
  },
  progressBar: {
    height: 10,
    backgroundColor: '#E5E7EB',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
  },
  progressPercentage: {
    fontSize: 11,
    color: '#9CA3AF',
    textAlign: 'right',
  },
  claimButton: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  claimButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  claimButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  claimedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    backgroundColor: '#D1FAE5',
    borderRadius: 10,
  },
  claimedText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#10B981',
    marginLeft: 6,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#9CA3AF',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#D1D5DB',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 16,
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 6,
  },
  infoText: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 18,
  },
});

// Wrap with error boundary to prevent app crashes
const QuestsScreenWithErrorBoundary: React.FC = () => (
  <ScreenErrorBoundary screenName="Quests">
    <QuestsScreen />
  </ScreenErrorBoundary>
);

export default QuestsScreenWithErrorBoundary;
