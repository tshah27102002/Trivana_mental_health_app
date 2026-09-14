import apiService from './apiService';

/**
 * Rewards Service
 * Handles all reward-related API calls
 */

// Types
export interface UserRewards {
  gems: number;
  xp: number;
  level: number;
  tier: 'Seedling' | 'Sprout' | 'Bloom' | 'Tree' | 'Forest' | 'Sage';
  xpForNextLevel: number;
  xpProgress: number;
  currentStreak: number;
  longestStreak: number;
  streakMultiplier: number;
  lastLoginDate: Date;
  totalGemsEarned: number;
  totalGemsSpent: number;
  totalXPEarned: number;
  achievements: Achievement[];
  journalEntries: number;
  breathingExercises: number;
  assessmentsCompleted: number;
  chatSessions: number;
  moodLogs: number;
  // friends field removed - feature disabled per professor requirement
}

export interface Achievement {
  achievementId: {
    _id: string;
    name: string;
    description: string;
    category: string;
    tier: string;
    gemsReward: number;
    xpReward: number;
    icon: string;
    rarity: string;
    isSecret?: boolean;
  };
  unlockedAt: Date;
  viewed: boolean;
}

export interface AchievementProgress {
  overall: {
    total: number;
    unlocked: number;
    percentage: number;
  };
  wellness: CategoryProgress;
  journaling: CategoryProgress;
  mindfulness: CategoryProgress;
  assessment: CategoryProgress;
  social: CategoryProgress;
  streak: CategoryProgress;
  special: CategoryProgress;
}

export interface CategoryProgress {
  total: number;
  unlocked: number;
  percentage: number;
}

export interface RecommendedAchievement {
  _id: string;
  name: string;
  description: string;
  category: string;
  tier: string;
  gemsReward: number;
  xpReward: number;
  icon: string;
  currentProgress: number;
  target: number;
  progressPercentage: number;
}

export interface Quest {
  _id: string;
  type: 'daily' | 'weekly' | 'monthly' | 'special';
  name: string;
  description: string;
  requirement: {
    activityType: string;
    count: number;
  };
  gemsReward: number;
  xpReward: number;
  icon: string;
  startDate: Date;
  endDate: Date;
  completed: boolean;
  claimed: boolean;
  currentProgress: number;
  target: number;
  progressPercentage: number;
  canClaim: boolean;
}

export interface LeaderboardEntry {
  userId: string;
  username: string;
  xp: number;
  level: number;
  rank: number;
  campus?: string;
  previousRank?: number;
  change: 'up' | 'down' | 'same' | 'new';
  isCurrentUser?: boolean;
}

export interface Leaderboard {
  type: 'global' | 'campus' | 'friends';
  period: 'daily' | 'weekly' | 'monthly' | 'all-time';
  campus?: string;
  topRankings: LeaderboardEntry[];
  userRank: number | null;
  userContext?: LeaderboardEntry[];
  totalParticipants: number;
  lastUpdated: Date;
  nextUpdate?: Date;
}

export interface Friend {
  id: string;
  name: string;
  friendCode: string;
  campus?: string;
  level: number;
  xp: number;
  currentStreak: number;
}

export interface Transaction {
  _id: string;
  type: 'earn' | 'spend' | 'refund' | 'bonus' | 'penalty';
  currency: 'gems' | 'xp' | 'both';
  gemsAmount?: number;
  xpAmount?: number;
  reason: string;
  activityType?: string;
  streakMultiplier?: number;
  gemsBalance: number;
  xpBalance: number;
  levelAfter: number;
  createdAt: Date;
}

export interface AwardRewardResponse {
  gemsEarned: number;
  xpEarned: number;
  multiplier: number;
  leveledUp: boolean;
  levelUpBonus: number;
  newLevel: number;
  newTier: string;
  totalGems: number;
  totalXP: number;
  streakBonus: number;
  newAchievements: Achievement[];
  completedQuests: Quest[];
  streakInfo: {
    currentStreak: number;
    streakMultiplier: number;
    message: string;
  };
}

class RewardsService {
  /**
   * Get user's complete reward profile
   */
  async getRewardProfile(): Promise<UserRewards> {
    const response = await apiService.get<UserRewards>('/rewards/profile');
    return response.data!;
  }

  /**
   * Award gems and XP for activity completion
   * Internal - called by activity controllers
   */
  async awardActivityReward(
    activityType: 'journal' | 'breathing' | 'assessment' | 'chat' | 'mood' | 'mindfulness',
    activityId: string,
    baseGems: number,
    baseXP: number
  ): Promise<AwardRewardResponse> {
    const response = await apiService.post<AwardRewardResponse>('/rewards/award', {
      activityType,
      activityId,
      baseGems,
      baseXP,
    });
    return response.data!;
  }

  /**
   * Get achievements with progress
   */
  async getAchievements(): Promise<{
    progress: AchievementProgress;
    recommended: RecommendedAchievement[];
    unviewed: Achievement[];
  }> {
    const response = await apiService.get('/rewards/achievements');
    return response.data!;
  }

  /**
   * Mark achievements as viewed
   */
  async markAchievementsViewed(achievementIds: string[]): Promise<void> {
    await apiService.post('/rewards/achievements/viewed', { achievementIds });
  }

  /**
   * Get leaderboard
   */
  async getLeaderboard(
    type: 'global' | 'campus' | 'friends',
    period: 'daily' | 'weekly' | 'monthly' | 'all-time'
  ): Promise<Leaderboard> {
    const response = await apiService.get<Leaderboard>(
      `/rewards/leaderboard/${type}/${period}`
    );
    return response.data!;
  }

  /**
   * Get user's ranks across all leaderboards
   */
  async getUserRanks(): Promise<{
    userId: string;
    username: string;
    level: number;
    xp: number;
    ranks: Record<string, number | null>;
  }> {
    const response = await apiService.get('/rewards/ranks');
    return response.data!;
  }

  /**
   * Get active quests
   */
  async getQuests(type: 'all' | 'daily' | 'weekly' = 'all'): Promise<Quest[]> {
    const response = await apiService.get<Quest[]>(`/rewards/quests?type=${type}`);
    return response.data!;
  }

  /**
   * Claim quest reward
   */
  async claimQuestReward(questId: string): Promise<{
    quest: Quest;
    gemsEarned: number;
    xpEarned: number;
    leveledUp: boolean;
    newLevel: number;
    totalGems: number;
    totalXP: number;
  }> {
    const response = await apiService.post(`/rewards/quests/${questId}/claim`);
    return response.data!;
  }

  /**
   * @deprecated Friends feature removed per professor requirement
   */
  async getFriends(): Promise<Friend[]> {
    console.warn('Friends feature is disabled');
    return [];
  }

  /**
   * @deprecated Friends feature removed per professor requirement
   */
  async addFriend(friendCode: string): Promise<{
    friend: {
      id: string;
      name: string;
      friendCode: string;
    };
  }> {
    throw new Error('Friends feature is disabled');
  }

  /**
   * @deprecated Friends feature removed per professor requirement
   */
  async removeFriend(friendId: string): Promise<void> {
    throw new Error('Friends feature is disabled');
  }

  /**
   * Get transaction history
   */
  async getTransactions(
    limit: number = 50,
    skip: number = 0
  ): Promise<{
    transactions: Transaction[];
    total: number;
    hasMore: boolean;
  }> {
    const response = await apiService.get(
      `/rewards/transactions?limit=${limit}&skip=${skip}`
    );
    return response.data!;
  }

  /**
   * Get activity history (earned rewards from activities)
   */
  async getActivityHistory(
    activityType?: 'mood' | 'journal' | 'breathing' | 'chat' | 'assessment' | 'all',
    limit: number = 100,
    skip: number = 0
  ): Promise<{
    activities: Array<{
      _id: string;
      activityType: 'mood' | 'journal' | 'breathing' | 'chat' | 'assessment';
      activityId: string;
      timestamp: string;
      gemsAwarded: number;
      xpAwarded: number;
      bonusMultiplier?: number;
      streakBonus?: number;
      achievements?: string[];
      leveledUp?: boolean;
      newLevel?: number;
    }>;
    total: number;
    hasMore: boolean;
  }> {
    const params = new URLSearchParams({
      limit: limit.toString(),
      skip: skip.toString(),
    });

    if (activityType && activityType !== 'all') {
      params.append('activityType', activityType);
    }

    const response = await apiService.get(
      `/rewards/activity-history?${params.toString()}`
    );
    return response.data!;
  }

  /**
   * Update privacy settings
   */
  async updatePrivacySettings(settings: {
    showOnLeaderboard?: boolean;
    allowFriendRequests?: boolean;
  }): Promise<{
    showOnLeaderboard: boolean;
    allowFriendRequests: boolean;
  }> {
    const response = await apiService.put('/rewards/privacy', settings);
    return response.data!;
  }

  /**
   * Get today's completed activities
   */
  async getTodayCompletedActivities(): Promise<{
    mood: boolean;
    breathing: boolean;
    journal: boolean;
    chat: boolean;
    assessment: boolean;
  }> {
    const response = await apiService.get('/rewards/today-completed');
    return response.data!;
  }

  /**
   * Helper: Get tier color
   */
  getTierColor(tier: string): string {
    const colors: Record<string, string> = {
      Seedling: '#10B981', // Green
      Sprout: '#34D399',
      Bloom: '#60A5FA', // Blue
      Tree: '#8B5CF6', // Purple
      Forest: '#EC4899', // Pink
      Sage: '#F59E0B', // Gold
    };
    return colors[tier] || '#6B7280';
  }

  /**
   * Helper: Get tier icon
   */
  getTierIcon(tier: string): string {
    const icons: Record<string, string> = {
      Seedling: '🌱',
      Sprout: '🌿',
      Bloom: '🌺',
      Tree: '🌳',
      Forest: '🌲',
      Sage: '🧙',
    };
    return icons[tier] || '🌱';
  }

  /**
   * Helper: Get category icon
   */
  getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
      wellness: '⭐',
      journaling: '📝',
      mindfulness: '🧘',
      assessment: '📊',
      social: '👥',
      streak: '🔥',
      special: '✨',
    };
    return icons[category] || '🏆';
  }

  /**
   * Helper: Get rarity color
   */
  getRarityColor(rarity: string): string {
    const colors: Record<string, string> = {
      common: '#6B7280',
      uncommon: '#10B981',
      rare: '#3B82F6',
      epic: '#8B5CF6',
      legendary: '#F59E0B',
    };
    return colors[rarity] || '#6B7280';
  }

  /**
   * Helper: Format number with K/M suffix
   */
  formatNumber(num: number): string {
    if (num >= 1000000) {
      return `${(num / 1000000).toFixed(1)}M`;
    }
    if (num >= 1000) {
      return `${(num / 1000).toFixed(1)}K`;
    }
    return num.toString();
  }

  /**
   * Helper: Calculate XP needed for level
   */
  calculateXPForLevel(level: number): number {
    return Math.floor(100 * Math.pow(level, 1.5));
  }
}

export const rewardsService = new RewardsService();
export default rewardsService;
