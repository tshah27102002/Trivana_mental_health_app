import TherapeuticJournal from '../models/TherapeuticJournal.js';
import TherapeuticCompletion from '../models/TherapeuticCompletion.js';
import TherapyAnalytics from '../models/TherapyAnalytics.js';
import asyncHandler from '../utils/asyncHandler.js';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';

// @desc    Create therapeutic journal entry
// @route   POST /api/therapeutic-journal/entries
// @access  Private
const createEntry = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }

  const { 
    promptId, 
    promptTitle, 
    category, 
    responses, 
    questions,
    timeSpent, 
    moodBefore, 
    moodAfter, 
    insights, 
    nextSteps,
    emotionalTags = [],
    therapyGoals = [],
    progressRating = 5,
    difficultyLevel = 3,
    isPrivate = false,
    sessionDate,
    completedAt
  } = req.body;
  const userId = req.user.id;
  
  // Use provided sessionDate or current date as fallback
  const finalSessionDate = sessionDate || new Date().toISOString().split('T')[0];
  const sessionCompletedAt = completedAt ? new Date(completedAt) : new Date();

  try {
    // Check if user already completed this prompt today
    const isCompleted = await TherapeuticCompletion.isPromptCompleted(userId, promptId, finalSessionDate);
    
    if (isCompleted) {
      return res.status(400).json({
        success: false,
        message: 'You have already completed this prompt today. Try a different prompt or come back tomorrow!'
      });
    }

    // Create therapeutic journal entry
    const entry = await TherapeuticJournal.create({
      userId,
      promptId,
      promptTitle,
      category,
      responses: new Map(Object.entries(responses)),
      questions: new Map(Object.entries(questions || {})),
      timeSpent,
      moodBefore,
      moodAfter,
      insights,
      nextSteps,
      sessionDate: finalSessionDate,
      emotionalTags,
      therapyGoals,
      progressRating,
      difficultyLevel,
      isPrivate,
      createdAt: sessionCompletedAt
    });

    // Mark prompt as completed for today
    await TherapeuticCompletion.markCompleted(userId, promptId, finalSessionDate);

    // Update user analytics asynchronously
    TherapyAnalytics.updateUserAnalytics(userId).catch(error => {
      console.error('Error updating therapy analytics:', error);
    });

    console.log(`✅ Therapeutic journal entry created for user ${userId}: ${promptTitle}`);

    res.status(201).json({
      success: true,
      data: {
        entry: entry.toJSON()
      },
      message: 'Therapeutic journal entry created successfully'
    });

  } catch (error) {
    console.error('Error creating therapeutic journal entry:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'You have already completed this prompt today'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create therapeutic journal entry'
    });
  }
});

// @desc    Get therapeutic journal entries
// @route   GET /api/therapeutic-journal/entries
// @access  Private
const getEntries = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const {
    page = 1,
    limit = 10,
    category,
    dateFrom,
    dateTo,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = req.query;

  try {
    // Build query
    const query = { userId };
    
    if (category) {
      query.category = category;
    }
    
    if (dateFrom || dateTo) {
      query.createdAt = {};
      if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
      if (dateTo) query.createdAt.$lte = new Date(dateTo);
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Execute query with pagination
    const skip = (page - 1) * parseInt(limit);
    const entries = await TherapeuticJournal.find(query)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    // Get total count for pagination
    const total = await TherapeuticJournal.countDocuments(query);
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: {
        entries,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalEntries: total,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
          limit: parseInt(limit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching therapeutic journal entries:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch therapeutic journal entries'
    });
  }
});

// @desc    Get single therapeutic journal entry
// @route   GET /api/therapeutic-journal/entries/:id
// @access  Private
const getEntryById = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  try {
    const entry = await TherapeuticJournal.findOne({ _id: id, userId }).lean();

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: 'Therapeutic journal entry not found'
      });
    }

    res.json({
      success: true,
      data: { entry }
    });

  } catch (error) {
    console.error('Error fetching therapeutic journal entry:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch therapeutic journal entry'
    });
  }
});

// @desc    Update therapeutic journal entry
// @route   PUT /api/therapeutic-journal/entries/:id
// @access  Private
const updateEntry = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const { moodAfter, insights, nextSteps } = req.body;

  try {
    const entry = await TherapeuticJournal.findOneAndUpdate(
      { _id: id, userId },
      { moodAfter, insights, nextSteps },
      { new: true, runValidators: true }
    );

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: 'Therapeutic journal entry not found'
      });
    }

    res.json({
      success: true,
      data: { entry: entry.toJSON() },
      message: 'Therapeutic journal entry updated successfully'
    });

  } catch (error) {
    console.error('Error updating therapeutic journal entry:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update therapeutic journal entry'
    });
  }
});

// @desc    Delete therapeutic journal entry
// @route   DELETE /api/therapeutic-journal/entries/:id
// @access  Private
const deleteEntry = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  try {
    const entry = await TherapeuticJournal.findOneAndDelete({ _id: id, userId });

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: 'Therapeutic journal entry not found'
      });
    }

    res.json({
      success: true,
      message: 'Therapeutic journal entry deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting therapeutic journal entry:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete therapeutic journal entry'
    });
  }
});

// @desc    Get analytics
// @route   GET /api/therapeutic-journal/analytics
// @access  Private
const getAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = 'month', category } = req.query;

  try {
    const analytics = await TherapeuticJournal.getAnalytics(userId, timeframe);

    res.json({
      success: true,
      data: analytics
    });

  } catch (error) {
    console.error('Error getting therapeutic journal analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get analytics'
    });
  }
});

// @desc    Get insights
// @route   GET /api/therapeutic-journal/insights
// @access  Private
const getInsights = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = 'month' } = req.query;

  try {
    const analytics = await TherapeuticJournal.getAnalytics(userId, timeframe);

    res.json({
      success: true,
      data: {
        insights: analytics.insights
      }
    });

  } catch (error) {
    console.error('Error getting therapeutic journal insights:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get insights'
    });
  }
});

// @desc    Get progress
// @route   GET /api/therapeutic-journal/progress
// @access  Private
const getProgress = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { category } = req.query;

  try {
    const query = { userId };
    if (category) query.category = category;

    const entries = await TherapeuticJournal.find(query);

    // Calculate category progress
    const categoryProgress = [
      {
        category: 'emotion_processing',
        title: 'Emotion Processing',
        completed: entries.filter(e => e.category === 'emotion_processing').length,
        total: 4,
        percentage: 0
      },
      {
        category: 'anxiety_depression',
        title: 'Anxiety & Depression',
        completed: entries.filter(e => e.category === 'anxiety_depression').length,
        total: 5,
        percentage: 0
      },
      {
        category: 'mindfulness_gratitude',
        title: 'Mindfulness & Gratitude',
        completed: entries.filter(e => e.category === 'mindfulness_gratitude').length,
        total: 5,
        percentage: 0
      },
      {
        category: 'cbt_therapy',
        title: 'CBT Therapy',
        completed: entries.filter(e => e.category === 'cbt_therapy').length,
        total: 2,
        percentage: 0
      }
    ];

    // Calculate percentages
    categoryProgress.forEach(cat => {
      cat.percentage = (cat.completed / cat.total) * 100;
    });

    res.json({
      success: true,
      data: { categoryProgress }
    });

  } catch (error) {
    console.error('Error getting therapeutic journal progress:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get progress'
    });
  }
});

// @desc    Get daily completions
// @route   GET /api/therapeutic-journal/daily-completions
// @access  Private
const getDailyCompletions = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { date } = req.query;
  const completionDate = date || new Date().toISOString().split('T')[0];

  try {
    const completedPrompts = await TherapeuticCompletion.getCompletedPrompts(userId, completionDate);

    res.json({
      success: true,
      data: {
        completedPrompts,
        date: completionDate
      }
    });

  } catch (error) {
    console.error('Error getting daily completions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get daily completions'
    });
  }
});

// @desc    Mark prompt as completed
// @route   POST /api/therapeutic-journal/mark-completed
// @access  Private
const markPromptCompleted = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { promptId, date } = req.body;

  if (!promptId) {
    return res.status(400).json({
      success: false,
      message: 'Prompt ID is required'
    });
  }

  try {
    const completion = await TherapeuticCompletion.markCompleted(userId, promptId, date);

    res.json({
      success: true,
      data: {
        completedPrompts: completion.completedPrompts
      },
      message: 'Prompt marked as completed'
    });

  } catch (error) {
    console.error('Error marking prompt as completed:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark prompt as completed'
    });
  }
});

// @desc    Export data
// @route   GET /api/therapeutic-journal/export
// @access  Private
const exportData = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { format = 'json', timeframe = 'all', includeResponses = 'true' } = req.query;

  try {
    const query = { userId };
    
    if (timeframe !== 'all') {
      const startDate = new Date();
      if (timeframe === 'week') {
        startDate.setDate(startDate.getDate() - 7);
      } else if (timeframe === 'month') {
        startDate.setDate(startDate.getDate() - 30);
      }
      query.createdAt = { $gte: startDate };
    }

    const entries = await TherapeuticJournal.find(query).sort({ createdAt: -1 }).lean();

    if (includeResponses === 'false') {
      entries.forEach(entry => {
        delete entry.responses;
      });
    }

    const exportData = {
      exportDate: new Date().toISOString(),
      timeframe,
      totalEntries: entries.length,
      entries
    };

    if (format === 'json') {
      res.json({
        success: true,
        data: exportData
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Only JSON format is currently supported'
      });
    }

  } catch (error) {
    console.error('Error exporting therapeutic journal data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export data'
    });
  }
});

// @desc    Get therapy goal progress
// @route   GET /api/therapeutic-journal/goal-progress
// @access  Private
const getTherapyGoalProgress = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = 'month' } = req.query;

  try {
    const goalProgress = await TherapeuticJournal.getTherapyGoalProgress(userId, timeframe);

    res.json({
      success: true,
      data: {
        goalProgress,
        timeframe
      }
    });

  } catch (error) {
    console.error('Error getting therapy goal progress:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get therapy goal progress'
    });
  }
});

// @desc    Get emotional patterns
// @route   GET /api/therapeutic-journal/emotional-patterns
// @access  Private
const getEmotionalPatterns = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = 'month' } = req.query;

  try {
    const patterns = await TherapeuticJournal.getEmotionalPatterns(userId, timeframe);

    res.json({
      success: true,
      data: {
        patterns,
        timeframe
      }
    });

  } catch (error) {
    console.error('Error getting emotional patterns:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get emotional patterns'
    });
  }
});

// @desc    Flag entry for review
// @route   POST /api/therapeutic-journal/entries/:id/flag
// @access  Private
const flagEntryForReview = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const { reviewNotes } = req.body;

  try {
    const entry = await TherapeuticJournal.findOneAndUpdate(
      { _id: id, userId },
      { 
        flaggedForReview: true,
        reviewNotes: reviewNotes || 'User requested review'
      },
      { new: true }
    );

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: 'Therapeutic journal entry not found'
      });
    }

    res.json({
      success: true,
      data: { entry: entry.toJSON() },
      message: 'Entry flagged for review successfully'
    });

  } catch (error) {
    console.error('Error flagging entry for review:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to flag entry for review'
    });
  }
});

// @desc    Get comprehensive therapy insights
// @route   GET /api/therapeutic-journal/comprehensive-insights
// @access  Private
const getComprehensiveInsights = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = 'month' } = req.query;

  try {
    const [analytics, goalProgress, emotionalPatterns] = await Promise.all([
      TherapeuticJournal.getAnalytics(userId, timeframe),
      TherapeuticJournal.getTherapyGoalProgress(userId, timeframe),
      TherapeuticJournal.getEmotionalPatterns(userId, timeframe)
    ]);

    // Generate comprehensive recommendations
    const recommendations = generateTherapyRecommendations(analytics, goalProgress, emotionalPatterns);

    res.json({
      success: true,
      data: {
        analytics,
        goalProgress,
        emotionalPatterns,
        recommendations,
        timeframe
      }
    });

  } catch (error) {
    console.error('Error getting comprehensive insights:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get comprehensive insights'
    });
  }
});

// Helper function to generate therapy recommendations
const generateTherapyRecommendations = (analytics, goalProgress, emotionalPatterns) => {
  const recommendations = [];

  // Analyze goal progress for recommendations
  Object.entries(goalProgress).forEach(([goal, data]) => {
    if (data.sessions > 0) {
      if (data.trend === 'declining' && data.averageProgress < 5) {
        recommendations.push({
          type: 'attention_needed',
          goal,
          message: `Your progress in ${goal.replace('_', ' ')} may need attention. Consider adjusting your approach or seeking additional support.`,
          priority: 'high'
        });
      } else if (data.trend === 'improving') {
        recommendations.push({
          type: 'celebrate_progress',
          goal,
          message: `Great progress in ${goal.replace('_', ' ')}! Your consistent effort is paying off.`,
          priority: 'positive'
        });
      }
    }
  });

  // Emotional pattern recommendations
  if (emotionalPatterns.frequency) {
    const mostFrequentEmotion = Object.entries(emotionalPatterns.frequency)
      .reduce((a, b) => a[1] > b[1] ? a : b, ['', 0]);
    
    if (mostFrequentEmotion[1] > 3) {
      const moodCorrelation = emotionalPatterns.moodCorrelations[mostFrequentEmotion[0]];
      if (moodCorrelation && moodCorrelation < 3) {
        recommendations.push({
          type: 'emotional_support',
          emotion: mostFrequentEmotion[0],
          message: `You've been experiencing ${mostFrequentEmotion[0]} frequently. Consider exploring coping strategies or discussing this pattern with a counselor.`,
          priority: 'medium'
        });
      }
    }
  }

  // Streak recommendations
  if (analytics.currentStreak === 0) {
    recommendations.push({
      type: 'engagement',
      message: 'Starting a therapeutic journaling routine can be powerful. Try to aim for just 5 minutes today.',
      priority: 'low'
    });
  } else if (analytics.currentStreak >= 7) {
    recommendations.push({
      type: 'celebrate_streak',
      message: `Amazing ${analytics.currentStreak}-day streak! Consider exploring new categories or diving deeper into your insights.`,
      priority: 'positive'
    });
  }

  return recommendations;
};

// @desc    Get therapy history with detailed responses
// @route   GET /api/therapeutic-journal/history
// @access  Private
const getTherapyHistory = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const {
    dateFrom,
    dateTo,
    category,
    promptId,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    includeResponses = 'true',
    searchTerm,
    moodRange,
    progressRange,
    emotionalTags,
    therapyGoals
  } = req.query;

  try {
    // Build comprehensive query
    const query = { userId };
    
    // Date filtering
    if (dateFrom || dateTo) {
      query.createdAt = {};
      if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
      if (dateTo) query.createdAt.$lte = new Date(dateTo);
    }
    
    // Category filtering
    if (category) {
      query.category = category;
    }
    
    // Specific prompt filtering
    if (promptId) {
      query.promptId = promptId;
    }
    
    // Build complex query conditions
    const andConditions = [];
    
    // Mood range filtering
    if (moodRange) {
      const [min, max] = moodRange.split(',').map(Number);
      if (min && max) {
        andConditions.push({
          $or: [
            { moodBefore: { $gte: min, $lte: max } },
            { moodAfter: { $gte: min, $lte: max } }
          ]
        });
      }
    }
    
    // Progress range filtering
    if (progressRange) {
      const [min, max] = progressRange.split(',').map(Number);
      if (min && max) {
        query.progressRating = { $gte: min, $lte: max };
      }
    }
    
    // Emotional tags filtering
    if (emotionalTags) {
      const tags = emotionalTags.split(',');
      query.emotionalTags = { $in: tags };
    }
    
    // Therapy goals filtering
    if (therapyGoals) {
      const goals = therapyGoals.split(',');
      query.therapyGoals = { $in: goals };
    }
    
    // Text search in responses and insights
    if (searchTerm) {
      andConditions.push({
        $or: [
          { insights: { $regex: searchTerm, $options: 'i' } },
          { nextSteps: { $regex: searchTerm, $options: 'i' } },
          { promptTitle: { $regex: searchTerm, $options: 'i' } }
        ]
      });
    }
    
    // Combine all conditions
    if (andConditions.length > 0) {
      query.$and = andConditions;
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Execute query with pagination
    const skip = (page - 1) * parseInt(limit);
    
    let selectFields = '-__v';
    if (includeResponses === 'false') {
      selectFields += ' -responses';
    }
    
    const entries = await TherapeuticJournal.find(query)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit))
      .select(selectFields)
      .lean();

    // Get total count for pagination
    const total = await TherapeuticJournal.countDocuments(query);
    const totalPages = Math.ceil(total / limit);

    // Generate summary statistics for the filtered results
    let summaryStats = [];
    
    try {
      summaryStats = await TherapeuticJournal.aggregate([
        { $match: query },
        {
          $group: {
            _id: null,
            totalEntries: { $sum: 1 },
            totalTimeSpent: { $sum: '$timeSpent' },
            avgMoodBefore: { $avg: '$moodBefore' },
            avgMoodAfter: { $avg: '$moodAfter' },
            avgProgressRating: { $avg: '$progressRating' },
            categoriesUsed: { $addToSet: '$category' },
            emotionalTagsUsed: { $push: '$emotionalTags' },
            therapyGoalsWorked: { $push: '$therapyGoals' },
            earliestDate: { $min: '$createdAt' },
            latestDate: { $max: '$createdAt' }
          }
        }
      ]);
    } catch (aggregationError) {
      console.error('Aggregation error:', aggregationError);
      // Return basic stats without aggregation if there's an error
      summaryStats = [{
        totalEntries: total,
        totalTimeSpent: 0,
        avgMoodBefore: 0,
        avgMoodAfter: 0,
        avgProgressRating: 0,
        categoriesUsed: [],
        emotionalTagsUsed: [],
        therapyGoalsWorked: [],
        earliestDate: null,
        latestDate: null
      }];
    }

    const stats = summaryStats[0] || {
      totalEntries: 0,
      totalTimeSpent: 0,
      avgMoodBefore: 0,
      avgMoodAfter: 0,
      avgProgressRating: 0,
      categoriesUsed: [],
      emotionalTagsUsed: [],
      therapyGoalsWorked: [],
      earliestDate: null,
      latestDate: null
    };

    // Flatten and count emotional tags and therapy goals
    const allEmotionalTags = stats.emotionalTagsUsed.flat().filter(Boolean);
    const allTherapyGoals = stats.therapyGoalsWorked.flat().filter(Boolean);
    
    const emotionalTagFreq = allEmotionalTags.reduce((acc, tag) => {
      acc[tag] = (acc[tag] || 0) + 1;
      return acc;
    }, {});
    
    const therapyGoalFreq = allTherapyGoals.reduce((acc, goal) => {
      acc[goal] = (acc[goal] || 0) + 1;
      return acc;
    }, {});

    res.json({
      success: true,
      data: {
        entries,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalEntries: total,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
          limit: parseInt(limit)
        },
        filters: {
          dateFrom,
          dateTo,
          category,
          promptId,
          searchTerm,
          moodRange,
          progressRange,
          emotionalTags,
          therapyGoals
        },
        summaryStats: {
          ...stats,
          emotionalTagFrequency: emotionalTagFreq,
          therapyGoalFrequency: therapyGoalFreq,
          moodImprovement: stats.avgMoodAfter - stats.avgMoodBefore
        }
      }
    });

  } catch (error) {
    console.error('Error getting therapy history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get therapy history'
    });
  }
});

// @desc    Get therapy timeline (chronological view)
// @route   GET /api/therapeutic-journal/timeline
// @access  Private
const getTherapyTimeline = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { 
    timeframe = 'month', // week, month, quarter, year, all
    granularity = 'day' // day, week, month
  } = req.query;

  try {
    // Calculate date range
    const endDate = new Date();
    let startDate = new Date();
    
    switch (timeframe) {
      case 'week':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'month':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case 'quarter':
        startDate.setDate(startDate.getDate() - 90);
        break;
      case 'year':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
      case 'all':
        startDate = new Date('2020-01-01');
        break;
    }

    // Build aggregation pipeline based on granularity
    let dateGrouping;
    switch (granularity) {
      case 'day':
        dateGrouping = {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        };
        break;
      case 'week':
        dateGrouping = {
          year: { $year: '$createdAt' },
          week: { $week: '$createdAt' }
        };
        break;
      case 'month':
        dateGrouping = {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        };
        break;
    }

    const timeline = await TherapeuticJournal.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          createdAt: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: dateGrouping,
          entries: { $push: '$$ROOT' },
          count: { $sum: 1 },
          totalTimeSpent: { $sum: '$timeSpent' },
          avgMoodBefore: { $avg: '$moodBefore' },
          avgMoodAfter: { $avg: '$moodAfter' },
          avgProgressRating: { $avg: '$progressRating' },
          categories: { $addToSet: '$category' },
          emotionalTags: { $push: '$emotionalTags' },
          therapyGoals: { $push: '$therapyGoals' }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.week': 1 }
      }
    ]);

    res.json({
      success: true,
      data: {
        timeline,
        timeframe,
        granularity,
        dateRange: {
          start: startDate,
          end: endDate
        }
      }
    });

  } catch (error) {
    console.error('Error getting therapy timeline:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get therapy timeline'
    });
  }
});

// @desc    Compare therapy entries (before/after comparison)
// @route   GET /api/therapeutic-journal/compare
// @access  Private
const compareTherapyEntries = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { 
    entryId1, 
    entryId2, 
    promptId, 
    compareType = 'entries' // entries, prompts, categories, timeframes
  } = req.query;

  try {
    let comparisonData = {};

    if (compareType === 'entries' && entryId1 && entryId2) {
      // Compare two specific entries
      const entries = await TherapeuticJournal.find({
        _id: { $in: [entryId1, entryId2] },
        userId
      }).lean();

      if (entries.length !== 2) {
        return res.status(404).json({
          success: false,
          message: 'One or both entries not found'
        });
      }

      comparisonData = {
        entries: entries,
        comparison: {
          moodChange: {
            entry1: entries[0].moodAfter - entries[0].moodBefore,
            entry2: entries[1].moodAfter - entries[1].moodBefore
          },
          progressDifference: entries[1].progressRating - entries[0].progressRating,
          timeDifference: Math.abs(entries[1].timeSpent - entries[0].timeSpent),
          emotionalEvolution: {
            entry1: entries[0].emotionalTags || [],
            entry2: entries[1].emotionalTags || [],
            newTags: (entries[1].emotionalTags || []).filter(tag => 
              !(entries[0].emotionalTags || []).includes(tag)
            ),
            resolvedTags: (entries[0].emotionalTags || []).filter(tag => 
              !(entries[1].emotionalTags || []).includes(tag)
            )
          }
        }
      };

    } else if (compareType === 'prompts' && promptId) {
      // Compare all entries for the same prompt over time
      const promptEntries = await TherapeuticJournal.find({
        userId,
        promptId
      }).sort({ createdAt: 1 }).lean();

      if (promptEntries.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Need at least 2 entries for the same prompt to compare'
        });
      }

      const firstEntry = promptEntries[0];
      const latestEntry = promptEntries[promptEntries.length - 1];

      comparisonData = {
        promptId,
        totalSessions: promptEntries.length,
        timeSpan: latestEntry.createdAt - firstEntry.createdAt,
        firstEntry,
        latestEntry,
        progression: {
          moodImprovement: (latestEntry.moodAfter - latestEntry.moodBefore) - 
                          (firstEntry.moodAfter - firstEntry.moodBefore),
          progressGrowth: latestEntry.progressRating - firstEntry.progressRating,
          responseEvolution: {
            firstResponses: firstEntry.responses,
            latestResponses: latestEntry.responses
          }
        },
        allEntries: promptEntries
      };
    }

    res.json({
      success: true,
      data: comparisonData
    });

  } catch (error) {
    console.error('Error comparing therapy entries:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to compare therapy entries'
    });
  }
});

export {
  createEntry,
  getEntries,
  getEntryById,
  updateEntry,
  deleteEntry,
  getAnalytics,
  getInsights,
  getProgress,
  getDailyCompletions,
  markPromptCompleted,
  exportData,
  getTherapyGoalProgress,
  getEmotionalPatterns,
  flagEntryForReview,
  getComprehensiveInsights,
  getTherapyHistory,
  getTherapyTimeline,
  compareTherapyEntries
};