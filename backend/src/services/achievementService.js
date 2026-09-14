import UserRewards from '../models/UserRewards.js';
import Achievement from '../models/Achievement.js';
import Transaction from '../models/Transaction.js';
import moment from 'moment';

/**
 * AchievementService - Manages achievement unlocking and progression
 */
export class AchievementService {
  /**
   * Check and award achievements after an activity completion
   * @param {string} userId - User ID
   * @param {string} activityType - Type of activity completed
   * @param {Object} activityData - Additional activity data
   * @returns {Promise<Array>} Newly unlocked achievements
   */
  static async checkActivityAchievements(userId, activityType, activityData = {}) {
    try {
      const rewards = await UserRewards.findOne({ user: userId });

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      // Get user's activity counts for evaluation
      const userStats = {
        journalCount: rewards.journalEntries,
        breathingCount: rewards.breathingExercises,
        assessmentCount: rewards.assessmentsCompleted,
        chatCount: rewards.chatSessions,
        moodCount: rewards.moodLogs,
        currentStreak: rewards.currentStreak,
        level: rewards.level,
        xp: rewards.xp,
        friendCount: 0 // Friends feature removed per professor requirement
      };

      // Find potential achievements based on activity type
      const potentialAchievements = await Achievement.find({
        isActive: true,
        $or: [
          { 'requirement.activityType': activityType },
          { 'requirement.activityType': 'any' },
          { 'requirement.type': 'milestone' }
        ]
      });

      const newlyUnlocked = [];

      for (const achievement of potentialAchievements) {
        // Check if user already has this achievement
        const hasAchievement = rewards.achievements.some(
          (a) => a.achievementId.toString() === achievement._id.toString()
        );

        if (hasAchievement) {
          continue; // Skip already unlocked achievements
        }

        // Check if limited-time achievement is still active
        if (achievement.isLimitedTime) {
          const now = new Date();
          if (
            (achievement.startDate && now < achievement.startDate) ||
            (achievement.endDate && now > achievement.endDate)
          ) {
            continue; // Skip expired achievements
          }
        }

        // Check if requirement is met
        const requirementMet = achievement.checkRequirement(userStats);

        if (requirementMet) {
          const unlocked = await this.unlockAchievement(userId, achievement._id);
          if (unlocked) {
            newlyUnlocked.push({
              ...achievement.toObject(),
              justUnlocked: true
            });
          }
        }
      }

      console.log(
        `🏆 User ${userId} unlocked ${newlyUnlocked.length} new achievements`
      );

      return newlyUnlocked;
    } catch (error) {
      console.error('Error checking activity achievements:', error);
      throw error;
    }
  }

  /**
   * Unlock a specific achievement for a user
   * @param {string} userId - User ID
   * @param {string} achievementId - Achievement ID
   * @returns {Promise<boolean>} Success status
   */
  static async unlockAchievement(userId, achievementId) {
    try {
      const rewards = await UserRewards.findOne({ user: userId });
      const achievement = await Achievement.findById(achievementId);

      if (!rewards || !achievement) {
        throw new Error('User rewards or achievement not found');
      }

      // Check if already unlocked
      const hasAchievement = rewards.achievements.some(
        (a) => a.achievementId.toString() === achievementId.toString()
      );

      if (hasAchievement) {
        console.log(`⚠️ User ${userId} already has achievement ${achievementId}`);
        return false;
      }

      // Add achievement to user
      rewards.achievements.push({
        achievementId: achievement._id,
        unlockedAt: new Date(),
        viewed: false
      });

      // Award gems and XP
      rewards.gems += achievement.gemsReward;
      rewards.xp += achievement.xpReward;
      rewards.totalGemsEarned += achievement.gemsReward;
      rewards.totalXPEarned += achievement.xpReward;

      // Check for level up before saving
      const leveledUp = await this.checkLevelUp(rewards);

      await rewards.save();

      // Update achievement statistics
      achievement.totalUnlocks += 1;
      await achievement.save();

      // Log transaction
      await Transaction.create({
        user: userId,
        type: 'earn',
        currency: 'both',
        gemsAmount: achievement.gemsReward,
        xpAmount: achievement.xpReward,
        reason: `Unlocked achievement: ${achievement.name}`,
        activityType: 'achievement',
        activityId: achievement._id,
        activityModel: 'Achievement',
        gemsBalance: rewards.gems,
        xpBalance: rewards.xp,
        levelAfter: rewards.level
      });

      console.log(
        `🏆 User ${userId} unlocked: ${achievement.name} (+${achievement.gemsReward} gems, +${achievement.xpReward} XP)`
      );

      if (leveledUp) {
        console.log(`⬆️ User ${userId} leveled up to level ${rewards.level}!`);
      }

      return true;
    } catch (error) {
      console.error('Error unlocking achievement:', error);
      throw error;
    }
  }

  /**
   * Check if user should level up and handle progression
   * @param {Object} rewards - UserRewards document
   * @returns {Promise<boolean>} True if leveled up
   */
  static async checkLevelUp(rewards) {
    let leveledUp = false;

    // Keep checking for multiple level ups
    while (rewards.xp >= rewards.xpForNextLevel && rewards.level < 50) {
      rewards.level += 1;
      leveledUp = true;

      // Update tier based on level
      rewards.tier = this.getTierFromLevel(rewards.level);

      // Award level-up bonus gems
      const levelBonus = this.getLevelUpBonus(rewards.level);
      if (levelBonus > 0) {
        rewards.gems += levelBonus;
        // NOTE: DO NOT increment totalGemsEarned here
        // totalGemsEarned tracks activity rewards only; bonuses are separate

        console.log(
          `🎁 Level ${rewards.level} bonus: +${levelBonus} gems (Tier: ${rewards.tier})`
        );

        // Log level-up bonus transaction (audit trail)
        await Transaction.create({
          user: rewards.user,
          type: 'bonus',
          currency: 'gems',
          gemsAmount: levelBonus,
          xpAmount: 0,
          reason: `Level ${rewards.level} reached! (Tier: ${rewards.tier})`,
          activityType: 'bonus',
          gemsBalance: rewards.gems,
          xpBalance: rewards.xp,
          levelAfter: rewards.level,
          metadata: {
            levelReached: rewards.level,
            tierReached: rewards.tier,
            bonusType: 'level-up'
          }
        });
      }

      // Check for level milestone achievements (5, 10, 25, 50)
      if ([5, 10, 25, 50].includes(rewards.level)) {
        await this.checkLevelMilestoneAchievements(rewards.user, rewards.level);
      }
    }

    return leveledUp;
  }

  /**
   * Get tier name from level
   * @param {number} level - User level
   * @returns {string} Tier name
   * MUST MATCH UserRewards.getTierFromLevel()
   */
  static getTierFromLevel(level) {
    if (level >= 50) return 'Sage'; // Level 50
    if (level >= 41) return 'Forest'; // Levels 41-49
    if (level >= 31) return 'Tree'; // Levels 31-40
    if (level >= 21) return 'Bloom'; // Levels 21-30
    if (level >= 11) return 'Sprout'; // Levels 11-20
    return 'Seedling'; // Levels 1-10
  }

  /**
   * Get bonus gems for leveling up
   * @param {number} level - New level
   * @returns {number} Bonus gems
   */
  static getLevelUpBonus(level) {
    // Special milestone bonuses
    if (level === 50) return 1000; // Max level
    if (level === 40) return 500; // Sage tier
    if (level === 30) return 300; // Forest tier
    if (level === 20) return 200; // Tree tier
    if (level === 10) return 100; // Bloom tier
    if (level === 5) return 50; // Sprout tier

    // Tier-based regular bonuses
    if (level >= 40) return 50; // Sage
    if (level >= 30) return 40; // Forest
    if (level >= 20) return 30; // Tree
    if (level >= 10) return 20; // Bloom
    if (level >= 5) return 15; // Sprout
    return 10; // Seedling
  }

  /**
   * Check for level milestone achievements
   * @param {string} userId - User ID
   * @param {number} level - Current level
   */
  static async checkLevelMilestoneAchievements(userId, level) {
    try {
      const achievement = await Achievement.findOne({
        category: 'special',
        'requirement.type': 'milestone',
        'requirement.condition.metric': 'level',
        'requirement.target': level,
        isActive: true
      });

      if (achievement) {
        await this.unlockAchievement(userId, achievement._id);
      }
    } catch (error) {
      console.error('Error checking level milestone achievements:', error);
    }
  }

  /**
   * Get user's achievement progress by category
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Achievement progress summary
   */
  static async getUserAchievementProgress(userId) {
    try {
      const rewards = await UserRewards.findOne({ user: userId }).populate(
        'achievements.achievementId'
      );

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      const allAchievements = await Achievement.find({ isActive: true });

      // Group by category
      const categories = [
        'wellness',
        'journaling',
        'mindfulness',
        'assessment',
        'social',
        'streak',
        'special'
      ];

      const progress = {};

      for (const category of categories) {
        const categoryAchievements = allAchievements.filter(
          (a) => a.category === category
        );
        const unlockedInCategory = rewards.achievements.filter((ua) =>
          categoryAchievements.some(
            (ca) => ca._id.toString() === ua.achievementId.toString()
          )
        );

        progress[category] = {
          total: categoryAchievements.length,
          unlocked: unlockedInCategory.length,
          percentage: Math.round(
            (unlockedInCategory.length / categoryAchievements.length) * 100
          )
        };
      }

      // Overall progress
      progress.overall = {
        total: allAchievements.length,
        unlocked: rewards.achievements.length,
        percentage: Math.round(
          (rewards.achievements.length / allAchievements.length) * 100
        )
      };

      return progress;
    } catch (error) {
      console.error('Error getting achievement progress:', error);
      throw error;
    }
  }

  /**
   * Get next available achievements for user (recommendations)
   * @param {string} userId - User ID
   * @param {number} limit - Number of recommendations
   * @returns {Promise<Array>} Recommended achievements
   */
  static async getRecommendedAchievements(userId, limit = 5) {
    try {
      const rewards = await UserRewards.findOne({ user: userId });

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      const userStats = {
        journalCount: rewards.journalEntries,
        breathingCount: rewards.breathingExercises,
        assessmentCount: rewards.assessmentsCompleted,
        chatCount: rewards.chatSessions,
        moodCount: rewards.moodLogs,
        currentStreak: rewards.currentStreak,
        level: rewards.level,
        xp: rewards.xp,
        friendCount: 0 // Friends feature removed per professor requirement
      };

      // Get all achievements user doesn't have
      const unlockedIds = rewards.achievements.map((a) =>
        a.achievementId.toString()
      );

      const availableAchievements = await Achievement.find({
        _id: { $nin: unlockedIds },
        isActive: true,
        isSecret: false // Don't show secret achievements
      });

      // Calculate progress towards each achievement
      const withProgress = availableAchievements.map((achievement) => {
        let currentProgress = 0;
        let target = achievement.requirement.target || 1;

        switch (achievement.requirement.type) {
          case 'count':
            const activityType = achievement.requirement.activityType;
            currentProgress = userStats[`${activityType}Count`] || 0;
            break;
          case 'streak':
            currentProgress = userStats.currentStreak;
            break;
          case 'social':
            currentProgress = userStats.friendCount;
            break;
          case 'milestone':
            if (achievement.requirement.condition?.metric === 'level') {
              currentProgress = userStats.level;
            }
            break;
        }

        return {
          ...achievement.toObject(),
          currentProgress,
          target,
          progressPercentage: Math.min(
            Math.round((currentProgress / target) * 100),
            100
          )
        };
      });

      // Sort by closest to completion (highest progress percentage)
      const sorted = withProgress.sort(
        (a, b) => b.progressPercentage - a.progressPercentage
      );

      // Return top recommendations
      return sorted.slice(0, limit);
    } catch (error) {
      console.error('Error getting recommended achievements:', error);
      throw error;
    }
  }

  /**
   * Mark achievements as viewed
   * @param {string} userId - User ID
   * @param {Array<string>} achievementIds - Achievement IDs to mark as viewed
   */
  static async markAchievementsViewed(userId, achievementIds) {
    try {
      const rewards = await UserRewards.findOne({ user: userId });

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      for (const achievementId of achievementIds) {
        const achievement = rewards.achievements.find(
          (a) => a.achievementId.toString() === achievementId.toString()
        );

        if (achievement) {
          achievement.viewed = true;
        }
      }

      await rewards.save();

      console.log(
        `👁️ User ${userId} viewed ${achievementIds.length} achievements`
      );

      return true;
    } catch (error) {
      console.error('Error marking achievements viewed:', error);
      throw error;
    }
  }

  /**
   * Get newly unlocked achievements (not yet viewed)
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Unviewed achievements
   */
  static async getUnviewedAchievements(userId) {
    try {
      const rewards = await UserRewards.findOne({ user: userId }).populate(
        'achievements.achievementId'
      );

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      const unviewed = rewards.achievements
        .filter((a) => !a.viewed)
        .map((a) => ({
          ...a.achievementId.toObject(),
          unlockedAt: a.unlockedAt
        }));

      return unviewed;
    } catch (error) {
      console.error('Error getting unviewed achievements:', error);
      throw error;
    }
  }

  /**
   * Get achievement statistics for analytics
   */
  static async getAchievementStatistics() {
    try {
      const stats = await Achievement.aggregate([
        {
          $match: { isActive: true }
        },
        {
          $group: {
            _id: '$category',
            total: { $sum: 1 },
            avgUnlocks: { $avg: '$totalUnlocks' },
            totalUnlocks: { $sum: '$totalUnlocks' }
          }
        },
        {
          $sort: { totalUnlocks: -1 }
        }
      ]);

      // Get rarity distribution
      const rarityStats = await Achievement.aggregate([
        {
          $match: { isActive: true }
        },
        {
          $group: {
            _id: '$rarity',
            count: { $sum: 1 },
            avgUnlocks: { $avg: '$totalUnlocks' }
          }
        },
        {
          $sort: { avgUnlocks: -1 }
        }
      ]);

      // Get most unlocked achievements
      const topAchievements = await Achievement.find({ isActive: true })
        .sort({ totalUnlocks: -1 })
        .limit(10)
        .select('name totalUnlocks category tier');

      // Get rarest achievements (least unlocked)
      const rarestAchievements = await Achievement.find({
        isActive: true,
        totalUnlocks: { $gt: 0 }
      })
        .sort({ totalUnlocks: 1 })
        .limit(10)
        .select('name totalUnlocks category tier');

      return {
        categoryStats: stats,
        rarityStats,
        topAchievements,
        rarestAchievements
      };
    } catch (error) {
      console.error('Error getting achievement statistics:', error);
      throw error;
    }
  }
}

export default AchievementService;
