import UserRewards from '../models/UserRewards.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import StreakService from '../services/streakService.js';
import AchievementService from '../services/achievementService.js';
import LeaderboardService from '../services/leaderboardService.js';
import QuestService from '../services/questService.js';

/**
 * RewardsController - Handles all reward-related API endpoints
 */

/**
 * @desc    Get user's complete reward profile
 * @route   GET /api/rewards/profile
 * @access  Private
 */
export const getRewardProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    let rewards = await UserRewards.findOne({ user: userId }).populate(
      'achievements.achievementId'
    );

    // Create rewards profile if doesn't exist
    if (!rewards) {
      rewards = await UserRewards.create({ user: userId });
    }

    // Update streak on profile access
    await StreakService.updateStreak(userId);

    // Refresh rewards after streak update
    rewards = await UserRewards.findOne({ user: userId }).populate(
      'achievements.achievementId'
    );

    res.status(200).json({
      success: true,
      data: {
        gems: rewards.gems,
        xp: rewards.xp,
        level: rewards.level,
        tier: rewards.tier,
        xpForNextLevel: rewards.xpForNextLevel,
        xpProgress: Math.round(rewards.xpProgress), // Use virtual - already calculates correctly
        currentStreak: rewards.currentStreak,
        longestStreak: rewards.longestStreak,
        streakMultiplier: rewards.streakMultiplier,
        lastLoginDate: rewards.lastLoginDate,
        totalGemsEarned: rewards.totalGemsEarned,
        totalGemsSpent: rewards.totalGemsSpent,
        totalXPEarned: rewards.totalXPEarned,
        achievements: rewards.achievements,
        journalEntries: rewards.journalEntries,
        breathingExercises: rewards.breathingExercises,
        assessmentsCompleted: rewards.assessmentsCompleted,
        chatSessions: rewards.chatSessions,
        moodLogs: rewards.moodLogs
      }
    });
  } catch (error) {
    console.error('Error getting reward profile:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get reward profile',
      error: error.message
    });
  }
};

/**
 * @desc    Award gems and XP for activity completion
 * @route   POST /api/rewards/award
 * @access  Private (Internal - called by other controllers)
 */
export const awardActivityReward = async (req, res) => {
  try {
    const userId = req.user._id;
    const { activityType, activityId, baseGems, baseXP } = req.body;

    // Input validation
    if (!activityType || !activityId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: activityType and activityId are required'
      });
    }

    if (baseGems === undefined || baseXP === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: baseGems and baseXP are required'
      });
    }

    if (baseGems < 0 || baseXP < 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid values: baseGems and baseXP must be non-negative'
      });
    }

    if (baseGems > 1000 || baseXP > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Invalid values: baseGems and baseXP must not exceed 1000'
      });
    }

    const validActivityTypes = ['journal', 'breathing', 'assessment', 'chat', 'mood', 'mindfulness', 'goal'];
    if (!validActivityTypes.includes(activityType)) {
      return res.status(400).json({
        success: false,
        message: `Invalid activityType: must be one of ${validActivityTypes.join(', ')}`
      });
    }

    // USE CENTRALIZED REWARD SYSTEM - ensures consistency across all reward paths
    const { awardActivityReward: awardReward } = await import('../utils/rewardHelpers.js');

    const result = await awardReward(
      userId,
      activityType,
      activityId,
      { customGems: baseGems, customXP: baseXP }
    );

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Error awarding activity reward:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to award activity reward',
      error: error.message
    });
  }
};

/**
 * @desc    Get user's achievements with progress
 * @route   GET /api/rewards/achievements
 * @access  Private
 */
export const getAchievements = async (req, res) => {
  try {
    const userId = req.user._id;

    const progress = await AchievementService.getUserAchievementProgress(userId);
    const recommended = await AchievementService.getRecommendedAchievements(
      userId,
      5
    );
    const unviewed = await AchievementService.getUnviewedAchievements(userId);

    res.status(200).json({
      success: true,
      data: {
        progress,
        recommended,
        unviewed
      }
    });
  } catch (error) {
    console.error('Error getting achievements:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get achievements',
      error: error.message
    });
  }
};

/**
 * @desc    Mark achievements as viewed
 * @route   POST /api/rewards/achievements/viewed
 * @access  Private
 */
export const markAchievementsViewed = async (req, res) => {
  try {
    const userId = req.user._id;
    const { achievementIds } = req.body;

    await AchievementService.markAchievementsViewed(userId, achievementIds);

    res.status(200).json({
      success: true,
      message: 'Achievements marked as viewed'
    });
  } catch (error) {
    console.error('Error marking achievements viewed:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark achievements viewed',
      error: error.message
    });
  }
};

/**
 * @desc    Get leaderboard
 * @route   GET /api/rewards/leaderboard/:type/:period
 * @access  Private
 */
export const getLeaderboard = async (req, res) => {
  try {
    const userId = req.user._id;
    const { type, period } = req.params;

    // Get leaderboard data
    const leaderboard = await LeaderboardService.getLeaderboard(
      userId,
      type,
      period
    );

    res.status(200).json({
      success: true,
      data: leaderboard
    });
  } catch (error) {
    console.error('Error getting leaderboard:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get leaderboard',
      error: error.message
    });
  }
};

/**
 * @desc    Get user's ranks across all leaderboards
 * @route   GET /api/rewards/ranks
 * @access  Private
 */
export const getUserRanks = async (req, res) => {
  try {
    const userId = req.user._id;

    const ranks = await LeaderboardService.getUserRanks(userId);

    res.status(200).json({
      success: true,
      data: ranks
    });
  } catch (error) {
    console.error('Error getting user ranks:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user ranks',
      error: error.message
    });
  }
};

/**
 * @desc    Get active quests
 * @route   GET /api/rewards/quests
 * @access  Private
 */
export const getQuests = async (req, res) => {
  try {
    const userId = req.user._id;
    const { type = 'all' } = req.query;

    const quests = await QuestService.getActiveQuests(userId, type);

    res.status(200).json({
      success: true,
      data: quests
    });
  } catch (error) {
    console.error('Error getting quests:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get quests',
      error: error.message
    });
  }
};

/**
 * @desc    Claim quest reward
 * @route   POST /api/rewards/quests/:questId/claim
 * @access  Private
 */
export const claimQuestReward = async (req, res) => {
  try {
    const userId = req.user._id;
    const { questId } = req.params;

    const result = await QuestService.claimQuestReward(userId, questId);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Error claiming quest reward:', error);
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * @desc    Get transaction history
 * @route   GET /api/rewards/transactions
 * @access  Private
 */
export const getTransactions = async (req, res) => {
  try {
    const userId = req.user._id;
    const { limit = 50, skip = 0 } = req.query;

    const transactions = await Transaction.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const total = await Transaction.countDocuments({ user: userId });

    res.status(200).json({
      success: true,
      data: {
        transactions,
        total,
        hasMore: total > parseInt(skip) + transactions.length
      }
    });
  } catch (error) {
    console.error('Error getting transactions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transactions',
      error: error.message
    });
  }
};

/**
 * @desc    Get activity history (earned rewards from activities)
 * @route   GET /api/rewards/activity-history
 * @access  Private
 */
export const getActivityHistory = async (req, res) => {
  try {
    const userId = req.user._id;
    const { activityType, limit = 100, skip = 0 } = req.query;

    // Build query - only get 'earn' type transactions
    const query = {
      user: userId,
      type: 'earn',
      activityType: { $exists: true }
    };

    // Filter by activity type if specified
    if (activityType && activityType !== 'all') {
      query.activityType = activityType;
    }

    // Fetch activity transactions
    const transactions = await Transaction.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip));

    const total = await Transaction.countDocuments(query);

    // Format activities for frontend
    const activities = transactions.map(t => ({
      _id: t._id,
      activityType: t.activityType,
      activityId: t.activityId,
      timestamp: t.createdAt,
      gemsAwarded: t.gemsAmount,
      xpAwarded: t.xpAmount,
      bonusMultiplier: t.streakMultiplier,
      streakBonus: t.streakMultiplier > 1 ? Math.floor((t.gemsAmount + t.xpAmount) * (t.streakMultiplier - 1)) : 0,
      leveledUp: t.levelAfter > (t.levelBefore || 0),
      newLevel: t.levelAfter,
      // Note: achievements are tracked separately, would need to join if needed
      achievements: []
    }));

    res.status(200).json({
      success: true,
      data: {
        activities,
        total,
        hasMore: total > parseInt(skip) + activities.length
      }
    });
  } catch (error) {
    console.error('Error getting activity history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get activity history',
      error: error.message
    });
  }
};

/**
 * @desc    Update privacy settings
 * @route   PUT /api/rewards/privacy
 * @access  Private
 */
export const updatePrivacySettings = async (req, res) => {
  try {
    const userId = req.user._id;
    const { showOnLeaderboard, allowFriendRequests } = req.body;

    const user = await User.findById(userId);

    if (showOnLeaderboard !== undefined) {
      user.showOnLeaderboard = showOnLeaderboard;
    }

    if (allowFriendRequests !== undefined) {
      user.allowFriendRequests = allowFriendRequests;
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Privacy settings updated',
      data: {
        showOnLeaderboard: user.showOnLeaderboard,
        allowFriendRequests: user.allowFriendRequests
      }
    });
  } catch (error) {
    console.error('Error updating privacy settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update privacy settings',
      error: error.message
    });
  }
};

/**
 * @desc    Get today's completed activities
 * @route   GET /api/rewards/today-completed
 * @access  Private
 */
export const getTodayCompletedActivities = async (req, res) => {
  try {
    const userId = req.user._id;

    // Get start of today
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    // Get all transactions for today
    const todayTransactions = await Transaction.find({
      user: userId,
      type: 'earn',
      activityType: { $exists: true },
      createdAt: { $gte: startOfToday }
    });

    // Get unique activity types completed today
    const completedToday = {
      mood: todayTransactions.some(t => t.activityType === 'mood'),
      breathing: todayTransactions.some(t => t.activityType === 'breathing'),
      journal: todayTransactions.some(t => t.activityType === 'journal'),
      chat: todayTransactions.some(t => t.activityType === 'chat'),
      assessment: todayTransactions.some(t => t.activityType === 'assessment')
    };

    res.status(200).json({
      success: true,
      data: completedToday
    });
  } catch (error) {
    console.error('Error getting today completed activities:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get today completed activities',
      error: error.message
    });
  }
};

/**
 * Helper function to get activity model name
 * MUST match activityModelMap in rewardHelpers.js
 * Only includes manually completable activities (not auto-tracked ones like sleep, exercise)
 */
const getActivityModel = (activityType) => {
  const modelMap = {
    journal: 'Journal',
    breathing: 'BreathingExercise',
    mindfulness: 'Activity',
    assessment: 'StressAssessment',
    chat: 'ChatSession',
    mood: 'MoodLog'
  };

  return modelMap[activityType] || 'Activity';
};

export default {
  getRewardProfile,
  awardActivityReward,
  getAchievements,
  markAchievementsViewed,
  getLeaderboard,
  getUserRanks,
  getQuests,
  claimQuestReward,
  getTransactions,
  getActivityHistory,
  updatePrivacySettings,
  getTodayCompletedActivities
};
