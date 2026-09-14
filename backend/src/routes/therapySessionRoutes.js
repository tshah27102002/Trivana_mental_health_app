import express from 'express';
import { body, param, query } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import {
  createTherapySession,
  updateTherapySession,
  getTherapySessions,
  getTherapySessionById,
  deleteTherapySession,
  getTherapySessionAnalytics,
  getTechniqueEffectiveness,
  addSessionInsight,
  updateActivityCompletion
} from '../controllers/therapySessionController.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Validation middleware for creating therapy session
const createSessionValidation = [
  body('sessionType')
    .isIn([
      'therapeutic_journal',
      'guided_meditation',
      'breathing_exercise',
      'mood_tracking',
      'crisis_intervention',
      'assessment_completion',
      'goal_setting',
      'progress_review',
      'educational_content',
      'peer_support'
    ])
    .withMessage('Invalid session type'),
  body('preSessionState.mood')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Mood must be between 1 and 10'),
  body('preSessionState.anxiety')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Anxiety must be between 1 and 10'),
  body('preSessionState.stress')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Stress must be between 1 and 10'),
  body('preSessionState.energy')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Energy must be between 1 and 10'),
  body('techniques')
    .optional()
    .isArray()
    .withMessage('Techniques must be an array'),
  body('techniques.*')
    .optional()
    .isIn([
      'cognitive_restructuring',
      'mindfulness',
      'grounding',
      'progressive_relaxation',
      'breathing_exercises',
      'behavioral_activation',
      'exposure_therapy',
      'acceptance_commitment',
      'dialectical_behavior',
      'interpersonal_therapy'
    ])
    .withMessage('Invalid technique')
];

// Validation middleware for updating therapy session
const updateSessionValidation = [
  param('sessionId')
    .notEmpty()
    .withMessage('Session ID is required'),
  body('postSessionState.mood')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Mood must be between 1 and 10'),
  body('postSessionState.anxiety')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Anxiety must be between 1 and 10'),
  body('postSessionState.stress')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Stress must be between 1 and 10'),
  body('postSessionState.energy')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Energy must be between 1 and 10'),
  body('postSessionState.helpfulness')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Helpfulness must be between 1 and 10'),
  body('completed')
    .optional()
    .isBoolean()
    .withMessage('Completed must be a boolean')
];

// Validation for adding insights
const addInsightValidation = [
  param('sessionId')
    .notEmpty()
    .withMessage('Session ID is required'),
  body('content')
    .notEmpty()
    .isLength({ max: 1000 })
    .withMessage('Insight content is required and must be less than 1000 characters'),
  body('category')
    .isIn(['emotional', 'behavioral', 'cognitive', 'relational', 'situational'])
    .withMessage('Invalid insight category')
];

// Validation for updating activity
const updateActivityValidation = [
  param('sessionId')
    .notEmpty()
    .withMessage('Session ID is required'),
  param('activityIndex')
    .isInt({ min: 0 })
    .withMessage('Activity index must be a non-negative integer'),
  body('completed')
    .optional()
    .isBoolean()
    .withMessage('Completed must be a boolean'),
  body('rating')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Rating must be between 1 and 10'),
  body('duration')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Duration must be a non-negative integer')
];

// Query validation
const queryValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  query('sessionType')
    .optional()
    .isIn([
      'therapeutic_journal',
      'guided_meditation',
      'breathing_exercise',
      'mood_tracking',
      'crisis_intervention',
      'assessment_completion',
      'goal_setting',
      'progress_review',
      'educational_content',
      'peer_support'
    ])
    .withMessage('Invalid session type'),
  query('completed')
    .optional()
    .isBoolean()
    .withMessage('Completed must be a boolean'),
  query('sortBy')
    .optional()
    .isIn(['startTime', 'endTime', 'sessionType', 'duration'])
    .withMessage('Invalid sort field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc')
];

// Routes

// Create therapy session
router.post('/', createSessionValidation, createTherapySession);

// Get therapy sessions
router.get('/', queryValidation, getTherapySessions);

// Get therapy session analytics
router.get('/analytics', getTherapySessionAnalytics);

// Get technique effectiveness
router.get('/techniques/:technique/effectiveness', 
  param('technique').isIn([
    'cognitive_restructuring',
    'mindfulness',
    'grounding',
    'progressive_relaxation',
    'breathing_exercises',
    'behavioral_activation',
    'exposure_therapy',
    'acceptance_commitment',
    'dialectical_behavior',
    'interpersonal_therapy'
  ]).withMessage('Invalid technique'),
  getTechniqueEffectiveness
);

// Get single therapy session
router.get('/:sessionId', param('sessionId').notEmpty(), getTherapySessionById);

// Update therapy session
router.put('/:sessionId', updateSessionValidation, updateTherapySession);

// Delete therapy session
router.delete('/:sessionId', param('sessionId').notEmpty(), deleteTherapySession);

// Add insight to session
router.post('/:sessionId/insights', addInsightValidation, addSessionInsight);

// Update activity completion
router.put('/:sessionId/activities/:activityIndex', updateActivityValidation, updateActivityCompletion);

export default router;