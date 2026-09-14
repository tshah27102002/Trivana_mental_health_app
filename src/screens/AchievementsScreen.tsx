/**
 * AchievementsScreen - Redesigned
 * Beautiful achievements browser with modern UI/UX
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
  Dimensions,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import rewardsService, {
  AchievementProgress,
  RecommendedAchievement,
} from '../services/rewardsService';
import { useRewards } from '../contexts/RewardsContext';
import { ScreenErrorBoundary } from '../components/common';

const { width } = Dimensions.get('window');

type CategoryType =
  | 'all'
  | 'wellness'
  | 'journaling'
  | 'mindfulness'
  | 'assessment'
  | 'social'
  | 'streak'
  | 'special';

const AchievementsScreen: React.FC = () => {
  const { rewards, unviewedAchievements, markAchievementsViewed, getCategoryIcon, getTierColor } = useRewards();
  const [selectedCategory, setSelectedCategory] = useState<CategoryType>('all');
  const [progress, setProgress] = useState<AchievementProgress | null>(null);
  const [recommended, setRecommended] = useState<RecommendedAchievement[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // CRITICAL: Ensure arrays are always valid
  const safeUnviewedAchievements = Array.isArray(unviewedAchievements) ? unviewedAchievements : [];
  const safeRewards = rewards || { achievements: [] };

  useEffect(() => {
    loadAchievements();
  }, []);

  useEffect(() => {
    // Mark new achievements as viewed after 2 seconds
    if (unviewedAchievements.length > 0) {
      const timer = setTimeout(() => {
        const ids = unviewedAchievements
          .filter((a) => a.achievementId && a.achievementId._id)
          .map((a) => a.achievementId._id);
        if (ids.length > 0) {
          markAchievementsViewed(ids);
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [unviewedAchievements]);

  const loadAchievements = async () => {
    setLoading(true);
    try {
      const data = await rewardsService.getAchievements();

      // Ensure we have valid data before setting state
      if (data) {
        setProgress(data.progress || null);
        setRecommended(Array.isArray(data.recommended) ? data.recommended : []);
      } else {
        // Set safe defaults if no data
        setProgress(null);
        setRecommended([]);
      }
    } catch (error) {
      console.error('Error loading achievements:', error);
      // Set safe defaults on error
      setProgress(null);
      setRecommended([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAchievements();
    setRefreshing(false);
  };



  const getRarityColor = (rarity: string): string => {
    return rewardsService.getRarityColor(rarity);
  };

  const categories: { key: CategoryType; label: string; icon: string }[] = [
    { key: 'all', label: 'All', icon: 'apps' },
    { key: 'wellness', label: 'Wellness', icon: 'star' },
    { key: 'journaling', label: 'Journal', icon: 'book' },
    { key: 'mindfulness', label: 'Mindful', icon: 'flower' },
    { key: 'assessment', label: 'Assessment', icon: 'clipboard' },
    { key: 'social', label: 'Social', icon: 'people' },
    { key: 'streak', label: 'Streak', icon: 'flame' },
    { key: 'special', label: 'Special', icon: 'sparkles' },
  ];

  const renderProgressCard = (category: string, data: { total: number; unlocked: number; percentage: number }) => {
    return (
      <View key={category} style={styles.progressCard}>
        <View style={styles.progressCardHeader}>
          <View style={styles.progressIconCircle}>
            <Text style={styles.progressIcon}>{getCategoryIcon(category)}</Text>
          </View>
          <View style={styles.progressInfo}>
            <Text style={styles.progressLabel}>
              {category.charAt(0).toUpperCase() + category.slice(1)}
            </Text>
            <Text style={styles.progressText}>
              {data.unlocked} / {data.total} unlocked
            </Text>
          </View>
          <Text style={styles.progressPercentageLarge}>{data.percentage}%</Text>
        </View>
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarBackground}>
            <LinearGradient
              colors={['#6366F1', '#8B5CF6']}
              style={[styles.progressBarFill, { width: `${data.percentage}%` }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
          </View>
        </View>
      </View>
    );
  };

  const renderRecommendedAchievement = (achievement: RecommendedAchievement) => {
    // Safety check - skip rendering if achievement data is invalid
    if (!achievement || !achievement._id || !achievement.tier) {
      return null;
    }

    const tierColor = getTierColor(achievement.tier || 'Seedling');

    return (
      <View key={achievement._id} style={styles.achievementCard}>
        <View style={styles.achievementContent}>
          <View style={[styles.achievementIconBadge, { backgroundColor: tierColor + '20' }]}>
            <Text style={styles.achievementIcon}>{achievement.icon || '🏆'}</Text>
            <View style={[styles.tierBadge, { backgroundColor: tierColor }]}>
              <Text style={styles.tierBadgeText}>{achievement.tier ? achievement.tier[0].toUpperCase() : 'B'}</Text>
            </View>
          </View>

          <View style={styles.achievementInfo}>
            <Text style={styles.achievementName} numberOfLines={1}>
              {achievement.name || 'Achievement'}
            </Text>
            <Text style={styles.achievementDescription} numberOfLines={2}>
              {achievement.description || 'Complete this challenge'}
            </Text>

            <View style={styles.achievementRewardsRow}>
              <View style={styles.rewardBadge}>
                <Text style={styles.rewardBadgeText}>💎 {achievement.gemsReward || 0}</Text>
              </View>
              <View style={styles.rewardBadge}>
                <Text style={styles.rewardBadgeText}>⭐ {achievement.xpReward || 0}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.achievementProgressSection}>
          <View style={styles.achievementProgressBar}>
            <LinearGradient
              colors={[tierColor, tierColor + 'CC']}
              style={[styles.achievementProgressFill, { width: `${achievement.progressPercentage || 0}%` }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            />
          </View>
          <Text style={styles.achievementProgressText}>
            {achievement.currentProgress || 0} / {achievement.target || 0} ({achievement.progressPercentage || 0}%)
          </Text>
        </View>
      </View>
    );
  };

  const renderUnlockedAchievement = (achievement: any) => {
    if (!achievement.achievementId || !achievement.achievementId._id) {
      return null;
    }

    const tierColor = getTierColor(achievement.achievementId.tier || 'Seedling');
    const isNew = unviewedAchievements.some(
      (a) => a.achievementId && a.achievementId._id && a.achievementId._id === achievement.achievementId._id
    );

    return (
      <View key={achievement.achievementId._id} style={styles.unlockedCard}>
        {isNew && (
          <View style={styles.newBadge}>
            <Icon name="sparkles" size={12} color="#FFFFFF" />
            <Text style={styles.newBadgeText}>NEW</Text>
          </View>
        )}

        <View style={[styles.unlockedIconBadge, { backgroundColor: tierColor }]}>
          <Text style={styles.unlockedIcon}>{achievement.achievementId.icon}</Text>
        </View>

        <View style={styles.unlockedInfo}>
          <Text style={styles.unlockedName} numberOfLines={1}>
            {achievement.achievementId.name}
          </Text>
          <Text style={styles.unlockedDescription} numberOfLines={2}>
            {achievement.achievementId.description}
          </Text>
          <View style={styles.unlockedFooter}>
            <View style={styles.unlockedRewards}>
              <Text style={styles.unlockedRewardText}>
                💎 {achievement.achievementId.gemsReward || 0}
              </Text>
              <Text style={styles.unlockedRewardText}>
                ⭐ {achievement.achievementId.xpReward || 0}
              </Text>
            </View>
            <Text style={styles.unlockedDate}>
              {achievement.unlockedAt
                ? new Date(achievement.unlockedAt).toLocaleDateString()
                : 'Recently'}
            </Text>
          </View>
        </View>

        <View style={styles.checkmarkBadge}>
          <Icon name="checkmark-circle" size={28} color="#10B981" />
        </View>
      </View>
    );
  };

  if (loading && !progress) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={styles.loadingText}>Loading achievements...</Text>
      </View>
    );
  }

  const categoryProgress =
    selectedCategory === 'all' ? progress?.overall : progress?.[selectedCategory];

  // Ensure we always have arrays, never undefined
  const filteredUnlocked =
    selectedCategory === 'all'
      ? (rewards?.achievements || [])
      : (rewards?.achievements || []).filter(
        (a) => a.achievementId && a.achievementId.category === selectedCategory
      );

  const filteredRecommended =
    selectedCategory === 'all'
      ? (recommended || [])
      : (recommended || []).filter((a) => a.category === selectedCategory);

  return (
    <View style={styles.container}>
      {/* Beautiful Header with Gradient */}
      <LinearGradient
        colors={['#FBBF24', '#F59E0B']}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Text style={styles.headerTitle}>🏆 Achievements</Text>
        {progress && (
          <View style={styles.overallStatsCard}>
            <View style={styles.overallStat}>
              <Text style={styles.overallStatValue}>{progress.overall.unlocked}</Text>
              <Text style={styles.overallStatLabel}>Unlocked</Text>
            </View>
            <View style={styles.overallDivider} />
            <View style={styles.overallStat}>
              <Text style={styles.overallStatValue}>{progress.overall.total}</Text>
              <Text style={styles.overallStatLabel}>Total</Text>
            </View>
            <View style={styles.overallDivider} />
            <View style={styles.overallStat}>
              <Text style={styles.overallStatValue}>{progress.overall.percentage}%</Text>
              <Text style={styles.overallStatLabel}>Complete</Text>
            </View>
          </View>
        )}
      </LinearGradient>

      {/* Category Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={styles.categoryScrollContent}
      >
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat.key}
            style={[styles.categoryTab, selectedCategory === cat.key && styles.categoryTabActive]}
            onPress={() => setSelectedCategory(cat.key)}
            activeOpacity={0.7}
          >
            <View style={[
              styles.categoryIconCircle,
              selectedCategory === cat.key && styles.categoryIconCircleActive
            ]}>
              <Icon
                name={cat.icon}
                size={18}
                color={selectedCategory === cat.key ? '#FFFFFF' : '#6366F1'}
              />
            </View>
            <Text
              style={[
                styles.categoryTabText,
                selectedCategory === cat.key && styles.categoryTabTextActive,
              ]}
            >
              {cat.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#6366F1']} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Category Progress */}
        {categoryProgress && selectedCategory !== 'all' && (
          <View style={styles.section}>
            <View style={styles.categoryStatsCard}>
              <Text style={styles.categoryStatsTitle}>
                {getCategoryIcon(selectedCategory)} {selectedCategory.charAt(0).toUpperCase() + selectedCategory.slice(1)} Progress
              </Text>
              <View style={styles.categoryStatsRow}>
                <View style={styles.categoryStat}>
                  <Text style={styles.categoryStatValue}>{categoryProgress.unlocked}</Text>
                  <Text style={styles.categoryStatLabel}>Unlocked</Text>
                </View>
                <View style={styles.categoryStat}>
                  <Text style={styles.categoryStatValue}>{categoryProgress.total}</Text>
                  <Text style={styles.categoryStatLabel}>Total</Text>
                </View>
                <View style={styles.categoryStat}>
                  <Text style={styles.categoryStatValue}>{categoryProgress.percentage}%</Text>
                  <Text style={styles.categoryStatLabel}>Complete</Text>
                </View>
              </View>
              <View style={styles.categoryProgressBarContainer}>
                <View style={styles.categoryProgressBar}>
                  <LinearGradient
                    colors={['#6366F1', '#8B5CF6']}
                    style={[styles.categoryProgressFill, { width: `${categoryProgress.percentage}%` }]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  />
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Overall Progress (All Categories) */}
        {selectedCategory === 'all' && progress && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Progress by Category</Text>
            <View style={styles.progressGrid}>
              {Object.entries(progress)
                .filter(([key]) => key !== 'overall')
                .map(([category, data]) => renderProgressCard(category, data as any))}
            </View>
          </View>
        )}

        {/* Recommended Achievements */}
        {filteredRecommended.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Recommended for You</Text>
                <Text style={styles.sectionSubtitle}>
                  You're close to unlocking these!
                </Text>
              </View>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{filteredRecommended.length}</Text>
              </View>
            </View>
            <View style={styles.achievementsList}>
              {filteredRecommended.map(renderRecommendedAchievement).filter(Boolean)}
            </View>
          </View>
        )}

        {/* Unlocked Achievements */}
        {filteredUnlocked && filteredUnlocked.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Unlocked Achievements</Text>
                <Text style={styles.sectionSubtitle}>
                  Celebrate your progress!
                </Text>
              </View>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{filteredUnlocked.length}</Text>
              </View>
            </View>
            <View style={styles.unlockedList}>
              {filteredUnlocked.map(renderUnlockedAchievement).filter(Boolean)}
            </View>
          </View>
        )}

        {/* Empty State */}
        {filteredUnlocked?.length === 0 && filteredRecommended.length === 0 && (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Icon name="trophy-outline" size={64} color="#9CA3AF" />
            </View>
            <Text style={styles.emptyText}>No achievements yet</Text>
            <Text style={styles.emptySubtext}>
              Complete activities to unlock your first achievement!
            </Text>
          </View>
        )}

        {/* Bottom Padding */}
        <View style={styles.bottomPadding} />
      </ScrollView>
    </View>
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
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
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
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    textAlign: 'center',
  },
  overallStatsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  overallStat: {
    flex: 1,
    alignItems: 'center',
  },
  overallStatValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  overallStatLabel: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  overallDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },

  // Category Tabs
  categoryScroll: {
    backgroundColor: '#F8FAFC',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  categoryScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    marginRight: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  categoryTabActive: {
    backgroundColor: '#6366F1',
  },
  categoryIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  categoryIconCircleActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  categoryTabText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6B7280',
  },
  categoryTabTextActive: {
    color: '#FFFFFF',
  },

  // ScrollView
  scrollView: {
    flex: 1,
  },

  // Sections
  section: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  countBadge: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  countBadgeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Category Stats Card
  categoryStatsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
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
  categoryStatsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 16,
  },
  categoryStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  categoryStat: {
    alignItems: 'center',
  },
  categoryStatValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#6366F1',
    marginBottom: 4,
  },
  categoryStatLabel: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  categoryProgressBarContainer: {
    marginTop: 8,
  },
  categoryProgressBar: {
    height: 10,
    backgroundColor: '#E5E7EB',
    borderRadius: 5,
    overflow: 'hidden',
  },
  categoryProgressFill: {
    height: '100%',
    borderRadius: 5,
  },

  // Progress Grid
  progressGrid: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 8,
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
  progressCard: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  progressCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  progressIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  progressIcon: {
    fontSize: 24,
  },
  progressInfo: {
    flex: 1,
  },
  progressLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 2,
  },
  progressText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  progressPercentageLarge: {
    fontSize: 20,
    fontWeight: '700',
    color: '#6366F1',
  },
  progressBarContainer: {
    marginLeft: 56,
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },

  // Achievements List
  achievementsList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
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
  achievementCard: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  achievementContent: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  achievementIconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    position: 'relative',
  },
  achievementIcon: {
    fontSize: 36,
  },
  tierBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  tierBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  achievementInfo: {
    flex: 1,
  },
  achievementName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  achievementDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
    lineHeight: 20,
  },
  achievementRewardsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rewardBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  rewardBadgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  achievementProgressSection: {
    marginTop: 8,
  },
  achievementProgressBar: {
    height: 10,
    backgroundColor: '#E5E7EB',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 6,
  },
  achievementProgressFill: {
    height: '100%',
    borderRadius: 5,
  },
  achievementProgressText: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    fontWeight: '500',
  },

  // Unlocked List
  unlockedList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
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
  unlockedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    position: 'relative',
  },
  newBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  newBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  unlockedIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  unlockedIcon: {
    fontSize: 32,
  },
  unlockedInfo: {
    flex: 1,
    marginRight: 12,
  },
  unlockedName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  unlockedDescription: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 6,
    lineHeight: 18,
  },
  unlockedFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  unlockedRewards: {
    flexDirection: 'row',
    gap: 10,
  },
  unlockedRewardText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  unlockedDate: {
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  checkmarkBadge: {
    marginLeft: 8,
  },

  // Empty State
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#6B7280',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 15,
    color: '#9CA3AF',
    textAlign: 'center',
    lineHeight: 22,
  },

  bottomPadding: {
    height: 32,
  },
});

// Wrap with error boundary to prevent app crashes
const AchievementsScreenWithErrorBoundary: React.FC = () => (
  <ScreenErrorBoundary screenName="Achievements">
    <AchievementsScreen />
  </ScreenErrorBoundary>
);

export default AchievementsScreenWithErrorBoundary;
