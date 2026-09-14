import express from 'express';
import { body, param, query } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import {
  createCrisisIntervention,
  updateCrisisIntervention,
  getCrisisInterventions,
  getCrisisInterventionById,
  updateSafetyPlan,
  addImmediateAction,
  addResource,
  getCrisisAnalytics,
  getUserCrisisHistory,
  updateActionEffectiveness
} from '../controllers/crisisInterventionController.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Validation middleware for creating crisis intervention
const createInterventionValidation = [
  body('detectionSource')
    .isIn(['chat_analysis', 'user_report', 'assessment_score', 'behavioral_pattern', 'manual_flag'])
    .withMessage('Invalid detection source'),
  body('severityLevel')
    .isIn(['low', 'medium', 'high', 'emergency'])
    .withMessage('Invalid severity level'),
  body('crisisType')
    .isIn([
      'suicidal_ideation',
      'self_harm',
      'substance_abuse',
      'eating_disorder',
      'domestic_violence',
      'sexual_assault',
      'panic_attack',
      'psychotic_episode',
      'severe_depression',
      'severe_anxiety',
      'academic_crisis',
      'relationship_crisis',
      'other'
    ])
    .withMessage('Invalid crisis type'),
  body('triggers')
    .optional()
    .isArray()
    .withMessage('Triggers must be an array'),
  body('riskFactors')
    .optional()
    .isArray()
    .withMessage('Risk factors must be an array'),
  body('protectiveFactors')
    .optional()
    .isArray()
    .withMessage('Protective factors must be an array')
];

// Validation for immediate action
const addActionValidation = [
  param('crisisId')
    .notEmpty()
    .withMessage('Crisis ID is required'),
  body('action')
    .isIn([
      'safety_planning',
      'emergency_contacts',
      'crisis_hotline',
      'breathing_exercise',
      'grounding_technique',
      'distraction_activity',
      'professional_referral',
      'emergency_services',
      'support_person_contact'
    ])
    .withMessage('Invalid action type'),
  body('completed')
    .optional()
    .isBoolean()
    .withMessage('Completed must be a boolean'),
  body('effectiveness')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('Effectiveness must be between 1 and 10')
];

// Validation for adding resource
const addResourceValidation = [
  param('crisisId')
    .notEmpty()
    .withMessage('Crisis ID is required'),
  body('type')
    .isIn(['hotline', 'website', 'app', 'professional', 'support_group', 'educational'])
    .withMessage('Invalid resource type'),
  body('name')
    .notEmpty()
    .withMessage('Resource name is required'),
  body('urgency')
    .optional()
    .isIn(['immediate', 'within_24h', 'within_week', 'ongoing'])
    .withMessage('Invalid urgency level')
];

// Validation for safety plan
const updateSafetyPlanValidation = [
  param('crisisId')
    .notEmpty()
    .withMessage('Crisis ID is required'),
  body('warningSignsRecognized')
    .optional()
    .isArray()
    .withMessage('Warning signs must be an array'),
  body('copingStrategies')
    .optional()
    .isArray()
    .withMessage('Coping strategies must be an array'),
  body('reasonsToLive')
    .optional()
    .isArray()
    .withMessage('Reasons to live must be an array')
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
  query('severityLevel')
    .optional()
    .isIn(['low', 'medium', 'high', 'emergency'])
    .withMessage('Invalid severity level'),
  query('crisisType')
    .optional()
    .isIn([
      'suicidal_ideation',
      'self_harm',
      'substance_abuse',
      'eating_disorder',
      'domestic_violence',
      'sexual_assault',
      'panic_attack',
      'psychotic_episode',
      'severe_depression',
      'severe_anxiety',
      'academic_crisis',
      'relationship_crisis',
      'other'
    ])
    .withMessage('Invalid crisis type'),
  query('status')
    .optional()
    .isIn(['ongoing', 'stabilized', 'referred', 'escalated', 'resolved'])
    .withMessage('Invalid status'),
  query('sortBy')
    .optional()
    .isIn(['detectionTimestamp', 'severityLevel', 'crisisType'])
    .withMessage('Invalid sort field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc')
];

// Routes

// Create crisis intervention
router.post('/', createInterventionValidation, createCrisisIntervention);

// Get crisis interventions
router.get('/', queryValidation, getCrisisInterventions);

// Get crisis analytics (admin only - should add admin middleware)
router.get('/analytics', getCrisisAnalytics);

// Get user crisis history
router.get('/history', getUserCrisisHistory);

// Get single crisis intervention
router.get('/:crisisId', param('crisisId').notEmpty(), getCrisisInterventionById);

// Update crisis intervention
router.put('/:crisisId', param('crisisId').notEmpty(), updateCrisisIntervention);

// Update safety plan
router.put('/:crisisId/safety-plan', updateSafetyPlanValidation, updateSafetyPlan);

// Add immediate action
router.post('/:crisisId/actions', addActionValidation, addImmediateAction);

// Add resource
router.post('/:crisisId/resources', addResourceValidation, addResource);

// Update action effectiveness
router.put('/:crisisId/actions/:actionIndex', 
  param('crisisId').notEmpty(),
  param('actionIndex').isInt({ min: 0 }),
  body('completed').optional().isBoolean(),
  body('effectiveness').optional().isInt({ min: 1, max: 10 }),
  updateActionEffectiveness
);

export default router;