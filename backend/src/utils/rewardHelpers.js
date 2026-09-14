import UserRewards from '../models/UserRewards.js';
import Transaction from '../models/Transaction.js';
import StreakService from '../services/streakService.js';
import AchievementService from '../services/achievementService.js';
import QuestService from '../services/questService.js';
import logger from '../config/logger.js';

/**
 * Reward Configuration
 * Define base rewards for each MANUALLY COMPLETABLE activity type
 * Note: exercise, sleep, study, social are auto-tracked by sensors, not manually completed
 */
const REWARD_CONFIG = {
  journal: {
    baseGems: 40,
    baseXP: 60
  },
  breathing: {
    baseGems: 30,
    baseXP: 50
  },
  mindfulness: {
    baseGems: 30,
    baseXP: 50
  },
  assessment: {
    baseGems: 25,
    baseXP: 40
  },
  chat: {
    baseGems: 35,
    baseXP: 55
  },
  mood: {
    baseGems: 20,
    baseXP: 30
  },
  goal: {
    baseGems: 5,
    baseXP: 10
  }
};

/**
 * Award rewards for completing an activity
 * Centralized function to handle all reward logic
 *
 * @param {string} userId - User ID
 * @param {string} activityType - Type of activity ('journal', 'breathing', 'assessment', 'chat', 'mood')
 * @param {string} activityId - ID of the completed activity
 * @param {Object} options - Additional options
 * @param {number} options.customGems - Override base gems
 * @param {number} options.customXP - Override base XP
 * @returns {Promise<Object>} Reward summary
 */
export const awardActivityReward = async (
  userId,
  activityType,
  activityId,
  options = {}
) => {
  try {
    // Check daily limit FIRST to prevent abuse
    const withinLimit = await checkDailyLimit(userId, activityType);
    if (!withinLimit) {
      const limitMessages = {
        breathing: 'You have already earned rewards for breathing exercises today. Come back tomorrow!',
        mood: 'You can log your mood again in a few hours. Mood rewards are available twice per day (every 12 hours).',
        journal: 'You have already earned rewards for journaling today. Come back tomorrow!',
        chat: 'You have already earned rewards for chatting today. Come back tomorrow!',
        assessment: 'You have completed the maximum number of assessments for today. Come back tomorrow!'
      };

      const message = limitMessages[activityType] || `Daily limit reached for ${activityType} activities`;
      throw new Error(message);
    }

    // Get or create UserRewards
    let rewards = await UserRewards.findOne({ user: userId });

    if (!rewards) {
      rewards = await UserRewards.create({ user: userId });
      logger.info(`Created UserRewards for user: ${userId}`);
    }

    // Update streak FIRST (ensures multiplier is current)
    const streakInfo = await StreakService.updateStreak(userId);

    // Refresh rewards to get updated streak multiplier
    rewards = await UserRewards.findOne({ user: userId });

    // Get base rewards or custom values
    const config = REWARD_CONFIG[activityType];
    if (!config && !options.customGems && !options.customXP) {
      throw new Error(`Unknown activity type: ${activityType}`);
    }

    const baseGems = options.customGems ?? config.baseGems;
    const baseXP = options.customXP ?? config.baseXP;

    // Get streak multiplier
    const multiplier = rewards.streakMultiplier;

    // Calculate final rewards with multiplier
    const gemsEarned = Math.floor(baseGems * multiplier);
    const xpEarned = Math.floor(baseXP * multiplier);

    // Build atomic update object
    const activityCounterMap = {
      journal: 'journalEntries',
      breathing: 'breathingExercises',
      assessment: 'assessmentsCompleted',
      chat: 'chatSessions',
      mood: 'moodLogs',
      goal: 'goalsCompleted'
    };

    const counterField = activityCounterMap[activityType];
    const updateFields = {
      $inc: {
        activitiesCompleted: 1,
        gems: gemsEarned,
        xp: xpEarned,
        totalGemsEarned: gemsEarned,
        totalXPEarned: xpEarned
      }
    };

    if (counterField) {
      updateFields.$inc[counterField] = 1;
    }

    // Use atomic update to prevent race conditions
    rewards = await UserRewards.findOneAndUpdate(
      { user: userId },
      updateFields,
      { new: true } // Return updated document
    );

    // Check for level up (modifies rewards object)
    const leveledUp = await AchievementService.checkLevelUp(rewards);

    // IMPORTANT: Save level-up changes to DB
    if (leveledUp) {
      await rewards.save();
      // Reload to ensure we have the saved state
      rewards = await UserRewards.findOne({ user: userId });
    }

    // Check for achievements BEFORE logging transaction
    // (achievements may award additional gems/XP)
    const newAchievements = await AchievementService.checkActivityAchievements(
      userId,
      activityType
    );

    // Reload rewards to get state after achievements
    rewards = await UserRewards.findOne({ user: userId });

    // Log transaction FIRST (before quest check, so quest can count this transaction)
    const activityModelMap = {
      journal: 'Journal',
      breathing: 'BreathingExercise',
      mindfulness: 'Activity',
      assessment: 'StressAssessment',
      chat: 'ChatSession',
      mood: 'MoodLog'
    };

    await Transaction.create({
      user: userId,
      type: 'earn',
      currency: 'both',
      gemsAmount: gemsEarned,
      xpAmount: xpEarned,
      reason: `Completed ${activityType} activity`,
      activityType,
      activityId,
      activityModel: activityModelMap[activityType] || 'Activity',
      streakMultiplier: multiplier,
      gemsBalance: rewards.gems, // Now includes achievement rewards
      xpBalance: rewards.xp, // Now includes achievement rewards
      levelAfter: rewards.level
    });

    // Check for quest progress AFTER logging transaction
    // (so the transaction count includes the current activity)
    const completedQuests = await QuestService.checkQuestProgress(
      userId,
      activityType
    );

    // Reload rewards to get FINAL state after quests
    rewards = await UserRewards.findOne({ user: userId });

    logger.info(
      `Rewarded user ${userId}: +${gemsEarned} gems, +${xpEarned} XP (${multiplier}x multiplier) for ${activityType}`
    );

    // Calculate level-up bonus if user leveled up
    let levelUpBonus = 0;
    if (leveledUp) {
      levelUpBonus = AchievementService.getLevelUpBonus(rewards.level);
    }

    // Calculate streak bonus (extra rewards from multiplier)
    const streakBonus = multiplier > 1
      ? Math.floor((gemsEarned + xpEarned) * (multiplier - 1))
      : 0;

    return {
      success: true,
      gemsEarned,
      xpEarned,
      multiplier,
      leveledUp,
      levelUpBonus,
      newLevel: rewards.level,
      newTier: rewards.tier,
      totalGems: rewards.gems,
      totalXP: rewards.xp,
      streakBonus,
      newAchievements,
      completedQuests,
      streakInfo: {
        currentStreak: rewards.currentStreak,
        streakMultiplier: multiplier,
        message: streakInfo.message
      }
    };
  } catch (error) {
    logger.error(`Error awarding activity reward: ${error.message}`);
    throw error;
  }
};

/**
 * Check daily activity limits (anti-abuse)
 * Prevents users from farming gems by doing the same activity repeatedly
 *
 * Limits:
 * - Breathing: 1 per day (one reward only)
 * - Mood: 2 per day (every 12 hours)
 * - Journal: 1 per day (one reward only)
 * - Chat: 1 per day (one reward only)
 * - Assessment: 5 per day (reasonable for tracking throughout day)
 *
 * @param {string} userId - User ID
 * @param {string} activityType - Activity type
 * @returns {Promise<boolean>} True if limit not reached
 */
export const checkDailyLimit = async (userId, activityType) => {
  const limits = {
    journal: 1,      // Once per day
    breathing: 1,    // Once per day
    mindfulness: 4,  // Up to 4 mindfulness sessions per day
    assessment: 5,   // Up to 5 times per day (mental health tracking)
    chat: 1,         // Once per day
    mood: 2          // Twice per day (every 12 hours)
  };

  const limit = limits[activityType];
  if (!limit) return true; // No limit for this activity

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // IMPORTANT: Only count 'earn' type activity transactions
  // Exclude quest completions, achievements, bonuses, etc.
  const count = await Transaction.countDocuments({
    user: userId,
    type: 'earn', // ← CRITICAL: Only count earned activity rewards
    activityType,
    createdAt: { $gte: today }
  });

  // Special handling for mood: check 12-hour cooldown if limit is 2
  if (activityType === 'mood' && count > 0) {
    const lastTransaction = await Transaction.findOne({
      user: userId,
      type: 'earn',
      activityType: 'mood',
      createdAt: { $gte: today }
    }).sort({ createdAt: -1 });

    if (lastTransaction) {
      const hoursSinceLastMood = (Date.now() - lastTransaction.createdAt.getTime()) / (1000 * 60 * 60);

      // If less than 12 hours since last mood log, deny reward
      if (hoursSinceLastMood < 12) {
        return false;
      }
    }
  }

  return count < limit;
};

export default {
  awardActivityReward,
  checkDailyLimit,
  REWARD_CONFIG
};
