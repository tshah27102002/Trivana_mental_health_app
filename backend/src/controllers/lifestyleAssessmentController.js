import LifestyleAssessment from '../models/LifestyleAssessment.js';
import User from '../models/User.js';
import logger from '../config/logger.js';

// @desc    Get lifestyle assessments for a user
// @route   GET /api/assessments/lifestyle
// @access  Private
const getLifestyleAssessments = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);

    const assessments = await LifestyleAssessment.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(limitNumber * 1)
      .skip((pageNumber - 1) * limitNumber)
      .exec();

    const total = await LifestyleAssessment.countDocuments({ user: req.user.id });

    res.status(200).json({
      success: true,
      data: {
        assessments,
        pagination: {
          page: pageNumber,
          limit: limitNumber,
          total,
          pages: Math.ceil(total / limitNumber),
        },
      },
    });
  } catch (error) {
    logger.error(`Get lifestyle assessments error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve lifestyle assessments',
    });
  }
};

// @desc    Get lifestyle assessment by ID
// @route   GET /api/assessments/lifestyle/:id
// @access  Private
const getLifestyleAssessmentById = async (req, res) => {
  try {
    const assessment = await LifestyleAssessment.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!assessment) {
      return res.status(404).json({
        success: false,
        message: 'Lifestyle assessment not found',
      });
    }

    res.status(200).json({
      success: true,
      data: { assessment },
    });
  } catch (error) {
    logger.error(`Get lifestyle assessment by ID error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve lifestyle assessment',
    });
  }
};

// @desc    Retake lifestyle assessment
// @route   POST /api/assessments/lifestyle/retake
// @access  Private
const retakeLifestyleAssessment = async (req, res) => {
  try {
    const { responses, completionTime } = req.body;

    // Use centralized questions configuration
    const { getQuestionsMap } = await import('../config/lifestyleQuestions.js');
    const questionsMap = getQuestionsMap();

    // Add question text to each response
    const responsesWithQuestions = {};
    Object.keys(responses).forEach(key => {
      responsesWithQuestions[key] = {
        ...responses[key],
        question: questionsMap[key]
      };
    });

    // Create new lifestyle assessment record
    const assessment = await LifestyleAssessment.create({
      user: req.user.id,
      responses: responsesWithQuestions,
      completionTime,
      assessmentType: 'follow-up',
    });

    // Update user's lifestyle assessment summary
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        'lifestyleAssessment.physicalExercise': responses.physicalExercise.score,
        'lifestyleAssessment.phoneUsage': responses.phoneUsage.score,
        'lifestyleAssessment.aloneTime': responses.aloneTime.score,
        'lifestyleAssessment.socializing': responses.socializing.score,
        'lifestyleAssessment.leisureTime': responses.leisureTime.score,
        'lifestyleAssessment.sleepHours': responses.sleepHours.score,
        'lifestyleAssessment.totalScore': assessment.totalScore,
        'lifestyleAssessment.wellnessLevel': assessment.wellnessLevel,
        'lifestyleAssessment.completedAt': new Date(),
      },
      { new: true, runValidators: true }
    );

    logger.info(`Lifestyle assessment retaken for user: ${user.email} - Wellness Level: ${assessment.wellnessLevel}`);

    res.status(201).json({
      success: true,
      message: 'Lifestyle assessment completed successfully',
      data: {
        assessment: {
          id: assessment._id,
          totalScore: assessment.totalScore,
          averageScore: assessment.averageScore,
          wellnessLevel: assessment.wellnessLevel,
          wellnessDescription: assessment.wellnessDescription,
          recommendations: assessment.recommendations,
          completedAt: assessment.createdAt,
        },
        user: {
          lifestyleAssessment: user.lifestyleAssessment,
        },
      },
    });
  } catch (error) {
    logger.error(`Lifestyle assessment retake error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to submit lifestyle assessment',
    });
  }
};

// @desc    Get lifestyle assessment statistics
// @route   GET /api/assessments/lifestyle/stats/overview
// @access  Private
const getLifestyleStats = async (req, res) => {
  try {
    const { range = '30' } = req.query;
    const days = parseInt(range);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Get user's assessments within the date range
    const assessments = await LifestyleAssessment.find({
      user: req.user.id,
      createdAt: { $gte: startDate },
    }).sort({ createdAt: 1 });

    if (assessments.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          totalAssessments: 0,
          averageScore: 0,
          wellnessLevel: 'No data',
          trend: 'stable',
          assessments: [],
        },
      });
    }

    // Calculate statistics
    const totalAssessments = assessments.length;
    const averageScore = assessments.reduce((sum, assessment) => sum + assessment.totalScore, 0) / totalAssessments;
    const latestAssessment = assessments[assessments.length - 1];
    
    // Calculate trend (comparing first and last assessment)
    let trend = 'stable';
    if (assessments.length > 1) {
      const firstScore = assessments[0].totalScore;
      const lastScore = latestAssessment.totalScore;
      const difference = lastScore - firstScore;
      
      if (difference > 3) trend = 'improving';
      else if (difference < -3) trend = 'declining';
    }

    // Get wellness level distribution
    const wellnessDistribution = await LifestyleAssessment.getWellnessDistribution();

    res.status(200).json({
      success: true,
      data: {
        totalAssessments,
        averageScore: Math.round(averageScore * 10) / 10,
        wellnessLevel: latestAssessment.wellnessLevel,
        trend,
        assessments: assessments.map(assessment => ({
          id: assessment._id,
          totalScore: assessment.totalScore,
          wellnessLevel: assessment.wellnessLevel,
          completedAt: assessment.createdAt,
        })),
        wellnessDistribution,
      },
    });
  } catch (error) {
    logger.error(`Get lifestyle stats error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve lifestyle statistics',
    });
  }
};

// @desc    Get lifestyle recommendations
// @route   GET /api/assessments/lifestyle/recommendations
// @access  Private
const getLifestyleRecommendations = async (req, res) => {
  try {
    // Get user's latest lifestyle assessment
    const latestAssessment = await LifestyleAssessment.findOne({
      user: req.user.id,
    }).sort({ createdAt: -1 });

    if (!latestAssessment) {
      return res.status(404).json({
        success: false,
        message: 'No lifestyle assessment found. Please complete an assessment first.',
      });
    }

    // Filter recommendations by priority and type
    const urgentRecommendations = latestAssessment.recommendations.filter(
      rec => rec.priority === 'urgent' || rec.priority === 'high'
    );
    
    const generalRecommendations = latestAssessment.recommendations.filter(
      rec => rec.priority === 'medium' || rec.priority === 'low'
    );

    res.status(200).json({
      success: true,
      data: {
        wellnessLevel: latestAssessment.wellnessLevel,
        wellnessDescription: latestAssessment.wellnessDescription,
        totalScore: latestAssessment.totalScore,
        urgent: urgentRecommendations,
        general: generalRecommendations,
        assessmentDate: latestAssessment.createdAt,
      },
    });
  } catch (error) {
    logger.error(`Get lifestyle recommendations error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve lifestyle recommendations',
    });
  }
};

export {
  getLifestyleAssessments,
  getLifestyleAssessmentById,
  retakeLifestyleAssessment,
  getLifestyleStats,
  getLifestyleRecommendations,
};