import TherapySession from '../models/TherapySession.js';
import asyncHandler from '../utils/asyncHandler.js';
import { validationResult } from 'express-validator';
import { randomUUID } from 'crypto';

// @desc    Create therapy session
// @route   POST /api/therapy-sessions
// @access  Private
const createTherapySession = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const {
    sessionType,
    preSessionState,
    activities = [],
    techniques = [],
    sessionGoals = [],
    metadata = {},
    privacy = {}
  } = req.body;

  const userId = req.user.id;
  const sessionId = randomUUID();

  try {
    const session = await TherapySession.create({
      userId,
      sessionId,
      sessionType,
      preSessionState,
      activities,
      techniques,
      sessionGoals,
      metadata: {
        platform: 'mobile_app',
        appVersion: req.headers['app-version'] || '1.0.0',
        deviceType: req.headers['user-agent'] || 'unknown',
        ...metadata
      },
      privacy: {
        isPrivate: false,
        shareWithCounselor: false,
        shareForResearch: false,
        ...privacy
      }
    });

    console.log(`✅ Therapy session created: ${sessionType} for user ${userId}`);

    res.status(201).json({
      success: true,
      data: {
        session: session.toJSON()
      },
      message: 'Therapy session created successfully'
    });

  } catch (error) {
    console.error('Error creating therapy session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create therapy session'
    });
  }
});

// @desc    Update therapy session
// @route   PUT /api/therapy-sessions/:sessionId
// @access  Private
const updateTherapySession = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { sessionId } = req.params;
  
  const {
    postSessionState,
    activities,
    insights = [],
    nextSteps = [],
    crisisIndicators,
    resources = [],
    completed = false,
    completionReason
  } = req.body;

  try {
    const updateData = {
      postSessionState,
      insights,
      nextSteps,
      crisisIndicators,
      resources,
      completed,
      completionReason
    };

    // If activities are provided, merge with existing
    if (activities && activities.length > 0) {
      updateData.activities = activities;
    }

    // Set end time if session is completed
    if (completed && !req.body.endTime) {
      updateData.endTime = new Date();
    }

    const session = await TherapySession.findOneAndUpdate(
      { sessionId, userId },
      updateData,
      { new: true, runValidators: true }
    );

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Therapy session not found'
      });
    }

    res.json({
      success: true,
      data: { session: session.toJSON() },
      message: 'Therapy session updated successfully'
    });

  } catch (error) {
    console.error('Error updating therapy session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update therapy session'
    });
  }
});

// @desc    Get therapy sessions
// @route   GET /api/therapy-sessions
// @access  Private
const getTherapySessions = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const {
    page = 1,
    limit = 10,
    sessionType,
    dateFrom,
    dateTo,
    completed,
    sortBy = 'startTime',
    sortOrder = 'desc'
  } = req.query;

  try {
    // Build query
    const query = { userId };
    
    if (sessionType) {
      query.sessionType = sessionType;
    }
    
    if (completed !== undefined) {
      query.completed = completed === 'true';
    }
    
    if (dateFrom || dateTo) {
      query.startTime = {};
      if (dateFrom) query.startTime.$gte = new Date(dateFrom);
      if (dateTo) query.startTime.$lte = new Date(dateTo);
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Execute query with pagination
    const skip = (page - 1) * parseInt(limit);
    const sessions = await TherapySession.find(query)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    // Get total count for pagination
    const total = await TherapySession.countDocuments(query);
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        sessions,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalSessions: total,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
          limit: parseInt(limit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching therapy sessions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch therapy sessions'
    });
  }
});

// @desc    Get single therapy session
// @route   GET /api/therapy-sessions/:sessionId
// @access  Private
const getTherapySessionById = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { sessionId } = req.params;

  try {
    const session = await TherapySession.findOne({ sessionId, userId }).lean();

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Therapy session not found'
      });
    }

    res.json({
      success: true,
      data: { session }
    });

  } catch (error) {
    console.error('Error fetching therapy session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch therapy session'
    });
  }
});

// @desc    Delete therapy session
// @route   DELETE /api/therapy-sessions/:sessionId
// @access  Private
const deleteTherapySession = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { sessionId } = req.params;

  try {
    const session = await TherapySession.findOneAndDelete({ sessionId, userId });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Therapy session not found'
      });
    }

    res.json({
      success: true,
      message: 'Therapy session deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting therapy session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete therapy session'
    });
  }
});

// @desc    Get therapy session analytics
// @route   GET /api/therapy-sessions/analytics
// @access  Private
const getTherapySessionAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = 30 } = req.query;

  try {
    const analytics = await TherapySession.getUserSessionAnalytics(userId, timeframe);

    res.json({
      success: true,
      data: {
        analytics,
        timeframe: parseInt(timeframe)
      }
    });

  } catch (error) {
    console.error('Error getting therapy session analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get analytics'
    });
  }
});

// @desc    Get technique effectiveness
// @route   GET /api/therapy-sessions/techniques/:technique/effectiveness
// @access  Private
const getTechniqueEffectiveness = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { technique } = req.params;
  const { timeframe = 90 } = req.query;

  try {
    const effectiveness = await TherapySession.getTechniqueEffectiveness(userId, technique, timeframe);

    res.json({
      success: true,
      data: {
        technique,
        effectiveness: effectiveness[0] || {
          sessionCount: 0,
          avgMoodImprovement: 0,
          avgHelpfulness: 0,
          avgDuration: 0
        },
        timeframe: parseInt(timeframe)
      }
    });

  } catch (error) {
    console.error('Error getting technique effectiveness:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get technique effectiveness'
    });
  }
});

// @desc    Add insight to session
// @route   POST /api/therapy-sessions/:sessionId/insights
// @access  Private
const addSessionInsight = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { sessionId } = req.params;
  const { content, category } = req.body;

  try {
    const session = await TherapySession.findOne({ sessionId, userId });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Therapy session not found'
      });
    }

    session.insights.push({
      content,
      category,
      timestamp: new Date()
    });

    await session.save();

    res.json({
      success: true,
      data: { session: session.toJSON() },
      message: 'Insight added successfully'
    });

  } catch (error) {
    console.error('Error adding session insight:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add insight'
    });
  }
});

// @desc    Update activity completion
// @route   PUT /api/therapy-sessions/:sessionId/activities/:activityIndex
// @access  Private
const updateActivityCompletion = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { sessionId, activityIndex } = req.params;
  const { completed, rating, notes, duration } = req.body;

  try {
    const session = await TherapySession.findOne({ sessionId, userId });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Therapy session not found'
      });
    }

    const index = parseInt(activityIndex);
    if (!session.activities[index]) {
      return res.status(404).json({
        success: false,
        message: 'Activity not found'
      });
    }

    // Update activity
    if (completed !== undefined) session.activities[index].completed = completed;
    if (rating !== undefined) session.activities[index].rating = rating;
    if (notes !== undefined) session.activities[index].notes = notes;
    if (duration !== undefined) session.activities[index].duration = duration;

    await session.save();

    res.json({
      success: true,
      data: { activity: session.activities[index] },
      message: 'Activity updated successfully'
    });

  } catch (error) {
    console.error('Error updating activity:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update activity'
    });
  }
});

export {
  createTherapySession,
  updateTherapySession,
  getTherapySessions,
  getTherapySessionById,
  deleteTherapySession,
  getTherapySessionAnalytics,
  getTechniqueEffectiveness,
  addSessionInsight,
  updateActivityCompletion
};