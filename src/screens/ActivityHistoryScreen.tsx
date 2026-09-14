/**
 * ActivityHistoryScreen
 * Detailed view of all user activities and rewards earned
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
  SafeAreaView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import rewardsService from '../services/rewardsService';
import { useRewards } from '../contexts/RewardsContext';
import { ScreenErrorBoundary } from '../components/common';

// iOS Components
import { IOSRewardsHeader, IOSActivityCard } from '../components/rewards/ios';

const { width } = Dimensions.get('window');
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

// Activity types
type ActivityType = 'mood' | 'journal' | 'breathing' | 'chat' | 'assessment';

interface ActivityHistoryItem {
  _id: string;
  activityType: ActivityType;
  activityId: string;
  timestamp: string;
  gemsAwarded: number;
  xpAwarded: number;
  bonusMultiplier?: number;
  streakBonus?: number;
  achievements?: string[];
  leveledUp?: boolean;
  newLevel?: number;
}

interface FilterOption {
  label: string;
  value: ActivityType | 'all';
  icon: string;
  color: string;
}

const ActivityHistoryScreen: React.FC = () => {
  const navigation = useNavigation();
  const { rewards } = useRewards();
  const [activities, setActivities] = useState<ActivityHistoryItem[]>([]);
  const [filteredActivities, setFilteredActivities] = useState<ActivityHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<ActivityType | 'all'>('all');

  const filterOptions: FilterOption[] = [
    { label: 'All', value: 'all', icon: 'list', color: '#6B7280' },
    { label: 'Mood', value: 'mood', icon: 'happy', color: '#F59E0B' },
    { label: 'Journal', value: 'journal', icon: 'document-text', color: '#6366F1' },
    { label: 'Breathing', value: 'breathing', icon: 'fitness', color: '#10B981' },
    { label: 'Chat', value: 'chat', icon: 'chatbubbles', color: '#8B5CF6' },
    { label: 'Assessment', value: 'assessment', icon: 'clipboard', color: '#EC4899' },
  ];

  useEffect(() => {
    fetchActivities();
  }, []);

  useEffect(() => {
    filterActivities();
  }, [selectedFilter, activities]);

  const fetchActivities = async () => {
    try {
      setLoading(true);
      const response = await rewardsService.getActivityHistory('all', 100, 0);

      console.log('📊 Activity History Response:', JSON.stringify(response, null, 2));

      if (response && response.activities && Array.isArray(response.activities)) {
        // Sanitize the data to ensure all values are properly typed
        const sanitizedActivities = response.activities.map((activity) => ({
          ...activity,
          _id: String(activity._id || ''),
          activityType: activity.activityType || 'mood',
          activityId: String(activity.activityId || ''),
          timestamp: activity.timestamp || new Date().toISOString(),
          gemsAwarded: Number(activity.gemsAwarded) || 0,
          xpAwarded: Number(activity.xpAwarded) || 0,
          bonusMultiplier: activity.bonusMultiplier ? Number(activity.bonusMultiplier) : undefined,
          streakBonus: activity.streakBonus ? Number(activity.streakBonus) : undefined,
          achievements: Array.isArray(activity.achievements) ? activity.achievements : undefined,
          leveledUp: Boolean(activity.leveledUp),
          newLevel: activity.newLevel ? Number(activity.newLevel) : undefined,
        }));

        console.log('✅ Sanitized Activities:', sanitizedActivities.length);
        setActivities(sanitizedActivities);
      } else {
        console.warn('⚠️ No activities or invalid response structure');
        // If no activities or invalid response, set empty array
        setActivities([]);
      }
    } catch (error) {
      console.error('❌ Failed to fetch activity history:', error);
      // Set empty array on error to prevent crashes
      setActivities([]);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchActivities();
    setRefreshing(false);
  };

  const filterActivities = () => {
    // Ensure activities is always an array before filtering
    const safeActivities = Array.isArray(activities) ? activities : [];

    if (selectedFilter === 'all') {
      setFilteredActivities(safeActivities);
    } else {
      setFilteredActivities(
        safeActivities.filter((activity) => activity.activityType === selectedFilter)
      );
    }
  };

  const getActivityIcon = (type: ActivityType): string => {
    const option = filterOptions.find((opt) => opt.value === type);
    return option?.icon || 'star';
  };

  const getActivityColor = (type: ActivityType): string => {
    const option = filterOptions.find((opt) => opt.value === type);
    return option?.color || '#6B7280';
  };

  const getActivityLabel = (type: ActivityType): string => {
    switch (type) {
      case 'mood':
        return 'Mood Logged';
      case 'journal':
        return 'Journal Entry';
      case 'breathing':
        return 'Breathing Exercise';
      case 'chat':
        return 'Chat Session';
      case 'assessment':
        return 'Assessment Completed';
      default:
        return 'Activity';
    }
  };

  const formatDate = (timestamp: string | undefined | null): string => {
    if (!timestamp) return 'Recently';

    const date = new Date(timestamp);

    // Check if date is valid
    if (isNaN(date.getTime())) return 'Recently';

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  };

  const formatTime = (timestamp: string | undefined | null): string => {
    if (!timestamp) return '--:--';

    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return '--:--';

    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  // Use actual balance from rewards context (matches main dashboard)
  const totalGems = rewards?.gems || 0;
  const totalXP = rewards?.xp || 0;
  const safeActivitiesForStats = Array.isArray(activities) ? activities : [];
  const totalAchievements = safeActivitiesForStats.reduce(
    (sum, activity) => sum + (activity.achievements?.length || 0),
    0
  );

  const renderActivityCard = (activity: ActivityHistoryItem) => {
    // Safety check - skip rendering if activity data is invalid
    if (!activity || !activity._id || !activity.activityType) {
      return null;
    }

    const activityColor = getActivityColor(activity.activityType);
    const activityIcon = getActivityIcon(activity.activityType);
    const activityLabel = getActivityLabel(activity.activityType);

    return (
      <View key={activity._id} style={styles.activityCard}>
        <View style={styles.activityCardLeft}>
          <View style={[styles.activityIconContainer, { backgroundColor: activityColor + '20' }]}>
            <Icon name={activityIcon} size={24} color={activityColor} />
          </View>
          <View style={styles.activityInfo}>
            <Text style={styles.activityLabel}>{activityLabel}</Text>
            <Text style={styles.activityTime}>{formatDate(activity.timestamp)}</Text>
            {activity.leveledUp && (
              <View style={styles.levelUpBadge}>
                <Icon name="arrow-up" size={12} color="#F59E0B" />
                <Text style={styles.levelUpText}>Level {String(activity.newLevel)}!</Text>
              </View>
            )}
            {activity.achievements && activity.achievements.length > 0 && (
              <View style={styles.achievementBadge}>
                <Icon name="trophy" size={12} color="#10B981" />
                <Text style={styles.achievementText}>
                  +{String(activity.achievements.length)} Achievement{activity.achievements.length > 1 ? 's' : ''}
                </Text>
              </View>
            )}
          </View>
        </View>
        <View style={styles.activityCardRight}>
          <View style={styles.rewardItem}>
            <Text style={styles.rewardIcon}>💎</Text>
            <Text style={styles.rewardValue}>+{String(activity.gemsAwarded || 0)}</Text>
          </View>
          <View style={styles.rewardItem}>
            <Text style={styles.rewardIcon}>⭐</Text>
            <Text style={styles.rewardValue}>+{String(activity.xpAwarded || 0)}</Text>
          </View>
          {activity.streakBonus && activity.streakBonus > 0 && (
            <View style={styles.streakBonusBadge}>
              <Text style={styles.streakBonusText}>🔥 Streak Bonus</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  // ========================================================================
  // iOS RENDER FUNCTIONS
  // ========================================================================

  const renderIOSContent = () => (
    <View style={iosStyles.container}>
      {/* iOS Header */}
      <IOSRewardsHeader
        title="Activity History"
        onBackPress={() => navigation.goBack()}
        showBack={true}
      />

      {/* Summary Stats */}
      <View style={iosStyles.summaryCard}>
        <View style={iosStyles.summaryItem}>
          <Text style={iosStyles.summaryEmoji}>🎯</Text>
          <Text style={iosStyles.summaryValue}>{filteredActivities.length}</Text>
          <Text style={iosStyles.summaryLabel}>Activities</Text>
        </View>
        <View style={iosStyles.summaryItem}>
          <Text style={iosStyles.summaryEmoji}>💎</Text>
          <Text style={iosStyles.summaryValue}>{totalGems}</Text>
          <Text style={iosStyles.summaryLabel}>Gems</Text>
        </View>
        <View style={iosStyles.summaryItem}>
          <Text style={iosStyles.summaryEmoji}>⭐</Text>
          <Text style={iosStyles.summaryValue}>{totalXP}</Text>
          <Text style={iosStyles.summaryLabel}>XP</Text>
        </View>
      </View>

      {/* Filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={iosStyles.filtersContainer}
        contentContainerStyle={iosStyles.filtersContent}
      >
        {filterOptions.map((option) => (
          <TouchableOpacity
            key={option.value}
            style={[
              iosStyles.filterChip,
              selectedFilter === option.value && iosStyles.filterChipActive,
              selectedFilter === option.value && { borderColor: option.color },
            ]}
            onPress={() => setSelectedFilter(option.value)}
            activeOpacity={0.7}
          >
            <Icon
              name={option.icon}
              size={16}
              color={selectedFilter === option.value ? option.color : '#64748B'}
            />
            <Text
              style={[
                iosStyles.filterChipText,
                selectedFilter === option.value && { color: option.color },
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Activity List */}
      <ScrollView
        style={iosStyles.content}
        contentContainerStyle={iosStyles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366F1" />
        }
        showsVerticalScrollIndicator={false}
      >
        {filteredActivities.length > 0 ? (
          filteredActivities.map((activity) => (
            <IOSActivityCard
              key={activity._id}
              id={activity._id}
              type={activity.activityType as any}
              title={getActivityLabel(activity.activityType)}
              timestamp={activity.timestamp}
              formattedDate={formatDate(activity.timestamp)}
              formattedTime={formatTime(activity.timestamp)}
              gemsAwarded={activity.gemsAwarded}
              xpAwarded={activity.xpAwarded}
              bonusMultiplier={activity.bonusMultiplier}
              streakBonus={activity.streakBonus}
              leveledUp={activity.leveledUp}
              newLevel={activity.newLevel}
            />
          ))
        ) : (
          <View style={iosStyles.emptyState}>
            <Icon name="file-tray-outline" size={56} color="#CBD5E1" />
            <Text style={iosStyles.emptyTitle}>No activities yet</Text>
            <Text style={iosStyles.emptySubtitle}>
              {selectedFilter === 'all'
                ? 'Start your wellness journey to see activities here'
                : `No ${filterOptions.find(f => f.value === selectedFilter)?.label || 'activity'} activities yet`}
            </Text>
          </View>
        )}
        <View style={iosStyles.bottomPadding} />
      </ScrollView>
    </View>
  );

  // ========================================================================
  // PLATFORM-BASED RETURN
  // ========================================================================

  if (loading) {
    return (
      <SafeAreaView style={isIOS ? iosStyles.container : styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Loading activity history...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isIOS) {
    return renderIOSContent();
  }

  // Android/Default Return
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="chevron-back" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Activity History</Text>
        <View style={styles.headerRight} />
      </View>

      {/* Summary Stats */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6']}
        style={styles.summaryCard}
      >
        <View style={styles.summaryItem}>
          <Text style={styles.summaryIcon}>🎯</Text>
          <Text style={styles.summaryValue}>{String(filteredActivities.length)}</Text>
          <Text style={styles.summaryLabel}>
            {selectedFilter === 'all' ? 'Total' : (filterOptions.find(f => f.value === selectedFilter)?.label || 'Total')} Activities
          </Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryIcon}>💎</Text>
          <Text style={styles.summaryValue}>{String(totalGems)}</Text>
          <Text style={styles.summaryLabel}>Gems Earned</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryIcon}>⭐</Text>
          <Text style={styles.summaryValue}>{String(totalXP)}</Text>
          <Text style={styles.summaryLabel}>XP Earned</Text>
        </View>
      </LinearGradient>

      {/* Filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtersContainer}
        contentContainerStyle={styles.filtersContent}
      >
        {filterOptions.map((option) => (
          <TouchableOpacity
            key={option.value}
            style={[
              styles.filterChip,
              selectedFilter === option.value && styles.filterChipActive,
              selectedFilter === option.value && { borderColor: option.color },
            ]}
            onPress={() => setSelectedFilter(option.value)}
          >
            <Icon
              name={option.icon}
              size={18}
              color={selectedFilter === option.value ? option.color : '#6B7280'}
            />
            <Text
              style={[
                styles.filterChipText,
                selectedFilter === option.value && styles.filterChipTextActive,
                selectedFilter === option.value && { color: option.color },
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Activity List */}
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {filteredActivities.length > 0 ? (
          <View style={styles.activitiesList}>
            {filteredActivities.map(renderActivityCard).filter(Boolean)}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Icon name="file-tray-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No activities yet</Text>
            <Text style={styles.emptySubtitle}>
              {selectedFilter === 'all'
                ? 'Start your wellness journey to see your activities here'
                : `No ${(filterOptions.find(f => f.value === selectedFilter)?.label || 'activity').toLowerCase()} activities yet`}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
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
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6B7280',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  headerRight: {
    width: 40,
  },
  summaryCard: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: 8,
  },
  filtersContainer: {
    maxHeight: 60,
    marginBottom: 8,
  },
  filtersContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#F8FAFC',
    borderWidth: 2,
  },
  filterChipText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  filterChipTextActive: {
    fontWeight: '700',
  },
  content: {
    flex: 1,
  },
  activitiesList: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  activityCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  activityCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  activityIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  activityInfo: {
    flex: 1,
  },
  activityLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  activityTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  activityCardRight: {
    alignItems: 'flex-end',
  },
  rewardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  rewardIcon: {
    fontSize: 16,
    marginRight: 4,
  },
  rewardValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  levelUpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  levelUpText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D97706',
    marginLeft: 4,
  },
  achievementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  achievementText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    marginLeft: 4,
  },
  streakBonusBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 4,
  },
  streakBonusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#DC2626',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});

// iOS Specific Styles
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: IOS_COLORS.surface,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryEmoji: {
    fontSize: 24,
    marginBottom: 6,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '700',
    color: IOS_COLORS.text,
    fontFamily: 'System',
  },
  summaryLabel: {
    fontSize: 12,
    color: IOS_COLORS.textSecondary,
    marginTop: 2,
    fontFamily: 'System',
  },
  filtersContainer: {
    marginTop: 16,
    maxHeight: 48,
  },
  filtersContent: {
    paddingHorizontal: 16,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: IOS_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1.5,
    borderColor: IOS_COLORS.border,
  },
  filterChipActive: {
    borderWidth: 1.5,
    backgroundColor: '#F8FAFC',
  },
  filterChipText: {
    marginLeft: 6,
    fontSize: 13,
    fontWeight: '600',
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  content: {
    flex: 1,
    marginTop: 16,
  },
  contentContainer: {
    paddingHorizontal: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginTop: 16,
    fontFamily: 'System',
  },
  emptySubtitle: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 20,
    fontFamily: 'System',
  },
  bottomPadding: {
    height: 40,
  },
});

// Wrap with error boundary to prevent app crashes
const ActivityHistoryScreenWithErrorBoundary: React.FC = () => (
  <ScreenErrorBoundary screenName="Activity History">
    <ActivityHistoryScreen />
  </ScreenErrorBoundary>
);

export default ActivityHistoryScreenWithErrorBoundary;
