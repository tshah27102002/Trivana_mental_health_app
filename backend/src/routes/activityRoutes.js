import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import {
  getDailyActivities,
  completeActivity,
  recordMood,
  getAchievements,
  createCustomActivity,
  getActivityStats,
  getWeeklyBreakdown,
  markAchievementViewed,
  getActivityRecommendations
} from '../controllers/activityController.js';

const router = express.Router();

// Validation error handler middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.path || err.param,
        message: err.msg
      }))
    });
  }
  next();
};

// Apply authentication to all routes
router.use(authenticate);

// @route   GET /api/activities/daily
// @desc    Get daily activities for user
// @access  Private
router.get('/daily', [
  query('date')
    .optional()
    .isISO8601()
    .withMessage('Date must be in ISO 8601 format'),
  handleValidationErrors
], getDailyActivities);

// @route   PUT /api/activities/:activityId/complete
// @desc    Complete an activity
// @access  Private
router.put('/:activityId/complete', [
  param('activityId')
    .isMongoId()
    .withMessage('Invalid activity ID'),
  body('actualDuration')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Actual duration must be a positive integer'),
  body('data')
    .optional()
    .isObject()
    .withMessage('Data must be an object'),
  body('engagement')
    .optional()
    .isObject()
    .withMessage('Engagement must be an object'),
  body('engagement.timeToComplete')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Time to complete must be a non-negative integer'),
  body('engagement.interruptions')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Interruptions must be a non-negative integer'),
  body('engagement.completionQuality')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Completion quality must be between 1 and 5'),
  handleValidationErrors
], completeActivity);

// @route   POST /api/activities/mood
// @desc    Record mood
// @access  Private
router.post('/mood', [
  body('mood')
    .isInt({ min: 1, max: 5 })
    .withMessage('Mood must be between 1 and 5'),
  body('notes')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters'),
  body('timestamp')
    .optional()
    .isISO8601()
    .withMessage('Timestamp must be in ISO 8601 format'),
  handleValidationErrors
], recordMood);

// @route   GET /api/activities/achievements
// @desc    Get user achievements
// @access  Private
router.get('/achievements', [
  query('category')
    .optional()
    .isIn(['wellness', 'academic', 'social', 'mindfulness', 'consistency', 'milestone'])
    .withMessage('Invalid achievement category'),
  query('unlocked')
    .optional()
    .isBoolean()
    .withMessage('Unlocked must be a boolean value')
], getAchievements);

// @route   PUT /api/activities/achievements/:achievementId/view
// @desc    Mark achievement as viewed
// @access  Private
router.put('/achievements/:achievementId/view', [
  param('achievementId')
    .isMongoId()
    .withMessage('Invalid achievement ID')
], markAchievementViewed);

// @route   POST /api/activities/custom
// @desc    Create custom activity
// @access  Private
router.post('/custom', [
  body('type')
    .isIn(['mood', 'exercise', 'sleep', 'study', 'social', 'mindfulness', 'breathing', 'journal', 'chat'])
    .withMessage('Invalid activity type'),
  body('title')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title must be between 1 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('estimatedDuration')
    .optional()
    .isInt({ min: 1, max: 1440 })
    .withMessage('Estimated duration must be between 1 and 1440 minutes'),
  body('points')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Points must be between 1 and 1000'),
  body('scheduledFor')
    .optional()
    .isISO8601()
    .withMessage('Scheduled date must be in ISO 8601 format'),
  body('data')
    .optional()
    .isObject()
    .withMessage('Data must be an object')
], createCustomActivity);

// @route   GET /api/activities/stats
// @desc    Get activity statistics
// @access  Private
router.get('/stats', [
  query('period')
    .optional()
    .isIn(['week', 'month', 'all'])
    .withMessage('Period must be week, month, or all')
], getActivityStats);

// @route   GET /api/activities/weekly
// @desc    Get weekly activity breakdown
// @access  Private
router.get('/weekly', [
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be in ISO 8601 format')
], getWeeklyBreakdown);

// @route   GET /api/activities/recommendations
// @desc    Get activity recommendations
// @access  Private
router.get('/recommendations', getActivityRecommendations);

export default router;