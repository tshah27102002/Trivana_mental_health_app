import mongoose from 'mongoose';
import asyncHandler from '../utils/asyncHandler.js';
import Activity from '../models/Activity.js';
import Achievement from '../models/Achievement.js';
import WellnessMetric from '../models/DashboardAnalytics.js';
import logger from '../config/logger.js';
import { awardActivityReward } from '../utils/rewardHelpers.js';

// @desc    Get daily activities for user
// @route   GET /api/activities/daily
// @access  Private
export const getDailyActivities = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { date = new Date() } = req.query;
  
  const targetDate = new Date(date);
  
  try {
    // Get existing activities for the day
    let activities = await Activity.getDailyActivities(userId, targetDate);
    
    // If no activities exist, generate them
    if (activities.length === 0) {
      activities = await Activity.generateDailyActivities(userId);
    }
    
    res.status(200).json({
      success: true,
      data: {
        activities,
        date: targetDate,
        totalCount: activities.length,
        completedCount: activities.filter(a => a.completed).length
      }
    });
  } catch (error) {
    logger.error(`Get daily activities error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve daily activities'
    });
  }
});

// @desc    Complete an activity
// @route   PUT /api/activities/:activityId/complete
// @access  Private
export const completeActivity = asyncHandler(async (req, res) => {
  const { activityId } = req.params;
  const userId = req.user._id;
  const { actualDuration, data, engagement } = req.body;
  
  try {
    const activity = await Activity.findOne({
      _id: activityId,
      user: userId
    });
    
    if (!activity) {
      return res.status(404).json({
        success: false,
        message: 'Activity not found'
      });
    }
    
    if (activity.completed) {
      return res.status(400).json({
        success: false,
        message: 'Activity already completed'
      });
    }
    
    // Mark activity as completed
    await activity.markCompleted({
      actualDuration,
      data,
      engagement
    });

    // Update daily metrics
    try {
      await WellnessMetric.generateDailyMetrics(userId);
    } catch (metricsError) {
      logger.warn(`Daily metrics generation failed: ${metricsError.message}`);
    }

    // Award rewards for activity completion
    let rewardData = null;
    try {
      rewardData = await awardActivityReward(
        userId,
        activity.type,  // 'breathing', 'mindfulness', etc.
        activity._id
      );
      logger.info(
        `Awarded rewards for ${activity.type} activity: +${rewardData.gemsEarned} gems, +${rewardData.xpEarned} XP`
      );
    } catch (rewardError) {
      logger.warn(
        `Failed to award rewards for activity ${activityId}: ${rewardError.message}`
      );
      // Don't fail the request if rewards fail
    }

    // Log completion
    logger.info(`Activity completed - User: ${userId}, Activity: ${activityId}, Type: ${activity.type}`);

    res.status(200).json({
      success: true,
      message: 'Activity completed successfully',
      data: {
        activity,
        rewards: rewardData
          ? {
              gemsEarned: rewardData.gemsEarned,
              xpEarned: rewardData.xpEarned,
              multiplier: rewardData.multiplier,
              leveledUp: rewardData.leveledUp,
              levelUpBonus: rewardData.levelUpBonus,
              newLevel: rewardData.newLevel,
              newTier: rewardData.newTier,
              totalGems: rewardData.totalGems,
              totalXP: rewardData.totalXP,
              streakBonus: rewardData.streakBonus,
              newAchievements: rewardData.newAchievements,
              completedQuests: rewardData.completedQuests,
              streakInfo: rewardData.streakInfo
            }
          : null
      }
    });
  } catch (error) {
    logger.error(`Complete activity error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to complete activity'
    });
  }
});

// @desc    Record mood
// @route   POST /api/activities/mood
// @access  Private
export const recordMood = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { mood, notes, timestamp = new Date() } = req.body;

  if (!mood || mood < 1 || mood > 5) {
    return res.status(400).json({
      success: false,
      message: 'Mood value must be between 1 and 5'
    });
  }
  
  try {
    // Create or find today's mood activity
    const today = new Date(timestamp);
    today.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(today);
    endOfDay.setHours(23, 59, 59, 999);
    
    let moodActivity = await Activity.findOne({
      user: userId,
      type: 'mood',
      scheduledFor: { $gte: today, $lte: endOfDay }
    });
    
    if (!moodActivity) {
      // Create new mood activity
      moodActivity = await Activity.create({
        user: userId,
        type: 'mood',
        title: 'Daily Mood Check-in',
        description: 'Track how you\'re feeling',
        points: 50,
        scheduledFor: today,
        data: {
          moodValue: mood,
          moodNotes: notes
        }
      });
    } else {
      // Update existing mood activity
      moodActivity.data = {
        ...moodActivity.data,
        moodValue: mood,
        moodNotes: notes
      };
      await moodActivity.save();
    }
    
    // Use atomic update to prevent race condition
    // Only updates if completed is false, prevents double-rewarding
    const updateResult = await Activity.findOneAndUpdate(
      { _id: moodActivity._id, completed: false },
      {
        $set: {
          completed: true,
          completedAt: new Date()
        }
      },
      { new: true }
    );

    const wasNewlyCompleted = updateResult !== null;

    // Update daily metrics (with error handling)
    try {
      await WellnessMetric.generateDailyMetrics(userId);
    } catch (metricsError) {
      logger.warn(`Daily metrics generation failed: ${metricsError.message}`);
    }

    // Award rewards for mood logging (only if newly completed)
    let rewardData = null;
    if (wasNewlyCompleted) {
      try {
        rewardData = await awardActivityReward(
          userId,
          'mood',
          moodActivity._id
        );
        logger.info(
          `Awarded rewards for mood log: +${rewardData.gemsEarned} gems, +${rewardData.xpEarned} XP`
        );
      } catch (rewardError) {
        logger.error(
          `Failed to award rewards for mood log ${moodActivity._id}: ${rewardError.message}`
        );
        // Return error response if daily limit reached or other reward issues
        return res.status(400).json({
          success: false,
          message: rewardError.message || 'Failed to award rewards for mood logging'
        });
      }
    }

    res.status(200).json({
      success: true,
      message: 'Mood recorded successfully',
      data: {
        moodActivity,
        mood,
        notes,
        rewards: rewardData
          ? {
              gemsEarned: rewardData.gemsEarned,
              xpEarned: rewardData.xpEarned,
              multiplier: rewardData.multiplier,
              leveledUp: rewardData.leveledUp,
              levelUpBonus: rewardData.levelUpBonus,
              newLevel: rewardData.newLevel,
              newTier: rewardData.newTier,
              totalGems: rewardData.totalGems,
              totalXP: rewardData.totalXP,
              streakBonus: rewardData.streakBonus,
              newAchievements: rewardData.newAchievements,
              completedQuests: rewardData.completedQuests,
              streakInfo: rewardData.streakInfo
            }
          : null
      }
    });
  } catch (error) {
    logger.error(`Record mood error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to record mood'
    });
  }
});

// @desc    Get user achievements
// @route   GET /api/activities/achievements
// @access  Private
export const getAchievements = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { category, unlocked } = req.query;

  try {
    // Get all achievements from database
    const allAchievements = await Achievement.find({ isActive: true });

    // Return simplified achievement data
    // Note: Full achievement system is handled by /api/rewards/achievements endpoint
    const achievementsData = allAchievements.map(achievement => ({
      _id: achievement._id,
      name: achievement.name,
      description: achievement.description,
      category: achievement.category,
      gemsReward: achievement.gemsReward,
      xpReward: achievement.xpReward,
      icon: achievement.icon,
      isUnlocked: false, // Default to false, actual status is in rewards system
      progress: 0
    }));

    // Calculate stats
    const stats = {
      total: achievementsData.length,
      unlocked: 0,
      inProgress: 0,
      locked: achievementsData.length
    };

    res.status(200).json({
      success: true,
      data: {
        achievements: achievementsData,
        stats
      }
    });
  } catch (error) {
    logger.error(`Get achievements error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve achievements'
    });
  }
});

// @desc    Create custom activity
// @route   POST /api/activities/custom
// @access  Private
export const createCustomActivity = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const {
    type,
    title,
    description,
    estimatedDuration,
    points,
    scheduledFor,
    data
  } = req.body;
  
  try {
    const activity = await Activity.create({
      user: userId,
      type,
      title,
      description,
      estimatedDuration,
      points: points || 25, // Default points for custom activities
      scheduledFor: scheduledFor || new Date(),
      data,
      source: 'user_created'
    });
    
    logger.info(`Custom activity created - User: ${userId}, Activity: ${activity._id}`);
    
    res.status(201).json({
      success: true,
      message: 'Custom activity created successfully',
      data: {
        activity
      }
    });
  } catch (error) {
    logger.error(`Create custom activity error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to create custom activity'
    });
  }
});

// @desc    Get activity statistics
// @route   GET /api/activities/stats
// @access  Private
export const getActivityStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { period = 'week' } = req.query; // week, month, all
  
  try {
    const dateFilter = {};
    const now = new Date();
    
    switch (period) {
      case 'week':
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - 7);
        dateFilter.completedAt = { $gte: weekStart };
        break;
        
      case 'month':
        const monthStart = new Date(now);
        monthStart.setDate(now.getDate() - 30);
        dateFilter.completedAt = { $gte: monthStart };
        break;
        
      default:
        // All time - no filter
        break;
    }
    
    // Get completed activities for the period
    const activities = await Activity.find({
      user: userId,
      completed: true,
      ...dateFilter
    });
    
    // Calculate statistics
    const stats = {
      totalCompleted: activities.length,
      totalPoints: activities.reduce((sum, a) => sum + (a.points || 0), 0),
      averageDuration: activities.length > 0 
        ? activities.reduce((sum, a) => sum + (a.actualDuration || 0), 0) / activities.length 
        : 0,
      
      // Type breakdown
      byType: activities.reduce((acc, activity) => {
        acc[activity.type] = (acc[activity.type] || 0) + 1;
        return acc;
      }, {}),
      
      // Category breakdown
      byCategory: activities.reduce((acc, activity) => {
        acc[activity.category] = (acc[activity.category] || 0) + 1;
        return acc;
      }, {}),
      
      // Completion rate (last 7 days)
      recentCompletionRate: await calculateRecentCompletionRate(userId),
      
      // Current streak
      currentStreak: await Activity.getCompletionStreak(userId)
    };
    
    res.status(200).json({
      success: true,
      data: {
        stats,
        period
      }
    });
  } catch (error) {
    logger.error(`Get activity stats error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve activity statistics'
    });
  }
});

// @desc    Get weekly activity breakdown
// @route   GET /api/activities/weekly
// @access  Private
export const getWeeklyBreakdown = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { startDate } = req.query;
  
  try {
    const weeklyStats = await Activity.getWeeklyStats(userId, startDate ? new Date(startDate) : new Date());
    
    res.status(200).json({
      success: true,
      data: {
        weeklyStats
      }
    });
  } catch (error) {
    logger.error(`Get weekly breakdown error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve weekly breakdown'
    });
  }
});

// @desc    Mark achievement as viewed
// @route   PUT /api/activities/achievements/:achievementId/view
// @access  Private
export const markAchievementViewed = asyncHandler(async (req, res) => {
  const { achievementId } = req.params;
  const userId = req.user._id;
  
  try {
    const userAchievement = await UserAchievement.findOneAndUpdate(
      { user: userId, achievement: achievementId },
      { 
        isViewed: true, 
        viewedAt: new Date() 
      },
      { new: true }
    ).populate('achievement');
    
    if (!userAchievement) {
      return res.status(404).json({
        success: false,
        message: 'Achievement not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Achievement marked as viewed',
      data: {
        userAchievement
      }
    });
  } catch (error) {
    logger.error(`Mark achievement viewed error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to mark achievement as viewed'
    });
  }
});

// @desc    Get activity recommendations
// @route   GET /api/activities/recommendations
// @access  Private
export const getActivityRecommendations = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  
  try {
    const user = await mongoose.model('User').findById(userId);
    const recentMetrics = await WellnessMetric.findOne({
      user: userId
    }).sort({ date: -1 });
    
    const recommendations = [];
    
    // Based on mood
    if (recentMetrics?.metrics?.mood?.current < 6) {
      recommendations.push({
        type: 'mindfulness',
        title: 'Mood Boost Exercise',
        description: 'Try a quick mindfulness exercise to improve your mood',
        priority: 'high',
        estimatedDuration: 10,
        points: 75
      });
    }
    
    // Based on stress
    if (recentMetrics?.metrics?.stress?.current > 7) {
      recommendations.push({
        type: 'mindfulness',
        title: 'Stress Relief Breathing',
        description: 'Practice deep breathing to reduce stress',
        priority: 'high',
        estimatedDuration: 5,
        points: 100
      });
    }
    
    // Based on low energy
    if (recentMetrics?.metrics?.energy?.current < 5) {
      recommendations.push({
        type: 'exercise',
        title: 'Energy Boost Walk',
        description: 'A short walk can help increase your energy',
        priority: 'medium',
        estimatedDuration: 15,
        points: 75
      });
    }
    
    // Based on primary concerns
    if (user.primaryConcerns?.includes('academic')) {
      recommendations.push({
        type: 'study',
        title: 'Focused Study Session',
        description: 'Use the Pomodoro technique for better focus',
        priority: 'medium',
        estimatedDuration: 25,
        points: 125
      });
    }
    
    // Default recommendations if none specific
    if (recommendations.length === 0) {
      recommendations.push(
        {
          type: 'mood',
          title: 'Daily Check-in',
          description: 'Quick mood check to track your progress',
          priority: 'medium',
          estimatedDuration: 2,
          points: 50
        },
        {
          type: 'mindfulness',
          title: 'Mindful Moment',
          description: 'Take a moment to practice mindfulness',
          priority: 'low',
          estimatedDuration: 5,
          points: 75
        }
      );
    }
    
    res.status(200).json({
      success: true,
      data: {
        recommendations: recommendations.slice(0, 4) // Limit to 4 recommendations
      }
    });
  } catch (error) {
    logger.error(`Get activity recommendations error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to get activity recommendations'
    });
  }
});

// Helper function to calculate recent completion rate
async function calculateRecentCompletionRate(userId) {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  
  const [totalActivities, completedActivities] = await Promise.all([
    Activity.countDocuments({
      user: userId,
      createdAt: { $gte: sevenDaysAgo }
    }),
    Activity.countDocuments({
      user: userId,
      completed: true,
      completedAt: { $gte: sevenDaysAgo }
    })
  ]);
  
  return totalActivities > 0 ? (completedActivities / totalActivities) * 100 : 0;
}