import StressAssessment from '../models/StressAssessment.js';
import User from '../models/User.js';
import logger from '../config/logger.js';
import { awardActivityReward } from '../utils/rewardHelpers.js';

// @desc    Get user's assessment history
// @route   GET /api/assessments
// @access  Private
const getUserAssessments = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const assessments = await StressAssessment.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-responses -recommendations');

    const total = await StressAssessment.countDocuments({ user: req.user.id });
    const pages = Math.ceil(total / limit);

    res.status(200).json({
      success: true,
      data: {
        assessments,
        pagination: {
          currentPage: page,
          totalPages: pages,
          totalAssessments: total,
          hasNextPage: page < pages,
          hasPrevPage: page > 1
        }
      }
    });
  } catch (error) {
    logger.error(`Get user assessments error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assessments'
    });
  }
};

// @desc    Get specific assessment by ID
// @route   GET /api/assessments/:assessmentId
// @access  Private
const getAssessmentById = async (req, res) => {
  try {
    const assessment = await StressAssessment.findOne({
      _id: req.params.assessmentId,
      user: req.user.id
    });

    if (!assessment) {
      return res.status(404).json({
        success: false,
        message: 'Assessment not found'
      });
    }

    res.status(200).json({
      success: true,
      data: { assessment }
    });
  } catch (error) {
    logger.error(`Get assessment by ID error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assessment'
    });
  }
};

// @desc    Retake stress assessment
// @route   POST /api/assessments/retake
// @access  Private
const retakeAssessment = async (req, res) => {
  try {
    const { responses, completionTime } = req.body;

    // Create new assessment record
    const assessment = await StressAssessment.create({
      user: req.user.id,
      responses,
      completionTime,
      assessmentType: 'follow-up'
    });

    // Update user's stress assessment summary
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        'stressAssessment.overallFrequency': responses.stressFrequency.score,
        'stressAssessment.sleepImpact': responses.sleepImpact.score,
        'stressAssessment.copingAbility': responses.copingAbility.score,
        'stressAssessment.socialSupport': responses.socialSupport.score,
        'stressAssessment.managementLevel': responses.stressManagement.score,
        'stressAssessment.totalScore': assessment.totalScore,
        'stressAssessment.riskLevel': assessment.riskLevel,
        'stressAssessment.completedAt': new Date(),
        // Update profile completion step to lifestyle-assessment after stress assessment
        'profileCompletionStep': 'lifestyle-assessment'
      },
      { new: true, runValidators: true }
    );

    // Get previous assessment for comparison
    const previousAssessments = await StressAssessment.find({ 
      user: req.user.id,
      _id: { $ne: assessment._id }
    })
    .sort({ createdAt: -1 })
    .limit(1);

    let comparison = null;
    if (previousAssessments.length > 0) {
      const previous = previousAssessments[0];
      const scoreDifference = previous.totalScore - assessment.totalScore;
      comparison = {
        previousScore: previous.totalScore,
        currentScore: assessment.totalScore,
        change: scoreDifference,
        direction: scoreDifference > 0 ? 'improved' : scoreDifference < 0 ? 'worsened' : 'stable',
        percentageChange: Math.round((scoreDifference / previous.totalScore) * 100)
      };
    }

    logger.info(`Follow-up assessment completed for user: ${user.email} - Risk Level: ${assessment.riskLevel}`);

    // Award rewards for completing assessment
    let rewardData = null;
    try {
      rewardData = await awardActivityReward(
        req.user.id,
        'assessment',
        assessment._id
      );
      logger.info(
        `Awarded rewards for assessment: +${rewardData.gemsEarned} gems, +${rewardData.xpEarned} XP`
      );
    } catch (rewardError) {
      logger.warn(
        `Failed to award rewards for assessment ${assessment._id}: ${rewardError.message}`
      );
      // Don't fail the request if rewards fail
    }

    res.status(201).json({
      success: true,
      message: 'Assessment completed successfully',
      data: {
        assessment: {
          id: assessment._id,
          totalScore: assessment.totalScore,
          averageScore: assessment.averageScore,
          riskLevel: assessment.riskLevel,
          riskDescription: assessment.riskDescription,
          recommendations: assessment.recommendations,
          completedAt: assessment.createdAt
        },
        comparison,
        user: {
          stressAssessment: user.stressAssessment
        },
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
    logger.error(`Retake assessment error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to complete assessment'
    });
  }
};

// @desc    Get assessment statistics
// @route   GET /api/assessments/stats/overview
// @access  Private
const getAssessmentStats = async (req, res) => {
  try {
    const timeRange = req.query.range || '30'; // days
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(timeRange));

    // Get assessments within time range
    const assessments = await StressAssessment.find({
      user: req.user.id,
      createdAt: { $gte: startDate }
    }).sort({ createdAt: 1 });

    if (assessments.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          message: 'No assessments found in the selected time range',
          stats: null
        }
      });
    }

    // Calculate statistics
    const scores = assessments.map(a => a.totalScore);
    const averageScore = (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1);
    const highestScore = Math.max(...scores);
    const lowestScore = Math.min(...scores);
    
    // Trend analysis
    let trend = 'stable';
    if (assessments.length >= 2) {
      const firstHalf = scores.slice(0, Math.floor(scores.length / 2));
      const secondHalf = scores.slice(Math.floor(scores.length / 2));
      
      const firstAvg = firstHalf.reduce((sum, score) => sum + score, 0) / firstHalf.length;
      const secondAvg = secondHalf.reduce((sum, score) => sum + score, 0) / secondHalf.length;
      
      const difference = firstAvg - secondAvg;
      if (difference > 2) trend = 'improving';
      else if (difference < -2) trend = 'worsening';
    }

    // Risk level distribution
    const riskDistribution = assessments.reduce((acc, assessment) => {
      acc[assessment.riskLevel] = (acc[assessment.riskLevel] || 0) + 1;
      return acc;
    }, {});

    // Weekly breakdown (if range is 30+ days)
    let weeklyBreakdown = null;
    if (parseInt(timeRange) >= 7) {
      const weeks = {};
      assessments.forEach(assessment => {
        const weekStart = new Date(assessment.createdAt);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        const weekKey = weekStart.toISOString().split('T')[0];
        
        if (!weeks[weekKey]) {
          weeks[weekKey] = { scores: [], count: 0 };
        }
        weeks[weekKey].scores.push(assessment.totalScore);
        weeks[weekKey].count++;
      });

      weeklyBreakdown = Object.entries(weeks).map(([week, data]) => ({
        week,
        averageScore: (data.scores.reduce((sum, score) => sum + score, 0) / data.scores.length).toFixed(1),
        assessmentCount: data.count
      }));
    }

    res.status(200).json({
      success: true,
      data: {
        timeRange: parseInt(timeRange),
        totalAssessments: assessments.length,
        stats: {
          averageScore: parseFloat(averageScore),
          highestScore,
          lowestScore,
          trend,
          currentRiskLevel: assessments[assessments.length - 1].riskLevel
        },
        riskDistribution,
        weeklyBreakdown,
        recentAssessments: assessments.slice(-5).map(a => ({
          id: a._id,
          score: a.totalScore,
          riskLevel: a.riskLevel,
          date: a.createdAt
        }))
      }
    });
  } catch (error) {
    logger.error(`Get assessment stats error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assessment statistics'
    });
  }
};

// @desc    Get personalized recommendations
// @route   GET /api/assessments/recommendations
// @access  Private
const getRecommendations = async (req, res) => {
  try {
    // Get the most recent assessment
    const latestAssessment = await StressAssessment.findOne({ user: req.user.id })
      .sort({ createdAt: -1 });

    if (!latestAssessment) {
      return res.status(404).json({
        success: false,
        message: 'No assessment found. Please complete a stress assessment first.'
      });
    }

    const user = await User.findById(req.user.id);

    // Get base recommendations from assessment
    let recommendations = [...latestAssessment.recommendations];

    // Add personalized recommendations based on user profile
    const personalizedRecs = generatePersonalizedRecommendations(user, latestAssessment);
    recommendations = [...recommendations, ...personalizedRecs];

    // Remove duplicates and sort by priority
    const uniqueRecommendations = recommendations.filter((rec, index, self) => 
      index === self.findIndex(r => r.title === rec.title)
    );

    const priorityOrder = { 'urgent': 0, 'high': 1, 'medium': 2, 'low': 3 };
    uniqueRecommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

    res.status(200).json({
      success: true,
      data: {
        assessmentInfo: {
          id: latestAssessment._id,
          riskLevel: latestAssessment.riskLevel,
          totalScore: latestAssessment.totalScore,
          completedAt: latestAssessment.createdAt
        },
        recommendations: uniqueRecommendations,
        totalRecommendations: uniqueRecommendations.length
      }
    });
  } catch (error) {
    logger.error(`Get recommendations error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve recommendations'
    });
  }
};

// Helper function to generate personalized recommendations
const generatePersonalizedRecommendations = (user, _assessment) => {
  const recommendations = [];

  // Academic-specific recommendations
  if (user.currentYear === 'freshman' || user.currentYear === 'sophomore') {
    recommendations.push({
      type: 'long-term',
      category: 'stress-management',
      title: 'Freshman/Sophomore Transition Support',
      description: 'Join student orientation programs and connect with academic advisors to ease college transition.',
      priority: 'medium'
    });
  }

  if (user.courseLoad === 'heavy-load') {
    recommendations.push({
      type: 'immediate',
      category: 'lifestyle',
      title: 'Time Management for Heavy Course Load',
      description: 'Use the Pomodoro Technique and priority matrices to manage your demanding schedule effectively.',
      priority: 'high'
    });
  }

  // Primary concern-based recommendations
  if (user.primaryConcerns?.includes('academic')) {
    recommendations.push({
      type: 'short-term',
      category: 'stress-management',
      title: 'Academic Success Strategies',
      description: 'Visit your campus tutoring center and form study groups to improve academic confidence.',
      priority: 'medium'
    });
  }

  if (user.primaryConcerns?.includes('relationships')) {
    recommendations.push({
      type: 'short-term',
      category: 'social-support',
      title: 'Campus Social Activities',
      description: 'Join clubs or organizations related to your interests to build meaningful connections.',
      priority: 'medium'
    });
  }

  // Communication preference-based recommendations
  if (user.notificationFrequency === 'daily') {
    recommendations.push({
      type: 'immediate',
      category: 'stress-management',
      title: 'Daily Mindfulness Practice',
      description: 'Start with 5-minute daily meditation or breathing exercises to build consistent self-care habits.',
      priority: 'medium'
    });
  }

  return recommendations;
};

export {
  getUserAssessments,
  getAssessmentById,
  retakeAssessment,
  getAssessmentStats,
  getRecommendations
};