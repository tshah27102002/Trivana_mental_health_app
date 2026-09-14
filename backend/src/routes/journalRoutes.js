import express from 'express';
import {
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
} from '../controllers/journalController.js';

import {
  authenticate,
  requireCompleteProfile
} from '../middleware/auth.js';

import { body, query, param } from 'express-validator';
import { handleValidation } from '../middleware/validation.js';

const router = express.Router();

// All journal routes require authentication
router.use(authenticate);

// Validation schemas
const validateJournalCreation = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title must be between 1 and 100 characters'),
  body('content')
    .trim()
    .isLength({ min: 1, max: 50000 })
    .withMessage('Content must be between 1 and 50,000 characters'),
  body('mood')
    .isIn(['very-sad', 'sad', 'neutral', 'happy', 'very-happy', 'anxious', 'stressed', 'calm', 'excited', 'grateful'])
    .withMessage('Invalid mood value'),
  body('moodIntensity')
    .isInt({ min: 1, max: 10 })
    .withMessage('Mood intensity must be between 1 and 10'),
  body('emotions')
    .optional()
    .isArray()
    .withMessage('Emotions must be an array'),
  body('emotions.*')
    .optional()
    .isIn([
      'joy', 'sadness', 'anger', 'fear', 'surprise', 'disgust',
      'love', 'gratitude', 'hope', 'anxiety', 'stress', 'calm',
      'excitement', 'disappointment', 'pride', 'shame', 'guilt',
      'relief', 'loneliness', 'confidence'
    ])
    .withMessage('Invalid emotion value'),
  body('sleepQuality')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Sleep quality must be between 1 and 10'),
  body('energyLevel')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Energy level must be between 1 and 10'),
  body('stressLevel')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Stress level must be between 1 and 10'),
  body('category')
    .optional()
    .isIn(['daily', 'reflection', 'gratitude', 'goal', 'challenge', 'achievement', 'dream', 'memory', 'therapy', 'other'])
    .withMessage('Invalid category'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  body('tags.*')
    .optional()
    .trim()
    .isLength({ min: 1, max: 30 })
    .withMessage('Each tag must be between 1 and 30 characters'),
  body('isPrivate')
    .optional()
    .isBoolean()
    .withMessage('isPrivate must be a boolean'),
  body('location.coordinates')
    .optional()
    .isArray({ min: 2, max: 2 })
    .withMessage('Location coordinates must be an array of [longitude, latitude]'),
  body('location.coordinates.*')
    .optional()
    .isFloat()
    .withMessage('Coordinates must be numbers'),
  body('reminderDate')
    .optional()
    .isISO8601()
    .withMessage('Reminder date must be a valid ISO 8601 date'),
  handleValidation
];

const validateJournalUpdate = [
  param('id')
    .isMongoId()
    .withMessage('Invalid journal ID'),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title must be between 1 and 100 characters'),
  body('content')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50000 })
    .withMessage('Content must be between 1 and 50,000 characters'),
  body('mood')
    .optional()
    .isIn(['very-sad', 'sad', 'neutral', 'happy', 'very-happy', 'anxious', 'stressed', 'calm', 'excited', 'grateful'])
    .withMessage('Invalid mood value'),
  body('moodIntensity')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Mood intensity must be between 1 and 10'),
  body('emotions')
    .optional()
    .isArray()
    .withMessage('Emotions must be an array'),
  body('sleepQuality')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Sleep quality must be between 1 and 10'),
  body('energyLevel')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Energy level must be between 1 and 10'),
  body('stressLevel')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Stress level must be between 1 and 10'),
  body('category')
    .optional()
    .isIn(['daily', 'reflection', 'gratitude', 'goal', 'challenge', 'achievement', 'dream', 'memory', 'therapy', 'other'])
    .withMessage('Invalid category'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  body('isPrivate')
    .optional()
    .isBoolean()
    .withMessage('isPrivate must be a boolean'),
  handleValidation
];

const validateGetJournals = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50'),
  query('sortBy')
    .optional()
    .isIn(['entryDate', 'createdAt', 'updatedAt', 'mood', 'title', 'wordCount'])
    .withMessage('Invalid sort field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc'),
  query('category')
    .optional()
    .isIn(['daily', 'reflection', 'gratitude', 'goal', 'challenge', 'achievement', 'dream', 'memory', 'therapy', 'other'])
    .withMessage('Invalid category'),
  query('mood')
    .optional()
    .isIn(['very-sad', 'sad', 'neutral', 'happy', 'very-happy', 'anxious', 'stressed', 'calm', 'excited', 'grateful'])
    .withMessage('Invalid mood value'),
  query('startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid ISO 8601 date'),
  query('endDate')
    .optional()
    .isISO8601()
    .withMessage('End date must be a valid ISO 8601 date'),
  query('favorites')
    .optional()
    .isBoolean()
    .withMessage('Favorites must be a boolean'),
  query('archived')
    .optional()
    .isBoolean()
    .withMessage('Archived must be a boolean'),
  handleValidation
];

const validateJournalId = [
  param('id')
    .isMongoId()
    .withMessage('Invalid journal ID'),
  handleValidation
];

const validateSearch = [
  query('q')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Search query must be between 2 and 100 characters'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('Limit must be between 1 and 20'),
  handleValidation
];

const validateStats = [
  query('days')
    .optional()
    .isInt({ min: 1, max: 365 })
    .withMessage('Days must be between 1 and 365'),
  handleValidation
];

const validateRandomJournal = [
  query('excludeRecent')
    .optional()
    .isInt({ min: 0, max: 365 })
    .withMessage('excludeRecent must be between 0 and 365 days'),
  handleValidation
];

// Routes

// GET /api/journals/stats - Get journal statistics
router.get('/stats', validateStats, getJournalStats);

// GET /api/journals/search - Search journals
router.get('/search', validateSearch, searchJournals);

// GET /api/journals/random - Get random journal for reflection
router.get('/random', validateRandomJournal, getRandomJournal);

// GET /api/journals - Get all journals for user
router.get('/', validateGetJournals, getJournals);

// POST /api/journals - Create new journal entry
router.post('/', requireCompleteProfile, validateJournalCreation, createJournal);

// GET /api/journals/:id - Get specific journal entry
router.get('/:id', validateJournalId, getJournal);

// PUT /api/journals/:id - Update journal entry
router.put('/:id', validateJournalUpdate, updateJournal);

// DELETE /api/journals/:id - Delete journal entry
router.delete('/:id', validateJournalId, deleteJournal);

// PATCH /api/journals/:id/favorite - Toggle favorite status
router.patch('/:id/favorite', validateJournalId, toggleFavorite);

// PATCH /api/journals/:id/archive - Toggle archive status
router.patch('/:id/archive', validateJournalId, toggleArchive);

export default router;