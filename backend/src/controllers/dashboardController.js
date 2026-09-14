import asyncHandler from '../utils/asyncHandler.js';
import Activity from '../models/Activity.js';
import Achievement from '../models/Achievement.js';
import WellnessMetric from '../models/DashboardAnalytics.js';
import User from '../models/User.js';
import logger from '../config/logger.js';

// @desc    Get dashboard overview
// @route   GET /api/dashboard/overview
// @access  Private
export const getDashboardOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  
  try {
    // Get or generate today's metrics
    const todayMetrics = await WellnessMetric.generateDailyMetrics(userId);
    
    // Get current streak
    const currentStreak = await Activity.getCompletionStreak(userId);
    
    // Get total points
    const totalPointsResult = await Activity.aggregate([
      { $match: { user: userId, completed: true } },
      { $group: { _id: null, totalPoints: { $sum: '$points' } } }
    ]);
    const totalPoints = totalPointsResult.length > 0 ? totalPointsResult[0].totalPoints : 0;
    
    // Get recent achievements (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const recentAchievements = await UserAchievement.find({
      user: userId,
      isUnlocked: true,
      unlockedAt: { $gte: sevenDaysAgo }
    }).populate('achievement').sort({ unlockedAt: -1 }).limit(3);
    
    // Get weekly overview
    const weeklyOverview = await WellnessMetric.getWeeklyOverview(userId);
    
    // Calculate user level
    const userLevel = Math.floor(totalPoints / 1000) + 1;
    const levelProgress = (totalPoints % 1000) / 1000;
    
    res.status(200).json({
      success: true,
      data: {
        user: {
          level: userLevel,
          levelProgress,
          totalPoints
        },
        streak: {
          current: currentStreak,
          longest: await getLongestStreak(userId)
        },
        todayMetrics: {
          wellnessScore: todayMetrics.wellnessScore,
          activitiesCompleted: todayMetrics.activitySummary.completed,
          activitiesTotal: todayMetrics.activitySummary.total,
          pointsEarned: todayMetrics.activitySummary.pointsEarned
        },
        weeklyOverview,
        recentAchievements,
        insights: todayMetrics.insights
      }
    });
  } catch (error) {
    logger.error(`Get dashboard overview error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve dashboard overview'
    });
  }
});

// @desc    Get wellness metrics
// @route   GET /api/dashboard/wellness-metrics
// @access  Private
export const getWellnessMetrics = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { period = 'week' } = req.query; // week, month
  
  try {
    const startDate = new Date();
    
    switch (period) {
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setDate(startDate.getDate() - 30);
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }
    
    const metrics = await WellnessMetric.find({
      user: userId,
      date: { $gte: startDate }
    }).sort({ date: 1 });
    
    // Calculate trends and averages
    const wellnessData = {
      mood: [],
      stress: [],
      energy: [],
      focus: [],
      overall: []
    };
    
    let totalMood = 0, totalStress = 0, totalEnergy = 0, totalFocus = 0, totalOverall = 0;
    let moodCount = 0, stressCount = 0, energyCount = 0, focusCount = 0;
    
    metrics.forEach(metric => {
      const date = metric.date.toISOString().split('T')[0];
      
      if (metric.metrics.mood?.current) {
        wellnessData.mood.push({ date, value: metric.metrics.mood.current });
        totalMood += metric.metrics.mood.current;
        moodCount++;
      }
      
      if (metric.metrics.stress?.current) {
        wellnessData.stress.push({ date, value: metric.metrics.stress.current });
        totalStress += metric.metrics.stress.current;
        stressCount++;
      }
      
      if (metric.metrics.energy?.current) {
        wellnessData.energy.push({ date, value: metric.metrics.energy.current });
        totalEnergy += metric.metrics.energy.current;
        energyCount++;
      }
      
      if (metric.metrics.focus?.current) {
        wellnessData.focus.push({ date, value: metric.metrics.focus.current });
        totalFocus += metric.metrics.focus.current;
        focusCount++;
      }
      
      wellnessData.overall.push({ date, value: metric.wellnessScore.overall });
      totalOverall += metric.wellnessScore.overall;
    });
    
    const averages = {
      mood: moodCount > 0 ? totalMood / moodCount : 0,
      stress: stressCount > 0 ? totalStress / stressCount : 0,
      energy: energyCount > 0 ? totalEnergy / energyCount : 0,
      focus: focusCount > 0 ? totalFocus / focusCount : 0,
      overall: metrics.length > 0 ? totalOverall / metrics.length : 0
    };
    
    // Calculate trends (last 3 days vs previous 3 days)
    const trends = calculateTrends(metrics);
    
    res.status(200).json({
      success: true,
      data: {
        metrics: [
          {
            type: 'mood',
            current: wellnessData.mood.length > 0 ? wellnessData.mood[wellnessData.mood.length - 1].value : 0,
            trend: trends.mood,
            weeklyAverage: averages.mood
          },
          {
            type: 'stress',
            current: wellnessData.stress.length > 0 ? wellnessData.stress[wellnessData.stress.length - 1].value : 0,
            trend: trends.stress,
            weeklyAverage: averages.stress
          },
          {
            type: 'energy',
            current: wellnessData.energy.length > 0 ? wellnessData.energy[wellnessData.energy.length - 1].value : 0,
            trend: trends.energy,
            weeklyAverage: averages.energy
          },
          {
            type: 'focus',
            current: wellnessData.focus.length > 0 ? wellnessData.focus[wellnessData.focus.length - 1].value : 0,
            trend: trends.focus,
            weeklyAverage: averages.focus
          }
        ],
        chartData: wellnessData,
        period
      }
    });
  } catch (error) {
    logger.error(`Get wellness metrics error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve wellness metrics'
    });
  }
});

// @desc    Get current streak information
// @route   GET /api/dashboard/streak
// @access  Private
export const getCurrentStreak = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  
  try {
    const currentStreak = await Activity.getCompletionStreak(userId);
    const longestStreak = await getLongestStreak(userId);
    
    // Get total points
    const totalPointsResult = await Activity.aggregate([
      { $match: { user: userId, completed: true } },
      { $group: { _id: null, totalPoints: { $sum: '$points' } } }
    ]);
    const totalPoints = totalPointsResult.length > 0 ? totalPointsResult[0].totalPoints : 0;
    
    // Get streak milestones
    const streakMilestones = [
      { milestone: 7, reached: currentStreak >= 7, title: 'One Week Warrior' },
      { milestone: 14, reached: currentStreak >= 14, title: 'Two Week Champion' },
      { milestone: 30, reached: currentStreak >= 30, title: 'Monthly Master' },
      { milestone: 100, reached: currentStreak >= 100, title: 'Centennial Sage' }
    ];
    
    const nextMilestone = streakMilestones.find(m => !m.reached);
    
    res.status(200).json({
      success: true,
      data: {
        streak: currentStreak,
        longestStreak,
        totalPoints,
        nextMilestone,
        streakMilestones,
        encouragement: getStreakEncouragement(currentStreak)
      }
    });
  } catch (error) {
    logger.error(`Get current streak error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve streak information'
    });
  }
});

// @desc    Get real-time dashboard updates
// @route   GET /api/dashboard/updates
// @access  Private
export const getRealTimeUpdates = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { lastUpdate } = req.query;
  
  try {
    const lastUpdateDate = lastUpdate ? new Date(lastUpdate) : new Date(Date.now() - 5 * 60 * 1000); // 5 minutes ago
    
    // Check for new achievements
    const newAchievements = await UserAchievement.find({
      user: userId,
      isUnlocked: true,
      unlockedAt: { $gte: lastUpdateDate },
      isViewed: false
    }).populate('achievement');
    
    // Check for completed activities
    const newCompletions = await Activity.find({
      user: userId,
      completed: true,
      completedAt: { $gte: lastUpdateDate }
    });
    
    // Check for new insights
    const latestMetrics = await WellnessMetric.findOne({
      user: userId,
      updatedAt: { $gte: lastUpdateDate }
    });
    
    const hasUpdates = newAchievements.length > 0 || newCompletions.length > 0 || latestMetrics;
    
    res.status(200).json({
      success: true,
      data: {
        hasUpdates,
        newAchievement: newAchievements.length > 0 ? newAchievements[0] : null,
        newCompletions: newCompletions.length,
        newInsights: latestMetrics?.insights || [],
        timestamp: new Date()
      }
    });
  } catch (error) {
    logger.error(`Get real-time updates error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve real-time updates'
    });
  }
});

// @desc    Get activity heatmap data
// @route   GET /api/dashboard/heatmap
// @access  Private
export const getActivityHeatmap = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { year = new Date().getFullYear() } = req.query;
  
  try {
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year, 11, 31, 23, 59, 59);
    
    const activities = await Activity.find({
      user: userId,
      completed: true,
      completedAt: { $gte: startOfYear, $lte: endOfYear }
    }).select('completedAt points');
    
    // Create heatmap data
    const heatmapData = {};
    
    activities.forEach(activity => {
      const date = activity.completedAt.toISOString().split('T')[0];
      if (!heatmapData[date]) {
        heatmapData[date] = {
          count: 0,
          points: 0
        };
      }
      heatmapData[date].count++;
      heatmapData[date].points += activity.points || 0;
    });
    
    // Convert to array format for frontend
    const heatmapArray = Object.entries(heatmapData).map(([date, data]) => ({
      date,
      count: data.count,
      points: data.points,
      level: Math.min(Math.floor(data.count / 2) + 1, 4) // 1-4 intensity levels
    }));
    
    res.status(200).json({
      success: true,
      data: {
        year: parseInt(year),
        heatmap: heatmapArray,
        stats: {
          totalDays: heatmapArray.length,
          totalActivities: activities.length,
          totalPoints: activities.reduce((sum, a) => sum + (a.points || 0), 0),
          averagePerDay: heatmapArray.length > 0 ? activities.length / heatmapArray.length : 0
        }
      }
    });
  } catch (error) {
    logger.error(`Get activity heatmap error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve activity heatmap'
    });
  }
});

// @desc    Get motivational insights
// @route   GET /api/dashboard/insights
// @access  Private
export const getMotivationalInsights = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  
  try {
    const user = await User.findById(userId);
    const latestMetrics = await WellnessMetric.findOne({ user: userId }).sort({ date: -1 });
    const currentStreak = await Activity.getCompletionStreak(userId);
    
    const insights = [];
    
    // Streak-based insights
    if (currentStreak >= 7) {
      insights.push({
        type: 'achievement',
        title: '🔥 Amazing Consistency!',
        message: `You've maintained your wellness routine for ${currentStreak} days straight. That's incredible dedication!`,
        priority: 'high'
      });
    } else if (currentStreak >= 3) {
      insights.push({
        type: 'encouragement',
        title: '💪 Building Momentum',
        message: `${currentStreak} days strong! You're building a great habit. Keep going!`,
        priority: 'medium'
      });
    }
    
    // Wellness score insights
    if (latestMetrics?.wellnessScore?.overall >= 80) {
      insights.push({
        type: 'celebration',
        title: '🌟 Excellent Wellness!',
        message: 'Your wellness score is outstanding. You\'re taking great care of yourself!',
        priority: 'high'
      });
    } else if (latestMetrics?.wellnessScore?.improvement > 10) {
      insights.push({
        type: 'progress',
        title: '📈 Great Improvement',
        message: `Your wellness score improved by ${latestMetrics.wellnessScore.improvement} points. You're on the right track!`,
        priority: 'medium'
      });
    }
    
    // Time-based insights
    const hour = new Date().getHours();
    if (hour >= 6 && hour <= 10) {
      insights.push({
        type: 'tip',
        title: '🌅 Morning Wellness',
        message: 'Starting your day with a wellness activity sets a positive tone for everything ahead!',
        priority: 'low'
      });
    } else if (hour >= 20 && hour <= 23) {
      insights.push({
        type: 'tip',
        title: '🌙 Evening Reflection',
        message: 'Evening is a perfect time to reflect on your day and practice gratitude.',
        priority: 'low'
      });
    }
    
    // Academic stress insights
    if (user.primaryConcerns?.includes('academic')) {
      insights.push({
        type: 'tip',
        title: '📚 Academic Balance',
        message: 'Remember to balance study time with wellness activities. Your mind needs both challenge and rest!',
        priority: 'medium'
      });
    }
    
    // Default motivational messages
    const defaultInsights = [
      {
        type: 'motivation',
        title: '💙 You Matter',
        message: 'Taking care of your mental health is one of the most important things you can do for yourself.',
        priority: 'low'
      },
      {
        type: 'tip',
        title: '🎯 Small Steps',
        message: 'Remember, progress isn\'t about perfection. Every small step counts toward your wellbeing.',
        priority: 'low'
      },
      {
        type: 'encouragement',
        title: '🌱 Growth Mindset',
        message: 'Each day is a new opportunity to learn, grow, and care for yourself.',
        priority: 'low'
      }
    ];
    
    // Add a random default insight if we don't have many
    if (insights.length < 2) {
      insights.push(defaultInsights[Math.floor(Math.random() * defaultInsights.length)]);
    }
    
    res.status(200).json({
      success: true,
      data: {
        insights: insights.slice(0, 3) // Limit to 3 insights
      }
    });
  } catch (error) {
    logger.error(`Get motivational insights error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve motivational insights'
    });
  }
});

// Helper Functions

async function getLongestStreak(userId) {
  // This is a simplified version - you might want to implement a more sophisticated algorithm
  const activities = await Activity.find({
    user: userId,
    completed: true
  }).sort({ completedAt: -1 });
  
  if (activities.length === 0) return 0;
  
  let longestStreak = 0;
  let currentStreak = 0;
  const currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);
  
  const dailyCompletions = new Map();
  
  // Group activities by day
  activities.forEach(activity => {
    const day = new Date(activity.completedAt);
    day.setHours(0, 0, 0, 0);
    const dayKey = day.getTime();
    
    if (!dailyCompletions.has(dayKey)) {
      dailyCompletions.set(dayKey, 0);
    }
    dailyCompletions.set(dayKey, dailyCompletions.get(dayKey) + 1);
  });
  
  // Calculate longest streak
  const sortedDays = Array.from(dailyCompletions.keys()).sort((a, b) => b - a);
  
  for (let i = 0; i < sortedDays.length; i++) {
    const dayKey = sortedDays[i];
    
    if (i === 0 || sortedDays[i - 1] - dayKey === 24 * 60 * 60 * 1000) {
      currentStreak++;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      currentStreak = 1;
    }
  }
  
  return longestStreak;
}

function calculateTrends(metrics) {
  if (metrics.length < 6) {
    return {
      mood: 'stable',
      stress: 'stable',
      energy: 'stable',
      focus: 'stable'
    };
  }
  
  const recentMetrics = metrics.slice(-3);
  const previousMetrics = metrics.slice(-6, -3);
  
  const calculateTrend = (recent, previous, metricPath) => {
    const recentAvg = recent.reduce((sum, m) => {
      const value = metricPath.split('.').reduce((obj, key) => obj?.[key], m);
      return sum + (value || 0);
    }, 0) / recent.length;
    
    const previousAvg = previous.reduce((sum, m) => {
      const value = metricPath.split('.').reduce((obj, key) => obj?.[key], m);
      return sum + (value || 0);
    }, 0) / previous.length;
    
    const change = recentAvg - previousAvg;
    if (change > 0.5) return 'up';
    if (change < -0.5) return 'down';
    return 'stable';
  };
  
  return {
    mood: calculateTrend(recentMetrics, previousMetrics, 'metrics.mood.current'),
    stress: calculateTrend(recentMetrics, previousMetrics, 'metrics.stress.current'),
    energy: calculateTrend(recentMetrics, previousMetrics, 'metrics.energy.current'),
    focus: calculateTrend(recentMetrics, previousMetrics, 'metrics.focus.current')
  };
}

function getStreakEncouragement(streak) {
  if (streak === 0) {
    return "Every journey begins with a single step. Start your wellness journey today!";
  } else if (streak < 3) {
    return `${streak} day${streak > 1 ? 's' : ''} down! You're building momentum. Keep going!`;
  } else if (streak < 7) {
    return `${streak} days strong! You're developing a great habit. Consistency is key!`;
  } else if (streak < 14) {
    return `${streak} days! You're officially in the groove. Your future self will thank you!`;
  } else if (streak < 30) {
    return `${streak} days of dedication! You're showing incredible commitment to your wellbeing!`;
  } else {
    return `${streak} days! You're a wellness champion! Your consistency is truly inspiring!`;
  }
}