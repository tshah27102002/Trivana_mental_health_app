import UserRewards from '../models/UserRewards.js';
import Achievement from '../models/Achievement.js';
import Transaction from '../models/Transaction.js';
import moment from 'moment';

/**
 * StreakService - Manages user login streaks and calculates multipliers
 */
export class StreakService {
  /**
   * Update user's login streak
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Updated streak information
   */
  static async updateStreak(userId) {
    try {
      const rewards = await UserRewards.findOne({ user: userId });

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      const today = moment().startOf('day');
      const lastLogin = rewards.lastLoginDate
        ? moment(rewards.lastLoginDate).startOf('day')
        : null;

      if (!lastLogin) {
        // First time login
        rewards.currentStreak = 1;
        rewards.longestStreak = 1;
        rewards.lastLoginDate = new Date();
        await rewards.save();

        console.log(`🔥 User ${userId} started their first streak!`);

        return {
          currentStreak: 1,
          longestStreak: 1,
          streakMultiplier: 1.0,
          message: 'Started your wellness streak! Come back tomorrow to keep it going.',
          isNewStreak: true
        };
      }

      const daysDiff = today.diff(lastLogin, 'days');

      if (daysDiff === 0) {
        // Already logged in today, no change
        return {
          currentStreak: rewards.currentStreak,
          longestStreak: rewards.longestStreak,
          streakMultiplier: this.getStreakMultiplier(rewards.currentStreak),
          message: 'Streak maintained for today!',
          isNewStreak: false
        };
      }

      if (daysDiff === 1) {
        // Consecutive day, increment streak
        rewards.currentStreak += 1;
        rewards.longestStreak = Math.max(
          rewards.longestStreak,
          rewards.currentStreak
        );
        rewards.lastLoginDate = new Date();
        rewards.streakFreezeUsed = 0; // Reset streak freeze on successful login

        await rewards.save();

        // Check for streak achievements
        await this.checkStreakAchievements(userId, rewards.currentStreak);

        // Award bonus gems for milestone streaks
        const bonusGems = this.getStreakMilestoneBonus(rewards.currentStreak);
        if (bonusGems > 0) {
          rewards.gems += bonusGems;
          rewards.totalGemsEarned += bonusGems;
          await rewards.save();

          // Log bonus transaction
          await Transaction.create({
            user: userId,
            type: 'bonus',
            currency: 'gems',
            gemsAmount: bonusGems,
            xpAmount: 0,
            reason: `${rewards.currentStreak}-day streak milestone bonus`,
            activityType: 'bonus',
            gemsBalance: rewards.gems,
            xpBalance: rewards.xp,
            levelAfter: rewards.level
          });
        }

        console.log(
          `🔥 User ${userId} streak: ${rewards.currentStreak} days (multiplier: ${this.getStreakMultiplier(rewards.currentStreak)}x)`
        );

        return {
          currentStreak: rewards.currentStreak,
          longestStreak: rewards.longestStreak,
          streakMultiplier: this.getStreakMultiplier(rewards.currentStreak),
          message: `${rewards.currentStreak}-day streak! ${bonusGems > 0 ? `Bonus: +${bonusGems} gems!` : ''}`,
          isNewStreak: false,
          bonusGems
        };
      }

      if (daysDiff > 1) {
        // Streak broken - check if user has streak freeze available
        if (daysDiff === 2 && rewards.streakFreezeUsed === 0) {
          // Allow one missed day (streak freeze)
          rewards.streakFreezeUsed = 1;
          rewards.currentStreak += 1; // Keep streak alive
          rewards.longestStreak = Math.max(
            rewards.longestStreak,
            rewards.currentStreak
          );
          rewards.lastLoginDate = new Date();

          await rewards.save();

          console.log(
            `❄️ User ${userId} used streak freeze! Streak saved: ${rewards.currentStreak} days`
          );

          return {
            currentStreak: rewards.currentStreak,
            longestStreak: rewards.longestStreak,
            streakMultiplier: this.getStreakMultiplier(rewards.currentStreak),
            message: `Streak saved with Streak Freeze! ${rewards.currentStreak} days maintained.`,
            isNewStreak: false,
            usedStreakFreeze: true
          };
        }

        // Streak broken, reset
        const oldStreak = rewards.currentStreak;
        rewards.currentStreak = 1;
        rewards.lastLoginDate = new Date();
        rewards.streakFreezeUsed = 0;

        await rewards.save();

        console.log(
          `💔 User ${userId} streak broken. Was: ${oldStreak} days, now: 1 day`
        );

        return {
          currentStreak: 1,
          longestStreak: rewards.longestStreak,
          streakMultiplier: 1.0,
          message: `Streak reset. Start rebuilding from day 1! (Previous: ${oldStreak} days)`,
          isNewStreak: true,
          oldStreak
        };
      }

      return {
        currentStreak: rewards.currentStreak,
        longestStreak: rewards.longestStreak,
        streakMultiplier: this.getStreakMultiplier(rewards.currentStreak),
        message: 'Streak status unchanged',
        isNewStreak: false
      };
    } catch (error) {
      console.error('Error updating streak:', error);
      throw error;
    }
  }

  /**
   * Get streak multiplier based on current streak days
   * @param {number} streakDays - Current streak in days
   * @returns {number} Multiplier value
   */
  static getStreakMultiplier(streakDays) {
    if (streakDays >= 365) return 6.0; // 500% bonus
    if (streakDays >= 100) return 3.0; // 200% bonus
    if (streakDays >= 60) return 2.5; // 150% bonus
    if (streakDays >= 30) return 2.0; // 100% bonus (double rewards!)
    if (streakDays >= 14) return 1.5; // 50% bonus
    if (streakDays >= 7) return 1.25; // 25% bonus
    if (streakDays >= 3) return 1.1; // 10% bonus
    return 1.0; // No bonus
  }

  /**
   * Get bonus gems for streak milestones
   * @param {number} streakDays - Current streak in days
   * @returns {number} Bonus gems
   */
  static getStreakMilestoneBonus(streakDays) {
    const milestones = {
      3: 10,
      7: 25,
      14: 50,
      30: 150,
      60: 300,
      100: 500,
      365: 2000
    };

    return milestones[streakDays] || 0;
  }

  /**
   * Check and award streak achievements
   * @param {string} userId - User ID
   * @param {number} streakDays - Current streak in days
   */
  static async checkStreakAchievements(userId, streakDays) {
    try {
      const milestones = [3, 7, 14, 30, 60, 100, 365];

      if (!milestones.includes(streakDays)) {
        return; // Not a milestone, skip
      }

      // Find matching streak achievement
      const achievement = await Achievement.findOne({
        category: 'streak',
        'requirement.type': 'streak',
        'requirement.target': streakDays,
        isActive: true
      });

      if (achievement) {
        // Check if user already has this achievement
        const rewards = await UserRewards.findOne({ user: userId });

        const hasAchievement = rewards.achievements.some(
          (a) => a.achievementId.toString() === achievement._id.toString()
        );

        if (!hasAchievement) {
          // Award achievement via AchievementService (will be created next)
          // For now, just log
          console.log(
            `🏆 User ${userId} unlocked achievement: ${achievement.name} (${streakDays}-day streak)`
          );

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

          await rewards.save();

          // Update achievement stats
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
        }
      }
    } catch (error) {
      console.error('Error checking streak achievements:', error);
    }
  }

  /**
   * Reset broken streaks for users who haven't logged in
   * (Called by cron job)
   */
  static async resetBrokenStreaks() {
    try {
      const twoDaysAgo = moment().subtract(2, 'days').startOf('day').toDate();

      const brokenStreaks = await UserRewards.find({
        lastLoginDate: { $lt: twoDaysAgo },
        currentStreak: { $gt: 0 }
      });

      let resetCount = 0;

      for (const rewards of brokenStreaks) {
        // Check if they still have streak freeze
        const daysSinceLogin = moment().diff(
          moment(rewards.lastLoginDate),
          'days'
        );

        if (daysSinceLogin === 2 && rewards.streakFreezeUsed === 0) {
          // Skip - they still have one day grace period
          continue;
        }

        // Reset streak
        rewards.currentStreak = 0;
        rewards.streakFreezeUsed = 0;
        await rewards.save();
        resetCount++;
      }

      console.log(`💔 Reset ${resetCount} broken streaks`);

      return {
        resetCount,
        message: `Reset ${resetCount} broken streaks`
      };
    } catch (error) {
      console.error('Error resetting broken streaks:', error);
      throw error;
    }
  }

  /**
   * Get streak statistics for analytics
   */
  static async getStreakStatistics() {
    try {
      const stats = await UserRewards.aggregate([
        {
          $group: {
            _id: null,
            totalUsers: { $sum: 1 },
            avgStreak: { $avg: '$currentStreak' },
            maxStreak: { $max: '$currentStreak' },
            usersWithStreak: {
              $sum: { $cond: [{ $gt: ['$currentStreak', 0] }, 1, 0] }
            },
            users7DayStreak: {
              $sum: { $cond: [{ $gte: ['$currentStreak', 7] }, 1, 0] }
            },
            users30DayStreak: {
              $sum: { $cond: [{ $gte: ['$currentStreak', 30] }, 1, 0] }
            },
            users100DayStreak: {
              $sum: { $cond: [{ $gte: ['$currentStreak', 100] }, 1, 0] }
            }
          }
        }
      ]);

      return stats[0] || {};
    } catch (error) {
      console.error('Error getting streak statistics:', error);
      throw error;
    }
  }
}

export default StreakService;
