import Quest from '../models/Quest.js';
import UserRewards from '../models/UserRewards.js';
import Transaction from '../models/Transaction.js';
import AchievementService from './achievementService.js';
import moment from 'moment';

/**
 * QuestService - Manages daily/weekly quests and rewards
 */
export class QuestService {
  /**
   * Get active quests for user
   * @param {string} userId - User ID
   * @param {string} type - Quest type ('daily', 'weekly', or 'all')
   * @returns {Promise<Array>} Active quests with progress
   */
  static async getActiveQuests(userId, type = 'all') {
    try {
      const now = new Date();

      // Build query for active quests
      const query = {
        isActive: true,
        startDate: { $lte: now },
        endDate: { $gte: now }
      };

      if (type !== 'all') {
        query.type = type;
      }

      // Fetch quests and rewards in parallel for performance
      const [quests, rewards] = await Promise.all([
        Quest.find(query).lean(),
        UserRewards.findOne({ user: userId })
      ]);

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      // OPTIMIZATION: Get all transactions for all quests in a SINGLE query
      const activityTypes = [...new Set(quests.map(q => q.requirement.activityType))];
      const earliestStartDate = quests.reduce((min, q) => q.startDate < min ? q.startDate : min, now);

      // Build transaction query for all activity types at once
      const transactionQuery = {
        user: userId,
        type: 'earn',
        createdAt: {
          $gte: earliestStartDate,
          $lte: now
        },
        activityType: {
          $in: activityTypes.includes('any')
            ? ['journal', 'breathing', 'assessment', 'chat', 'mood']
            : activityTypes
        }
      };

      // Get all transactions at once (MAJOR PERFORMANCE BOOST)
      const transactions = await Transaction.find(transactionQuery)
        .select('activityType createdAt')
        .lean();

      // Map quests with completion status and progress (no async calls in map - fast!)
      const questsWithProgress = quests.map((quest) => {
        // Check if completed
        const completed = quest.completedBy.some(
          (id) => id.toString() === userId.toString()
        );

        // Check if claimed in dailyQuestsCompleted
        let claimed = false;
        if (quest.type === 'daily') {
          claimed = rewards.dailyQuestsCompleted.some(
            (q) => q.questId.toString() === quest._id.toString() && q.claimed
          );
        } else if (quest.type === 'weekly') {
          claimed = rewards.weeklyQuestsCompleted.some(
            (q) => q.questId.toString() === quest._id.toString() && q.claimed
          );
        }

        // Calculate progress from pre-loaded transactions (no DB query!)
        const currentProgress = this.calculateQuestProgressFromTransactions(
          transactions,
          quest.requirement.activityType,
          quest.startDate,
          quest.endDate
        );

        const target = quest.requirement.count;

        return {
          ...quest,
          completed,
          claimed,
          currentProgress,
          target,
          progressPercentage: Math.min(Math.round((currentProgress / target) * 100), 100),
          canClaim: completed && !claimed
        };
      });

      return questsWithProgress;
    } catch (error) {
      console.error('Error getting active quests:', error);
      throw error;
    }
  }

  /**
   * Calculate quest progress from pre-loaded transactions (no DB query)
   * @param {Array} transactions - Pre-loaded transactions
   * @param {string} activityType - Activity type or 'any'
   * @param {Date} startDate - Period start date
   * @param {Date} endDate - Period end date
   * @returns {number} Activity count in period
   */
  static calculateQuestProgressFromTransactions(transactions, activityType, startDate, endDate) {
    const start = startDate.getTime();
    const end = endDate.getTime();

    return transactions.filter(t => {
      const tTime = new Date(t.createdAt).getTime();
      const inPeriod = tTime >= start && tTime <= end;

      if (!inPeriod) return false;

      // If activityType is 'any', count all wellness activities
      if (activityType === 'any') {
        return ['journal', 'breathing', 'assessment', 'chat', 'mood'].includes(t.activityType);
      }

      return t.activityType === activityType;
    }).length;
  }

  /**
   * Get quest progress based on transactions in period
   * @param {string} userId - User ID
   * @param {string} activityType - Activity type or 'any'
   * @param {Date} startDate - Period start date
   * @param {Date} endDate - Period end date
   * @returns {Promise<number>} Activity count in period
   */
  static async getQuestProgress(userId, activityType, startDate, endDate) {
    try {
      const query = {
        user: userId,
        type: 'earn',
        createdAt: {
          $gte: startDate,
          $lte: endDate
        }
      };

      // If activityType is 'any', count all activities
      if (activityType !== 'any') {
        query.activityType = activityType;
      } else {
        // Only count wellness activities, not bonuses/achievements
        query.activityType = {
          $in: ['journal', 'breathing', 'assessment', 'chat', 'mood']
        };
      }

      const count = await Transaction.countDocuments(query);
      return count;
    } catch (error) {
      console.error('Error getting quest progress:', error);
      return 0;
    }
  }

  /**
   * Check and update quest progress for user
   * @param {string} userId - User ID
   * @param {string} activityType - Type of activity completed
   * @returns {Promise<Array>} Newly completed quests
   */
  static async checkQuestProgress(userId, activityType) {
    try {
      const now = new Date();

      // Find active quests matching this activity type
      const activeQuests = await Quest.find({
        isActive: true,
        startDate: { $lte: now },
        endDate: { $gte: now },
        $or: [
          { 'requirement.activityType': activityType },
          { 'requirement.activityType': 'any' }
        ]
      });

      const rewards = await UserRewards.findOne({ user: userId });

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      const newlyCompleted = [];

      for (const quest of activeQuests) {
        // Skip if already completed
        const alreadyCompleted = quest.completedBy.some(
          (id) => id.toString() === userId.toString()
        );

        if (alreadyCompleted) {
          continue;
        }

        // Get current progress based on period
        const currentProgress = await this.getQuestProgress(
          userId,
          quest.requirement.activityType,
          quest.startDate,
          quest.endDate
        );

        // Check if requirement is met
        const requirementMet = currentProgress >= quest.requirement.count;

        if (requirementMet) {
          // Mark as completed
          quest.completedBy.push(userId);
          await quest.save();

          // Add to user's completed quests (NOT claimed yet - user must claim manually)
          if (quest.type === 'daily') {
            rewards.dailyQuestsCompleted.push({
              questId: quest._id,
              completedAt: new Date(),
              gemsEarned: quest.gemsReward,
              xpEarned: quest.xpReward,
              claimed: false,  // NOT auto-claimed - prevents double-reward
              claimedAt: null
            });
          } else if (quest.type === 'weekly') {
            rewards.weeklyQuestsCompleted.push({
              questId: quest._id,
              completedAt: new Date(),
              gemsEarned: quest.gemsReward,
              xpEarned: quest.xpReward,
              claimed: false,  // NOT auto-claimed - prevents double-reward
              claimedAt: null
            });
          }

          await rewards.save();

          // Log completion transaction for audit trail (no rewards yet)
          await Transaction.create({
            user: userId,
            type: 'quest_complete',
            currency: 'none',
            gemsAmount: 0,
            xpAmount: 0,
            reason: `Completed quest: ${quest.name} (unclaimed)`,
            activityType: 'quest',
            activityId: quest._id,
            activityModel: 'Quest',
            gemsBalance: rewards.gems,
            xpBalance: rewards.xp,
            levelAfter: rewards.level,
            metadata: {
              questType: quest.type,
              potentialGemsReward: quest.gemsReward,
              potentialXpReward: quest.xpReward,
              status: 'completed_unclaimed'
            }
          });

          // NOTE: Rewards are NOT awarded here - user must claim via claimQuestReward()
          // This prevents the double-reward vulnerability

          newlyCompleted.push({
            ...quest.toObject(),
            gemsEarned: 0, // Not yet claimed
            xpEarned: 0, // Not yet claimed
            completed: true,
            claimed: false
          });

          console.log(
            `✅ User ${userId} completed quest: ${quest.name} (+${quest.gemsReward} gems, +${quest.xpReward} XP)`
          );
        }
      }

      return newlyCompleted;
    } catch (error) {
      console.error('Error checking quest progress:', error);
      throw error;
    }
  }

  /**
   * Claim rewards for a completed quest
   * @param {string} userId - User ID
   * @param {string} questId - Quest ID
   * @returns {Promise<Object>} Claimed rewards
   */
  static async claimQuestReward(userId, questId) {
    try {
      const quest = await Quest.findById(questId);
      const rewards = await UserRewards.findOne({ user: userId });

      if (!quest || !rewards) {
        throw new Error('Quest or user rewards not found');
      }

      // Check if quest is completed
      const completed = quest.completedBy.some(
        (id) => id.toString() === userId.toString()
      );

      if (!completed) {
        throw new Error('Quest not completed yet');
      }

      // Find quest in completed list
      let questEntry;
      let questArray;

      if (quest.type === 'daily') {
        questArray = rewards.dailyQuestsCompleted;
      } else if (quest.type === 'weekly') {
        questArray = rewards.weeklyQuestsCompleted;
      } else {
        throw new Error('Invalid quest type');
      }

      questEntry = questArray.find(
        (q) => q.questId.toString() === questId.toString()
      );

      if (!questEntry) {
        throw new Error('Quest not found in completed list');
      }

      if (questEntry.claimed) {
        throw new Error('Quest rewards already claimed');
      }

      // Apply streak multiplier to quest rewards (consistent with activity rewards)
      const multiplier = rewards.streakMultiplier || 1.0;
      const gemsEarned = Math.floor(quest.gemsReward * multiplier);
      const xpEarned = Math.floor(quest.xpReward * multiplier);

      rewards.gems += gemsEarned;
      rewards.xp += xpEarned;
      rewards.totalGemsEarned += gemsEarned;
      rewards.totalXPEarned += xpEarned;

      // Mark as claimed
      questEntry.claimed = true;
      questEntry.claimedAt = new Date();

      // Check for level up
      const leveledUp = await AchievementService.checkLevelUp(rewards);

      await rewards.save();

      // Log claim transaction (actual reward payout)
      await Transaction.create({
        user: userId,
        type: 'earn',
        currency: 'both',
        gemsAmount: gemsEarned,
        xpAmount: xpEarned,
        reason: `Claimed quest reward: ${quest.name}`,
        activityType: 'quest',
        activityId: quest._id,
        activityModel: 'Quest',
        gemsBalance: rewards.gems,
        xpBalance: rewards.xp,
        levelAfter: rewards.level,
        streakMultiplier: multiplier,
        metadata: {
          questType: quest.type,
          baseGemsReward: quest.gemsReward,
          baseXpReward: quest.xpReward,
          status: 'claimed',
          claimedAt: new Date()
        }
      });

      console.log(
        `🎁 User ${userId} claimed quest: ${quest.name} (+${gemsEarned} gems, +${xpEarned} XP)`
      );

      return {
        quest: quest.toObject(),
        gemsEarned,
        xpEarned,
        leveledUp,
        newLevel: rewards.level,
        totalGems: rewards.gems,
        totalXP: rewards.xp
      };
    } catch (error) {
      console.error('Error claiming quest reward:', error);
      throw error;
    }
  }

  /**
   * Generate daily quests
   * Called by cron job every day at midnight
   */
  static async generateDailyQuests() {
    try {
      console.log('🔄 Generating daily quests...');

      const today = moment().startOf('day');
      const tomorrow = moment().add(1, 'day').startOf('day');

      // Check if quests already exist for today
      const existingQuests = await Quest.find({
        type: 'daily',
        startDate: { $gte: today.toDate(), $lt: tomorrow.toDate() }
      });

      if (existingQuests.length > 0) {
        console.log(`⚠️ Daily quests already exist for today (${existingQuests.length})`);
        return existingQuests;
      }

      // Define quest templates
      const questTemplates = [
        {
          name: 'Breathing Practice',
          description: 'Complete 3 breathing exercises today',
          requirement: { activityType: 'breathing', count: 3 },
          gemsReward: 30,
          xpReward: 50,
          icon: '🫁'
        },
        {
          name: 'Journal Entry',
          description: 'Write 2 journal entries today',
          requirement: { activityType: 'journal', count: 2 },
          gemsReward: 40,
          xpReward: 60,
          icon: '📝'
        },
        {
          name: 'Self Assessment',
          description: 'Complete 1 stress assessment today',
          requirement: { activityType: 'assessment', count: 1 },
          gemsReward: 25,
          xpReward: 40,
          icon: '📊'
        },
        {
          name: 'Mindful Chat',
          description: 'Have 2 chat sessions with Vana today',
          requirement: { activityType: 'chat', count: 2 },
          gemsReward: 35,
          xpReward: 55,
          icon: '💬'
        },
        {
          name: 'Daily Wellness',
          description: 'Complete any 5 wellness activities today',
          requirement: { activityType: 'any', count: 5 },
          gemsReward: 50,
          xpReward: 75,
          icon: '⭐'
        }
      ];

      // Randomly select 3 quests for today
      const selectedQuests = this.shuffleArray(questTemplates).slice(0, 3);

      const createdQuests = [];

      for (const template of selectedQuests) {
        const quest = await Quest.create({
          type: 'daily',
          name: template.name,
          description: template.description,
          requirement: template.requirement,
          gemsReward: template.gemsReward,
          xpReward: template.xpReward,
          icon: template.icon,
          startDate: today.toDate(),
          endDate: tomorrow.toDate(),
          isActive: true
        });

        createdQuests.push(quest);
      }

      console.log(`✅ Generated ${createdQuests.length} daily quests`);

      return createdQuests;
    } catch (error) {
      console.error('Error generating daily quests:', error);
      throw error;
    }
  }

  /**
   * Generate weekly quests
   * Called by cron job every Monday at midnight
   */
  static async generateWeeklyQuests() {
    try {
      console.log('🔄 Generating weekly quests...');

      const weekStart = moment().startOf('week');
      const weekEnd = moment().endOf('week');

      // Check if quests already exist for this week
      const existingQuests = await Quest.find({
        type: 'weekly',
        startDate: { $gte: weekStart.toDate(), $lt: weekEnd.toDate() }
      });

      if (existingQuests.length > 0) {
        console.log(`⚠️ Weekly quests already exist (${existingQuests.length})`);
        return existingQuests;
      }

      // Define weekly quest templates
      const questTemplates = [
        {
          name: 'Weekly Breathing Master',
          description: 'Complete 15 breathing exercises this week',
          requirement: { activityType: 'breathing', count: 15 },
          gemsReward: 150,
          xpReward: 250,
          icon: '🫁'
        },
        {
          name: 'Journal Streak',
          description: 'Write 10 journal entries this week',
          requirement: { activityType: 'journal', count: 10 },
          gemsReward: 200,
          xpReward: 300,
          icon: '📝'
        },
        {
          name: 'Weekly Assessment',
          description: 'Complete 5 assessments this week',
          requirement: { activityType: 'assessment', count: 5 },
          gemsReward: 125,
          xpReward: 200,
          icon: '📊'
        },
        {
          name: 'Chat Champion',
          description: 'Have 12 chat sessions with Vana this week',
          requirement: { activityType: 'chat', count: 12 },
          gemsReward: 175,
          xpReward: 275,
          icon: '💬'
        },
        {
          name: 'Wellness Warrior',
          description: 'Complete 25 wellness activities this week',
          requirement: { activityType: 'any', count: 25 },
          gemsReward: 250,
          xpReward: 400,
          icon: '⭐'
        }
      ];

      // Select 4 quests for the week
      const selectedQuests = this.shuffleArray(questTemplates).slice(0, 4);

      const createdQuests = [];

      for (const template of selectedQuests) {
        const quest = await Quest.create({
          type: 'weekly',
          name: template.name,
          description: template.description,
          requirement: template.requirement,
          gemsReward: template.gemsReward,
          xpReward: template.xpReward,
          icon: template.icon,
          startDate: weekStart.toDate(),
          endDate: weekEnd.toDate(),
          isActive: true
        });

        createdQuests.push(quest);
      }

      console.log(`✅ Generated ${createdQuests.length} weekly quests`);

      return createdQuests;
    } catch (error) {
      console.error('Error generating weekly quests:', error);
      throw error;
    }
  }

  /**
   * Clean up expired quests
   * Called by cron job daily
   */
  static async cleanupExpiredQuests() {
    try {
      console.log('🔄 Cleaning up expired quests...');

      const now = new Date();

      // Mark expired quests as inactive
      const result = await Quest.updateMany(
        {
          endDate: { $lt: now },
          isActive: true
        },
        {
          $set: { isActive: false }
        }
      );

      console.log(`✅ Cleaned up ${result.modifiedCount} expired quests`);

      return {
        cleanedCount: result.modifiedCount
      };
    } catch (error) {
      console.error('Error cleaning up expired quests:', error);
      throw error;
    }
  }

  /**
   * Create a special limited-time quest
   * @param {Object} questData - Quest configuration
   * @returns {Promise<Object>} Created quest
   */
  static async createSpecialQuest(questData) {
    try {
      const {
        name,
        description,
        requirement,
        gemsReward,
        xpReward,
        icon,
        startDate,
        endDate
      } = questData;

      const quest = await Quest.create({
        type: 'special',
        name,
        description,
        requirement,
        gemsReward,
        xpReward,
        icon,
        startDate: startDate || new Date(),
        endDate,
        isActive: true
      });

      console.log(`✨ Created special quest: ${name}`);

      return quest;
    } catch (error) {
      console.error('Error creating special quest:', error);
      throw error;
    }
  }

  /**
   * Get quest statistics
   */
  static async getQuestStatistics() {
    try {
      const totalQuests = await Quest.countDocuments();
      const activeQuests = await Quest.countDocuments({ isActive: true });

      // Quest completion stats
      const completionStats = await Quest.aggregate([
        {
          $match: { isActive: false } // Only completed quests
        },
        {
          $project: {
            type: 1,
            completionCount: { $size: '$completedBy' }
          }
        },
        {
          $group: {
            _id: '$type',
            totalQuests: { $sum: 1 },
            avgCompletions: { $avg: '$completionCount' },
            totalCompletions: { $sum: '$completionCount' }
          }
        }
      ]);

      // Most completed quests
      const topQuests = await Quest.find()
        .sort({ completedBy: -1 })
        .limit(10)
        .select('title type completedBy gemsReward xpReward');

      return {
        totalQuests,
        activeQuests,
        completionStats,
        topQuests: topQuests.map((q) => ({
          ...q.toObject(),
          completionCount: q.completedBy.length
        }))
      };
    } catch (error) {
      console.error('Error getting quest statistics:', error);
      throw error;
    }
  }

  /**
   * Get user's quest completion history
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Quest history
   */
  static async getUserQuestHistory(userId) {
    try {
      const rewards = await UserRewards.findOne({ user: userId });

      if (!rewards) {
        throw new Error('User rewards not found');
      }

      // Get daily quest history
      const dailyHistory = await Promise.all(
        rewards.dailyQuestsCompleted.map(async (q) => {
          const quest = await Quest.findById(q.questId).lean();
          return {
            ...quest,
            completedAt: q.completedAt,
            claimedAt: q.claimedAt,
            claimed: q.claimed,
            gemsEarned: q.gemsEarned,
            xpEarned: q.xpEarned
          };
        })
      );

      // Get weekly quest history
      const weeklyHistory = await Promise.all(
        rewards.weeklyQuestsCompleted.map(async (q) => {
          const quest = await Quest.findById(q.questId).lean();
          return {
            ...quest,
            completedAt: q.completedAt,
            claimedAt: q.claimedAt,
            claimed: q.claimed,
            gemsEarned: q.gemsEarned,
            xpEarned: q.xpEarned
          };
        })
      );

      // Calculate totals
      const totalDailyCompleted = dailyHistory.length;
      const totalWeeklyCompleted = weeklyHistory.length;
      const totalGemsFromQuests =
        dailyHistory.reduce((sum, q) => sum + (q.gemsEarned || 0), 0) +
        weeklyHistory.reduce((sum, q) => sum + (q.gemsEarned || 0), 0);

      return {
        daily: {
          history: dailyHistory,
          totalCompleted: totalDailyCompleted
        },
        weekly: {
          history: weeklyHistory,
          totalCompleted: totalWeeklyCompleted
        },
        totalGemsFromQuests,
        totalQuestsCompleted: totalDailyCompleted + totalWeeklyCompleted
      };
    } catch (error) {
      console.error('Error getting user quest history:', error);
      throw error;
    }
  }

  /**
   * Utility: Shuffle array (Fisher-Yates algorithm)
   */
  static shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }
}

export default QuestService;
