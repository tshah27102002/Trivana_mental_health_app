import express from 'express';
import {
  getUserAssessments,
  getAssessmentById,
  retakeAssessment,
  getAssessmentStats,
  getRecommendations
} from '../controllers/assessmentController.js';

import {
  getLifestyleAssessments,
  getLifestyleAssessmentById,
  retakeLifestyleAssessment,
  getLifestyleStats,
  getLifestyleRecommendations
} from '../controllers/lifestyleAssessmentController.js';

import {
  authenticate,
  requireCompleteProfile,
  requireStressAssessment,
  requireLifestyleAssessment
} from '../middleware/auth.js';

import { validateLifestyleAssessment } from '../middleware/validation.js';

const router = express.Router();

// All assessment routes require authentication and complete profile
router.use(authenticate);
router.use(requireCompleteProfile);

// Get user's assessment history
router.get('/', getUserAssessments);

// Get specific assessment
router.get('/:assessmentId', getAssessmentById);

// Retake stress assessment
router.post('/retake', retakeAssessment);

// Get assessment statistics (requires at least one completed assessment)
router.get('/stats/overview', requireStressAssessment, getAssessmentStats);

// Get personalized recommendations
router.get('/recommendations', requireStressAssessment, getRecommendations);

// Lifestyle Assessment Routes
router.get('/lifestyle', getLifestyleAssessments);
router.get('/lifestyle/:id', getLifestyleAssessmentById);
router.post('/lifestyle/retake', validateLifestyleAssessment, retakeLifestyleAssessment);
router.get('/lifestyle/stats/overview', requireLifestyleAssessment, getLifestyleStats);
router.get('/lifestyle/recommendations', requireLifestyleAssessment, getLifestyleRecommendations);

export default router;