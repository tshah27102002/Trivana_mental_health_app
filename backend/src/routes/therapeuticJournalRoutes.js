import express from 'express';
import { body, param, query } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import {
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
} from '../controllers/therapeuticJournalController.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   - name: Therapeutic Journal
 *     description: Therapeutic journaling and mental health tracking endpoints
 */

// All routes require authentication
router.use(authenticate);

// Validation middleware
const createEntryValidation = [
  body('promptId')
    .notEmpty()
    .withMessage('Prompt ID is required'),
  body('promptTitle')
    .notEmpty()
    .withMessage('Prompt title is required'),
  body('category')
    .isIn(['emotion_processing', 'anxiety_depression', 'mindfulness_gratitude', 'cbt_therapy', 'trauma_healing', 'relationship_dynamics'])
    .withMessage('Invalid category'),
  body('responses')
    .isObject()
    .withMessage('Responses must be an object')
    .custom((responses) => {
      // Validate that responses is not empty
      if (Object.keys(responses).length === 0) {
        throw new Error('Responses cannot be empty');
      }
      
      // Validate that all response values are strings and not empty
      for (const [key, value] of Object.entries(responses)) {
        if (typeof value !== 'string' || value.trim().length === 0) {
          throw new Error(`Response for question ${key} must be a non-empty string`);
        }
        if (value.length > 5000) {
          throw new Error(`Response for question ${key} is too long (max 5000 characters)`);
        }
      }
      return true;
    }),
  body('timeSpent')
    .isInt({ min: 1, max: 7200 })
    .withMessage('Time spent must be between 1 and 7200 seconds'),
  body('moodBefore')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Mood before must be between 1 and 5'),
  body('moodAfter')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Mood after must be between 1 and 5'),
  body('insights')
    .optional()
    .isLength({ max: 2000 })
    .withMessage('Insights must be less than 2000 characters'),
  body('nextSteps')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Next steps must be less than 1000 characters'),
  body('emotionalTags')
    .optional()
    .isArray()
    .withMessage('Emotional tags must be an array'),
  body('emotionalTags.*')
    .optional()
    .isIn(['hopeful', 'anxious', 'grateful', 'frustrated', 'calm', 'stressed', 'confident', 'overwhelmed', 'peaceful', 'excited', 'sad', 'angry', 'content', 'worried', 'motivated'])
    .withMessage('Invalid emotional tag'),
  body('therapyGoals')
    .optional()
    .isArray()
    .withMessage('Therapy goals must be an array'),
  body('therapyGoals.*')
    .optional()
    .isIn(['stress_management', 'emotion_regulation', 'sleep_improvement', 'relationship_skills', 'academic_performance', 'self_esteem', 'anxiety_reduction', 'depression_support', 'mindfulness_practice', 'trauma_processing'])
    .withMessage('Invalid therapy goal'),
  body('progressRating')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Progress rating must be between 1 and 10'),
  body('difficultyLevel')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Difficulty level must be between 1 and 5'),
  body('isPrivate')
    .optional()
    .isBoolean()
    .withMessage('isPrivate must be a boolean')
];

const updateEntryValidation = [
  param('id')
    .isMongoId()
    .withMessage('Invalid entry ID'),
  body('moodAfter')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Mood after must be between 1 and 5'),
  body('insights')
    .optional()
    .isLength({ max: 2000 })
    .withMessage('Insights must be less than 2000 characters'),
  body('nextSteps')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Next steps must be less than 1000 characters')
];

const queryValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('category')
    .optional()
    .isIn(['emotion_processing', 'anxiety_depression', 'mindfulness_gratitude', 'cbt_therapy', 'trauma_healing', 'relationship_dynamics'])
    .withMessage('Invalid category'),
  query('sortBy')
    .optional()
    .isIn(['createdAt', 'timeSpent', 'category'])
    .withMessage('Invalid sort field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc')
];

// Routes
router.post('/entries', createEntryValidation, createEntry);
router.get('/entries', queryValidation, getEntries);
router.get('/entries/:id', param('id').isMongoId(), getEntryById);
router.put('/entries/:id', updateEntryValidation, updateEntry);
router.delete('/entries/:id', param('id').isMongoId(), deleteEntry);

router.get('/analytics', getAnalytics);
router.get('/insights', getInsights);
router.get('/progress', getProgress);
router.get('/daily-completions', getDailyCompletions);
router.post('/mark-completed', 
  body('promptId').notEmpty().withMessage('Prompt ID is required'),
  markPromptCompleted
);
router.get('/export', exportData);

// Advanced analytics routes
router.get('/goal-progress', getTherapyGoalProgress);
router.get('/emotional-patterns', getEmotionalPatterns);
router.get('/comprehensive-insights', getComprehensiveInsights);

// Entry management routes
router.post('/entries/:id/flag', param('id').isMongoId(), flagEntryForReview);

// Therapy history and timeline routes
router.get('/history', 
  query('dateFrom').optional().isISO8601().withMessage('Invalid date format'),
  query('dateTo').optional().isISO8601().withMessage('Invalid date format'),
  query('category').optional().isIn(['emotion_processing', 'anxiety_depression', 'mindfulness_gratitude', 'cbt_therapy', 'trauma_healing', 'relationship_dynamics']),
  query('moodRange').optional().matches(/^\d+,\d+$/).withMessage('Mood range must be in format "min,max"'),
  query('progressRange').optional().matches(/^\d+,\d+$/).withMessage('Progress range must be in format "min,max"'),
  query('includeResponses').optional().isBoolean(),
  getTherapyHistory
);

router.get('/timeline',
  query('timeframe').optional().isIn(['week', 'month', 'quarter', 'year', 'all']),
  query('granularity').optional().isIn(['day', 'week', 'month']),
  getTherapyTimeline
);

router.get('/compare',
  query('compareType').optional().isIn(['entries', 'prompts', 'categories', 'timeframes']),
  query('entryId1').optional().isMongoId(),
  query('entryId2').optional().isMongoId(),
  compareTherapyEntries
);

export default router;