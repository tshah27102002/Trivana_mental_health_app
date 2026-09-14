import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import rewardsService, {
  UserRewards,
  Achievement,
  Quest,
  Leaderboard,
  Friend,
  AwardRewardResponse,
} from '../services/rewardsService';
import { useAuth } from './AuthContext';

interface RewardsContextType {
  // State
  rewards: UserRewards | null;
  loading: boolean;
  error: string | null;
  unviewedAchievements: Achievement[];
  activeQuests: Quest[];

  // Actions
  refreshRewards: () => Promise<void>;
  awardActivity: (
    activityType: 'journal' | 'breathing' | 'assessment' | 'chat' | 'mood' | 'mindfulness',
    activityId: string,
    baseGems: number,
    baseXP: number
  ) => Promise<AwardRewardResponse | null>;
  claimQuest: (questId: string) => Promise<void>;
  markAchievementsViewed: (achievementIds: string[]) => Promise<void>;

  // Helpers
  getTierColor: (tier: string) => string;
  getTierIcon: (tier: string) => string;
  getCategoryIcon: (category: string) => string;
  formatNumber: (num: number) => string;
}

const RewardsContext = createContext<RewardsContextType | undefined>(undefined);

interface RewardsProviderProps {
  children: ReactNode;
}

export const RewardsProvider: React.FC<RewardsProviderProps> = ({ children }) => {
  const { user } = useAuth();
  const [rewards, setRewards] = useState<UserRewards | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unviewedAchievements, setUnviewedAchievements] = useState<Achievement[]>([]);
  const [activeQuests, setActiveQuests] = useState<Quest[]>([]);

  /**
   * Fetch reward profile
   */
  const refreshRewards = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const profile = await rewardsService.getRewardProfile();
      setRewards(profile || null);

      // Fetch achievements to check for unviewed
      const achievementsData = await rewardsService.getAchievements();
      // CRITICAL: Validate data before setting state
      setUnviewedAchievements(
        Array.isArray(achievementsData?.unviewed) ? achievementsData.unviewed : []
      );

      // Fetch active quests
      const quests = await rewardsService.getQuests('all');
      // CRITICAL: Validate data before setting state
      setActiveQuests(Array.isArray(quests) ? quests : []);

      console.log('✅ Rewards profile loaded');
    } catch (err: any) {
      console.warn('Error loading rewards:', err);
      setError(err.message || 'Failed to load rewards');
      // Set safe defaults on error to prevent crashes
      setRewards(null);
      setUnviewedAchievements([]);
      setActiveQuests([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  /**
   * Award gems/XP for activity completion
   */
  const awardActivity = useCallback(
    async (
      activityType: 'journal' | 'breathing' | 'assessment' | 'chat' | 'mood' | 'mindfulness',
      activityId: string,
      baseGems: number,
      baseXP: number
    ): Promise<AwardRewardResponse | null> => {
      if (!user || !rewards) return null;

      try {
        const result = await rewardsService.awardActivityReward(
          activityType,
          activityId,
          baseGems,
          baseXP
        );

        // Full refresh to get all updated fields from backend
        // This ensures state consistency across all screens
        await refreshRewards();

        // Add new unviewed achievements
        if (Array.isArray(result.newAchievements) && result.newAchievements.length > 0) {
          setUnviewedAchievements((prev) => [...prev, ...result.newAchievements]);
        }

        // Always refresh quests to ensure UI is up to date
        const quests = await rewardsService.getQuests('all');
        setActiveQuests(Array.isArray(quests) ? quests : []);

        console.log(
          `🎁 Awarded: +${result.gemsEarned} gems, +${result.xpEarned} XP (${result.multiplier}x)`
        );

        return result;
      } catch (err: any) {
        console.warn('Error awarding activity reward:', err);
        // Throw error with detailed message so UI can display it
        throw new Error(err.message || 'Failed to award activity reward');
      }
    },
    [user, rewards]
  );

  /**
   * Claim quest reward
   */
  const claimQuest = useCallback(
    async (questId: string) => {
      if (!user) return;

      try {
        const result = await rewardsService.claimQuestReward(questId);

        // Full refresh to get ALL updated fields from backend
        // This ensures consistency: tier, xpProgress, xpForNextLevel, totalGemsEarned, totalXPEarned, etc.
        await refreshRewards();

        console.log(`🎁 Quest claimed: +${result.gemsEarned} gems, +${result.xpEarned} XP`);
      } catch (err: any) {
        console.warn('Error claiming quest:', err);
        throw err;
      }
    },
    [user, refreshRewards]
  );

  /**
   * Mark achievements as viewed
   */
  const markAchievementsViewed = useCallback(
    async (achievementIds: string[]) => {
      if (!user) return;

      try {
        await rewardsService.markAchievementsViewed(achievementIds);

        // Remove from unviewed list - CRITICAL: Add null safety
        setUnviewedAchievements((prev) =>
          prev.filter((a) => {
            // Skip if achievementId or _id is missing
            if (!a || !a.achievementId || !a.achievementId._id) {
              return false;
            }
            return !achievementIds.includes(a.achievementId._id);
          })
        );

        console.log(`👁️ Marked ${achievementIds.length} achievements as viewed`);
      } catch (err: any) {
        console.warn('Error marking achievements viewed:', err);
      }
    },
    [user]
  );

  // Friend functions removed - feature disabled per professor requirement

  // Load rewards when user logs in
  useEffect(() => {
    if (user) {
      refreshRewards();
    } else {
      setRewards(null);
      setUnviewedAchievements([]);
      setActiveQuests([]);
    }
  }, [user, refreshRewards]);

  // Helper functions
  const getTierColor = useCallback((tier: string) => {
    return rewardsService.getTierColor(tier);
  }, []);

  const getTierIcon = useCallback((tier: string) => {
    return rewardsService.getTierIcon(tier);
  }, []);

  const getCategoryIcon = useCallback((category: string) => {
    return rewardsService.getCategoryIcon(category);
  }, []);

  const formatNumber = useCallback((num: number) => {
    return rewardsService.formatNumber(num);
  }, []);

  const value: RewardsContextType = {
    rewards,
    loading,
    error,
    unviewedAchievements,
    activeQuests,
    refreshRewards,
    awardActivity,
    claimQuest,
    markAchievementsViewed,
    getTierColor,
    getTierIcon,
    getCategoryIcon,
    formatNumber,
  };

  return <RewardsContext.Provider value={value}>{children}</RewardsContext.Provider>;
};

export const useRewards = () => {
  const context = useContext(RewardsContext);
  if (context === undefined) {
    throw new Error('useRewards must be used within a RewardsProvider');
  }
  return context;
};

export default RewardsContext;
