import Journal from '../models/Journal.js';
import User from '../models/User.js';
import logger from '../config/logger.js';
import mongoose from 'mongoose';
import { awardActivityReward } from '../utils/rewardHelpers.js';

// @desc    Create a new journal entry
// @route   POST /api/journals
// @access  Private
const createJournal = async (req, res) => {
  try {
    const {
      title,
      content,
      mood,
      moodIntensity,
      emotions = [],
      sleepQuality,
      energyLevel,
      stressLevel,
      category = 'daily',
      tags = [],
      isPrivate = true,
      location,
      weather,
      promptUsed,
      reminderDate
    } = req.body;

    // Validate required fields
    if (!title || !content || !mood || !moodIntensity) {
      return res.status(400).json({
        success: false,
        message: 'Title, content, mood, and mood intensity are required'
      });
    }

    // Create journal entry
    const journal = await Journal.create({
      title: title.trim(),
      content: content.trim(),
      userId: req.user.id,
      mood,
      moodIntensity,
      emotions,
      sleepQuality,
      energyLevel,
      stressLevel,
      category,
      tags: tags.map(tag => tag.toLowerCase().trim()),
      isPrivate,
      location,
      weather,
      promptUsed,
      reminderDate,
      entryDate: new Date()
    });

    await journal.populate('userId', 'firstName lastName');

    logger.info(`Journal entry created: ${journal._id} by user: ${req.user.id}`);

    // Award rewards for completing journal entry
    let rewardData = null;
    let rewardError = null;
    try {
      rewardData = await awardActivityReward(
        req.user.id,
        'journal',
        journal._id
      );
      logger.info(
        `Awarded rewards for journal: +${rewardData.gemsEarned} gems, +${rewardData.xpEarned} XP`
      );
    } catch (error) {
      // Store error message to return to frontend (e.g., daily limit reached)
      rewardError = error.message;
      logger.warn(
        `Failed to award rewards for journal ${journal._id}: ${rewardError}`
      );
      // Don't fail the request if rewards fail - journal still saved successfully
    }

    res.status(201).json({
      success: true,
      message: 'Journal entry created successfully',
      data: {
        journal,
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
          : null,
        rewardError // Include reward error message for frontend to display
      }
    });
  } catch (error) {
    logger.error(`Create journal error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to create journal entry',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// @desc    Get all journal entries for user
// @route   GET /api/journals
// @access  Private
const getJournals = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      sortBy = 'entryDate',
      sortOrder = 'desc',
      category,
      mood,
      tags,
      search,
      startDate,
      endDate,
      favorites,
      archived = false
    } = req.query;

    // Build query
    const query = {
      userId: req.user.id,
      isArchived: archived === 'true'
    };

    // Add filters
    if (category) query.category = category;
    if (mood) query.mood = mood;
    if (tags) {
      const tagArray = tags.split(',').map(tag => tag.trim().toLowerCase());
      query.tags = { $in: tagArray };
    }
    if (favorites === 'true') query.isFavorite = true;
    
    // Date range filter
    if (startDate || endDate) {
      query.entryDate = {};
      if (startDate) query.entryDate.$gte = new Date(startDate);
      if (endDate) query.entryDate.$lte = new Date(endDate);
    }

    // Text search
    if (search) {
      query.$text = { $search: search };
    }

    // Calculate pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Execute query with pagination
    const [journals, total] = await Promise.all([
      Journal.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limitNum)
        .populate('userId', 'firstName lastName'),
      Journal.countDocuments(query)
    ]);

    // Calculate pagination info
    const totalPages = Math.ceil(total / limitNum);
    const hasNextPage = pageNum < totalPages;
    const hasPrevPage = pageNum > 1;

    res.status(200).json({
      success: true,
      data: {
        journals,
        pagination: {
          currentPage: pageNum,
          totalPages,
          totalEntries: total,
          hasNextPage,
          hasPrevPage,
          limit: limitNum
        }
      }
    });
  } catch (error) {
    logger.error(`Get journals error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve journal entries'
    });
  }
};

// @desc    Get single journal entry
// @route   GET /api/journals/:id
// @access  Private
const getJournal = async (req, res) => {
  try {
    const journal = await Journal.findOne({
      _id: req.params.id,
      userId: req.user.id
    }).populate('userId', 'firstName lastName');

    if (!journal) {
      return res.status(404).json({
        success: false,
        message: 'Journal entry not found'
      });
    }

    res.status(200).json({
      success: true,
      data: { journal }
    });
  } catch (error) {
    logger.error(`Get journal error: ${error.message}`);
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid journal ID format'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve journal entry'
    });
  }
};

// @desc    Update journal entry
// @route   PUT /api/journals/:id
// @access  Private
const updateJournal = async (req, res) => {
  try {
    const journal = await Journal.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!journal) {
      return res.status(404).json({
        success: false,
        message: 'Journal entry not found'
      });
    }

    // Create version before updating
    journal.createVersion('User edit');

    // Update allowed fields
    const allowedUpdates = [
      'title', 'content', 'mood', 'moodIntensity', 'emotions',
      'sleepQuality', 'energyLevel', 'stressLevel', 'category',
      'tags', 'isPrivate', 'location', 'weather', 'reminderDate'
    ];

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'tags') {
          journal[field] = req.body[field].map(tag => tag.toLowerCase().trim());
        } else if (field === 'title' || field === 'content') {
          journal[field] = req.body[field].trim();
        } else {
          journal[field] = req.body[field];
        }
      }
    });

    await journal.save();
    await journal.populate('userId', 'firstName lastName');

    logger.info(`Journal entry updated: ${journal._id} by user: ${req.user.id}`);

    res.status(200).json({
      success: true,
      message: 'Journal entry updated successfully',
      data: { journal }
    });
  } catch (error) {
    logger.error(`Update journal error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update journal entry'
    });
  }
};

// @desc    Delete journal entry
// @route   DELETE /api/journals/:id
// @access  Private
const deleteJournal = async (req, res) => {
  try {
    const journal = await Journal.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!journal) {
      return res.status(404).json({
        success: false,
        message: 'Journal entry not found'
      });
    }

    logger.info(`Journal entry deleted: ${req.params.id} by user: ${req.user.id}`);

    res.status(200).json({
      success: true,
      message: 'Journal entry deleted successfully'
    });
  } catch (error) {
    logger.error(`Delete journal error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to delete journal entry'
    });
  }
};

// @desc    Toggle favorite status
// @route   PATCH /api/journals/:id/favorite
// @access  Private
const toggleFavorite = async (req, res) => {
  try {
    const journal = await Journal.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!journal) {
      return res.status(404).json({
        success: false,
        message: 'Journal entry not found'
      });
    }

    await journal.toggleFavorite();

    res.status(200).json({
      success: true,
      message: `Journal entry ${journal.isFavorite ? 'added to' : 'removed from'} favorites`,
      data: { isFavorite: journal.isFavorite }
    });
  } catch (error) {
    logger.error(`Toggle favorite error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update favorite status'
    });
  }
};

// @desc    Archive/unarchive journal entry
// @route   PATCH /api/journals/:id/archive
// @access  Private
const toggleArchive = async (req, res) => {
  try {
    const { archive = true } = req.body;
    
    const journal = await Journal.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!journal) {
      return res.status(404).json({
        success: false,
        message: 'Journal entry not found'
      });
    }

    if (archive) {
      await journal.archive();
    } else {
      await journal.unarchive();
    }

    res.status(200).json({
      success: true,
      message: `Journal entry ${archive ? 'archived' : 'unarchived'} successfully`,
      data: { isArchived: journal.isArchived }
    });
  } catch (error) {
    logger.error(`Toggle archive error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update archive status'
    });
  }
};

// @desc    Get journal statistics
// @route   GET /api/journals/stats
// @access  Private
const getJournalStats = async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const userId = mongoose.Types.ObjectId(req.user.id);

    // Get basic stats
    const [
      totalEntries,
      recentEntries,
      averageWordCount,
      moodDistribution,
      popularTags,
      moodTrends
    ] = await Promise.all([
      Journal.countDocuments({ userId, isArchived: false }),
      Journal.countDocuments({ 
        userId, 
        isArchived: false,
        entryDate: { $gte: startDate }
      }),
      Journal.aggregate([
        { $match: { userId, isArchived: false } },
        { $group: { _id: null, avgWords: { $avg: '$wordCount' } } }
      ]),
      Journal.aggregate([
        { $match: { userId, isArchived: false } },
        { $group: { _id: '$mood', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      Journal.getPopularTags(req.user.id, 10),
      Journal.getMoodTrends(req.user.id, parseInt(days))
    ]);

    // Calculate streaks
    const streakData = await calculateJournalStreak(req.user.id);

    res.status(200).json({
      success: true,
      data: {
        overview: {
          totalEntries,
          recentEntries,
          averageWordCount: averageWordCount[0]?.avgWords || 0,
          currentStreak: streakData.currentStreak,
          longestStreak: streakData.longestStreak
        },
        moodDistribution,
        popularTags,
        moodTrends,
        periodDays: parseInt(days)
      }
    });
  } catch (error) {
    logger.error(`Get journal stats error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve journal statistics'
    });
  }
};

// @desc    Search journals
// @route   GET /api/journals/search
// @access  Private
const searchJournals = async (req, res) => {
  try {
    const { q, limit = 10 } = req.query;

    if (!q || q.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters long'
      });
    }

    const journals = await Journal.find({
      userId: req.user.id,
      isArchived: false,
      $text: { $search: q }
    })
    .select('title content mood entryDate category tags')
    .sort({ score: { $meta: 'textScore' }, entryDate: -1 })
    .limit(parseInt(limit));

    res.status(200).json({
      success: true,
      data: {
        journals,
        query: q,
        count: journals.length
      }
    });
  } catch (error) {
    logger.error(`Search journals error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to search journal entries'
    });
  }
};

// @desc    Get random journal entry (for reflection)
// @route   GET /api/journals/random
// @access  Private
const getRandomJournal = async (req, res) => {
  try {
    const { excludeRecent = 7 } = req.query;
    const excludeDate = new Date();
    excludeDate.setDate(excludeDate.getDate() - parseInt(excludeRecent));

    const journals = await Journal.aggregate([
      {
        $match: {
          userId: mongoose.Types.ObjectId(req.user.id),
          isArchived: false,
          entryDate: { $lt: excludeDate }
        }
      },
      { $sample: { size: 1 } }
    ]);

    if (journals.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No journal entries found for reflection'
      });
    }

    await Journal.populate(journals, {
      path: 'userId',
      select: 'firstName lastName'
    });

    res.status(200).json({
      success: true,
      data: { journal: journals[0] }
    });
  } catch (error) {
    logger.error(`Get random journal error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to get random journal entry'
    });
  }
};

// Helper function to calculate journal streaks
const calculateJournalStreak = async (userId) => {
  try {
    const journals = await Journal.find({
      userId,
      isArchived: false
    })
    .select('entryDate')
    .sort({ entryDate: -1 });

    if (journals.length === 0) {
      return { currentStreak: 0, longestStreak: 0 };
    }

    // Group entries by date
    const entriesByDate = {};
    journals.forEach(journal => {
      const dateKey = journal.entryDate.toISOString().split('T')[0];
      entriesByDate[dateKey] = true;
    });

    const dates = Object.keys(entriesByDate).sort().reverse();
    
    // Calculate current streak
    let currentStreak = 0;
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    // Check if today or yesterday has entry
    if (entriesByDate[today] || entriesByDate[yesterday]) {
      const checkDate = entriesByDate[today] ? today : yesterday;
      const currentDate = new Date(checkDate);
      
      while (true) {
        const dateStr = currentDate.toISOString().split('T')[0];
        if (entriesByDate[dateStr]) {
          currentStreak++;
          currentDate.setDate(currentDate.getDate() - 1);
        } else {
          break;
        }
      }
    }

    // Calculate longest streak
    let longestStreak = 0;
    let tempStreak = 0;
    
    for (let i = 0; i < dates.length; i++) {
      if (i === 0) {
        tempStreak = 1;
      } else {
        const currentDate = new Date(dates[i]);
        const prevDate = new Date(dates[i - 1]);
        const diffTime = prevDate - currentDate;
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        
        if (diffDays === 1) {
          tempStreak++;
        } else {
          longestStreak = Math.max(longestStreak, tempStreak);
          tempStreak = 1;
        }
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);

    return { currentStreak, longestStreak };
  } catch (error) {
    logger.error(`Calculate streak error: ${error.message}`);
    return { currentStreak: 0, longestStreak: 0 };
  }
};

export {
  createJournal,
  getJournals,
  getJournal,
  updateJournal,
  deleteJournal,
  toggleFavorite,
  toggleArchive,
  getJournalStats,
  searchJournals,
  getRandomJournal
};