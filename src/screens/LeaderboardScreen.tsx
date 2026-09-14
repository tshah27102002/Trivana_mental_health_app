/**
 * LeaderboardScreen
 * Display rankings for Global, Campus, and Friends leaderboards
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import rewardsService, { Leaderboard, LeaderboardEntry } from '../services/rewardsService';
import { useRewards } from '../contexts/RewardsContext';

// iOS Components
import { IOSRewardsHeader, IOSLeaderboardItem } from '../components/rewards/ios';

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

type LeaderboardType = 'global' | 'campus' | 'friends';
type PeriodType = 'daily' | 'weekly' | 'monthly' | 'all-time';

const LeaderboardScreen: React.FC = () => {
  const { rewards } = useRewards();
  const [selectedType, setSelectedType] = useState<LeaderboardType>('global');
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodType>('all-time');
  const [leaderboardData, setLeaderboardData] = useState<Leaderboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadLeaderboard();
  }, [selectedType, selectedPeriod]);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const data = await rewardsService.getLeaderboard(selectedType, selectedPeriod);
      setLeaderboardData(data);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadLeaderboard();
    setRefreshing(false);
  };

  const getRankColor = (rank: number): string => {
    if (rank === 1) return '#F59E0B'; // Gold
    if (rank === 2) return '#9CA3AF'; // Silver
    if (rank === 3) return '#CD7F32'; // Bronze
    return '#6B7280'; // Gray
  };

  const getRankIcon = (rank: number): string => {
    if (rank === 1) return '👑';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return '';
  };

  const getChangeIcon = (change: string): JSX.Element | null => {
    if (change === 'up') {
      return <Icon name="arrow-up" size={16} color="#10B981" />;
    }
    if (change === 'down') {
      return <Icon name="arrow-down" size={16} color="#EF4444" />;
    }
    if (change === 'new') {
      return <Text style={styles.newBadge}>NEW</Text>;
    }
    return null;
  };

  const renderLeaderboardEntry = (entry: LeaderboardEntry, index: number) => {
    const isCurrentUser = entry.isCurrentUser;
    const rankColor = getRankColor(entry.rank);
    const rankIcon = getRankIcon(entry.rank);

    return (
      <View
        key={entry.userId}
        style={[
          styles.entryCard,
          isCurrentUser && styles.currentUserCard,
          entry.rank <= 3 && styles.topThreeCard,
        ]}
      >
        {/* Rank */}
        <View style={[styles.rankBadge, { backgroundColor: rankColor + '20' }]}>
          {rankIcon ? (
            <Text style={styles.rankIcon}>{rankIcon}</Text>
          ) : (
            <Text style={[styles.rankText, { color: rankColor }]}>{entry.rank}</Text>
          )}
        </View>

        {/* User Info */}
        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <Text style={[styles.userName, isCurrentUser && styles.currentUserText]} numberOfLines={1}>
              {entry.username}
              {isCurrentUser && ' (You)'}
            </Text>
            {getChangeIcon(entry.change)}
          </View>
          {entry.campus && (
            <Text style={styles.campus} numberOfLines={1}>
              📍 {entry.campus}
            </Text>
          )}
        </View>

        {/* Stats */}
        <View style={styles.stats}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Level</Text>
            <Text style={styles.statValue}>{entry.level}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>XP</Text>
            <Text style={styles.statValue}>{rewardsService.formatNumber(entry.xp)}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderPodium = () => {
    if (!leaderboardData || leaderboardData.topRankings.length < 3) return null;

    const top3 = leaderboardData.topRankings.slice(0, 3);
    const [first, second, third] = top3;

    return (
      <View style={styles.podiumContainer}>
        {/* Second Place */}
        {second && (
          <View style={styles.podiumPlace}>
            <LinearGradient colors={['#E5E7EB', '#D1D5DB']} style={styles.podiumCard}>
              <Text style={styles.podiumRank}>🥈</Text>
              <Text style={styles.podiumName} numberOfLines={1}>
                {second.username}
              </Text>
              <Text style={styles.podiumLevel}>Lv {second.level}</Text>
              <Text style={styles.podiumXP}>{rewardsService.formatNumber(second.xp)} XP</Text>
            </LinearGradient>
            <View style={[styles.podiumBase, styles.podiumBase2]}>
              <Text style={styles.podiumBaseText}>2</Text>
            </View>
          </View>
        )}

        {/* First Place */}
        {first && (
          <View style={[styles.podiumPlace, styles.podiumPlaceFirst]}>
            <LinearGradient colors={['#FCD34D', '#F59E0B']} style={styles.podiumCard}>
              <Text style={styles.podiumRank}>👑</Text>
              <Text style={styles.podiumName} numberOfLines={1}>
                {first.username}
              </Text>
              <Text style={styles.podiumLevel}>Lv {first.level}</Text>
              <Text style={styles.podiumXP}>{rewardsService.formatNumber(first.xp)} XP</Text>
            </LinearGradient>
            <View style={[styles.podiumBase, styles.podiumBase1]}>
              <Text style={styles.podiumBaseText}>1</Text>
            </View>
          </View>
        )}

        {/* Third Place */}
        {third && (
          <View style={styles.podiumPlace}>
            <LinearGradient colors={['#DDA15E', '#BC6C25']} style={styles.podiumCard}>
              <Text style={styles.podiumRank}>🥉</Text>
              <Text style={styles.podiumName} numberOfLines={1}>
                {third.username}
              </Text>
              <Text style={styles.podiumLevel}>Lv {third.level}</Text>
              <Text style={styles.podiumXP}>{rewardsService.formatNumber(third.xp)} XP</Text>
            </LinearGradient>
            <View style={[styles.podiumBase, styles.podiumBase3]}>
              <Text style={styles.podiumBaseText}>3</Text>
            </View>
          </View>
        )}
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
        title="Leaderboard"
        subtitle="Compete with others!"
        showBack={false}
      />

      {/* Type Tabs */}
      <View style={iosStyles.typeTabs}>
        {(['global', 'campus', 'friends'] as LeaderboardType[]).map((type) => (
          <TouchableOpacity
            key={type}
            style={[iosStyles.typeTab, selectedType === type && iosStyles.typeTabActive]}
            onPress={() => setSelectedType(type)}
            activeOpacity={0.7}
          >
            <Icon
              name={type === 'global' ? 'globe-outline' : type === 'campus' ? 'school-outline' : 'people-outline'}
              size={18}
              color={selectedType === type ? IOS_COLORS.primary : IOS_COLORS.textSecondary}
            />
            <Text style={[iosStyles.typeTabText, selectedType === type && iosStyles.typeTabTextActive]}>
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Period Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={iosStyles.periodScroll}
        contentContainerStyle={iosStyles.periodContent}
      >
        {(['daily', 'weekly', 'monthly', 'all-time'] as PeriodType[]).map((period) => (
          <TouchableOpacity
            key={period}
            style={[iosStyles.periodChip, selectedPeriod === period && iosStyles.periodChipActive]}
            onPress={() => setSelectedPeriod(period)}
            activeOpacity={0.7}
          >
            <Text style={[iosStyles.periodChipText, selectedPeriod === period && iosStyles.periodChipTextActive]}>
              {period === 'all-time' ? 'All Time' : period.charAt(0).toUpperCase() + period.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content */}
      {loading && !leaderboardData ? (
        <View style={iosStyles.loadingContainer}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={iosStyles.loadingText}>Loading leaderboard...</Text>
        </View>
      ) : leaderboardData ? (
        <ScrollView
          style={iosStyles.scrollView}
          contentContainerStyle={iosStyles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={IOS_COLORS.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {/* Podium for top 3 - simplified iOS version */}
          {selectedPeriod === 'all-time' && leaderboardData.topRankings.length >= 3 && (
            <View style={iosStyles.podiumCard}>
              {leaderboardData.topRankings.slice(0, 3).map((entry, i) => (
                <View key={entry.userId} style={iosStyles.podiumItem}>
                  <Text style={iosStyles.podiumEmoji}>{['👑', '🥈', '🥉'][i]}</Text>
                  <Text style={iosStyles.podiumName} numberOfLines={1}>{entry.username}</Text>
                  <Text style={iosStyles.podiumXP}>{rewardsService.formatNumber(entry.xp)} XP</Text>
                </View>
              ))}
            </View>
          )}

          {/* User's Rank */}
          {leaderboardData.userRank && (
            <View style={iosStyles.userRankCard}>
              <View>
                <Text style={iosStyles.rankNumber}>#{leaderboardData.userRank}</Text>
                <Text style={iosStyles.rankSubtext}>out of {leaderboardData.totalParticipants.toLocaleString()}</Text>
              </View>
              <View style={iosStyles.trophyCircle}>
                <Icon name="trophy" size={24} color={IOS_COLORS.primary} />
              </View>
            </View>
          )}

          {/* Rankings List */}
          <View style={iosStyles.section}>
            <Text style={iosStyles.sectionTitle}>Rankings</Text>
            {leaderboardData.topRankings.slice(3).map((entry) => (
              <IOSLeaderboardItem
                key={entry.userId}
                rank={entry.rank}
                name={entry.username}
                level={entry.level}
                xp={entry.xp}
                isCurrentUser={entry.isCurrentUser}
                rankChange={entry.change as any}
              />
            ))}
            {leaderboardData.topRankings.length === 0 && (
              <View style={iosStyles.emptyState}>
                <Icon name="trophy-outline" size={48} color="#CBD5E1" />
                <Text style={iosStyles.emptyText}>No rankings yet</Text>
              </View>
            )}
          </View>

          <Text style={iosStyles.lastUpdated}>
            Last updated: {new Date(leaderboardData.lastUpdated).toLocaleTimeString()}
          </Text>

          <View style={iosStyles.bottomPadding} />
        </ScrollView>
      ) : (
        <View style={iosStyles.errorContainer}>
          <Icon name="alert-circle-outline" size={48} color="#CBD5E1" />
          <Text style={iosStyles.errorText}>Failed to load leaderboard</Text>
          <TouchableOpacity style={iosStyles.retryButton} onPress={loadLeaderboard} activeOpacity={0.7}>
            <Text style={iosStyles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}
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
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient colors={['#6366F1', '#4F46E5']} style={styles.header}>
        <Text style={styles.headerTitle}>Leaderboard</Text>
        <Text style={styles.headerSubtitle}>Compete with others!</Text>
      </LinearGradient>

      {/* Type Tabs */}
      <View style={styles.typeTabs}>
        <TouchableOpacity
          style={[styles.typeTab, selectedType === 'global' && styles.typeTabActive]}
          onPress={() => setSelectedType('global')}
        >
          <Icon
            name="globe-outline"
            size={20}
            color={selectedType === 'global' ? '#6366F1' : '#6B7280'}
          />
          <Text style={[styles.typeTabText, selectedType === 'global' && styles.typeTabTextActive]}>
            Global
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.typeTab, selectedType === 'campus' && styles.typeTabActive]}
          onPress={() => setSelectedType('campus')}
        >
          <Icon
            name="school-outline"
            size={20}
            color={selectedType === 'campus' ? '#6366F1' : '#6B7280'}
          />
          <Text style={[styles.typeTabText, selectedType === 'campus' && styles.typeTabTextActive]}>
            Campus
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.typeTab, selectedType === 'friends' && styles.typeTabActive]}
          onPress={() => setSelectedType('friends')}
        >
          <Icon
            name="people-outline"
            size={20}
            color={selectedType === 'friends' ? '#6366F1' : '#6B7280'}
          />
          <Text style={[styles.typeTabText, selectedType === 'friends' && styles.typeTabTextActive]}>
            Friends
          </Text>
        </TouchableOpacity>
      </View>

      {/* Period Selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.periodScroll}>
        {(['daily', 'weekly', 'monthly', 'all-time'] as PeriodType[]).map((period) => (
          <TouchableOpacity
            key={period}
            style={[styles.periodChip, selectedPeriod === period && styles.periodChipActive]}
            onPress={() => setSelectedPeriod(period)}
          >
            <Text
              style={[styles.periodChipText, selectedPeriod === period && styles.periodChipTextActive]}
            >
              {period === 'all-time' ? 'All Time' : period.charAt(0).toUpperCase() + period.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content */}
      {loading && !leaderboardData ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />
          <Text style={styles.loadingText}>Loading leaderboard...</Text>
        </View>
      ) : leaderboardData ? (
        <ScrollView
          style={styles.scrollView}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Podium for top 3 */}
          {selectedPeriod === 'all-time' && renderPodium()}

          {/* User's Rank Card */}
          {leaderboardData.userRank && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Your Rank</Text>
              <View style={styles.userRankCard}>
                <View style={styles.rankInfo}>
                  <Text style={styles.rankNumber}>#{leaderboardData.userRank}</Text>
                  <Text style={styles.rankLabel}>
                    out of {leaderboardData.totalParticipants.toLocaleString()}
                  </Text>
                </View>
                <LinearGradient colors={['#6366F1', '#4F46E5']} style={styles.rankBadgeGradient}>
                  <Icon name="trophy" size={24} color="#FFFFFF" />
                </LinearGradient>
              </View>
            </View>
          )}

          {/* Rankings List */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {leaderboardData.topRankings.length > 3 ? 'All Rankings' : 'Rankings'}
            </Text>
            <View style={styles.rankingsList}>
              {leaderboardData.topRankings.slice(3).map((entry, index) =>
                renderLeaderboardEntry(entry, index + 3)
              )}
              {leaderboardData.topRankings.length === 0 && (
                <Text style={styles.emptyText}>No rankings available yet</Text>
              )}
            </View>
          </View>

          {/* User Context (if not in top 100) */}
          {leaderboardData.userContext && leaderboardData.userContext.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Your Position</Text>
              <View style={styles.rankingsList}>
                {leaderboardData.userContext.map((entry, index) =>
                  renderLeaderboardEntry(entry, index)
                )}
              </View>
            </View>
          )}

          {/* Last Updated */}
          <Text style={styles.lastUpdated}>
            Last updated: {new Date(leaderboardData.lastUpdated).toLocaleTimeString()}
          </Text>
        </ScrollView>
      ) : (
        <View style={styles.errorContainer}>
          <Icon name="alert-circle-outline" size={48} color="#6B7280" />
          <Text style={styles.errorText}>Failed to load leaderboard</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadLeaderboard}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}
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
    paddingBottom: 20,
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
  },
  typeTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  typeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  typeTabActive: {
    backgroundColor: '#EEF2FF',
  },
  typeTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    marginLeft: 6,
  },
  typeTabTextActive: {
    color: '#6366F1',
  },
  periodScroll: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  periodChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    marginHorizontal: 4,
  },
  periodChipActive: {
    backgroundColor: '#6366F1',
  },
  periodChipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  periodChipTextActive: {
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },
  scrollView: {
    flex: 1,
  },
  podiumContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
    backgroundColor: '#FFFFFF',
  },
  podiumPlace: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  podiumPlaceFirst: {
    marginBottom: 20,
  },
  podiumCard: {
    width: '100%',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  podiumRank: {
    fontSize: 32,
    marginBottom: 8,
  },
  podiumName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  podiumLevel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 2,
  },
  podiumXP: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  podiumBase: {
    width: '100%',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  podiumBase1: {
    backgroundColor: '#F59E0B',
    height: 60,
  },
  podiumBase2: {
    backgroundColor: '#9CA3AF',
    height: 45,
  },
  podiumBase3: {
    backgroundColor: '#CD7F32',
    height: 35,
  },
  podiumBaseText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  section: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  userRankCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  rankInfo: {
    flex: 1,
  },
  rankNumber: {
    fontSize: 32,
    fontWeight: '700',
    color: '#6366F1',
    marginBottom: 4,
  },
  rankLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  rankBadgeGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankingsList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
  },
  entryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  currentUserCard: {
    backgroundColor: '#EEF2FF',
  },
  topThreeCard: {
    backgroundColor: '#FFFBEB',
  },
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rankIcon: {
    fontSize: 24,
  },
  rankText: {
    fontSize: 16,
    fontWeight: '700',
  },
  userInfo: {
    flex: 1,
    marginRight: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginRight: 6,
    flex: 1,
  },
  currentUserText: {
    color: '#6366F1',
  },
  campus: {
    fontSize: 12,
    color: '#6B7280',
  },
  newBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10B981',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  stats: {
    flexDirection: 'row',
  },
  statItem: {
    alignItems: 'center',
    marginLeft: 12,
  },
  statLabel: {
    fontSize: 10,
    color: '#9CA3AF',
    marginBottom: 2,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 40,
    fontSize: 14,
    color: '#9CA3AF',
  },
  lastUpdated: {
    textAlign: 'center',
    fontSize: 12,
    color: '#9CA3AF',
    paddingVertical: 20,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  errorText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 12,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

// iOS Specific Styles
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  typeTabs: {
    flexDirection: 'row',
    backgroundColor: IOS_COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: IOS_COLORS.border,
  },
  typeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    marginHorizontal: 4,
  },
  typeTabActive: {
    backgroundColor: '#EEF2FF',
  },
  typeTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: IOS_COLORS.textSecondary,
    marginLeft: 6,
    fontFamily: 'System',
  },
  typeTabTextActive: {
    color: IOS_COLORS.primary,
  },
  periodScroll: {
    backgroundColor: IOS_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: IOS_COLORS.border,
  },
  periodContent: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  periodChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 4,
  },
  periodChipActive: {
    backgroundColor: IOS_COLORS.primary,
  },
  periodChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  periodChipTextActive: {
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  podiumCard: {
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
  podiumItem: {
    flex: 1,
    alignItems: 'center',
  },
  podiumEmoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  podiumName: {
    fontSize: 14,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 4,
    fontFamily: 'System',
    textAlign: 'center',
  },
  podiumXP: {
    fontSize: 12,
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  userRankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: IOS_COLORS.surface,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  rankNumber: {
    fontSize: 28,
    fontWeight: '700',
    color: IOS_COLORS.primary,
    fontFamily: 'System',
  },
  rankSubtext: {
    fontSize: 13,
    color: IOS_COLORS.textSecondary,
    marginTop: 4,
    fontFamily: 'System',
  },
  trophyCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 12,
    fontFamily: 'System',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 15,
    color: IOS_COLORS.textSecondary,
    marginTop: 12,
    fontFamily: 'System',
  },
  lastUpdated: {
    textAlign: 'center',
    fontSize: 12,
    color: IOS_COLORS.textMuted,
    paddingVertical: 20,
    fontFamily: 'System',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  errorText: {
    fontSize: 15,
    color: IOS_COLORS.textSecondary,
    marginTop: 12,
    marginBottom: 20,
    fontFamily: 'System',
  },
  retryButton: {
    backgroundColor: IOS_COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: 'System',
  },
  bottomPadding: {
    height: 32,
  },
});

export default LeaderboardScreen;
