import express from 'express';
import { query } from 'express-validator';
import { authenticate } from '../middleware/auth.js';
import {
  getDashboardOverview,
  getWellnessMetrics,
  getCurrentStreak,
  getRealTimeUpdates,
  getActivityHeatmap,
  getMotivationalInsights
} from '../controllers/dashboardController.js';

const router = express.Router();

// Apply authentication to all routes
router.use(authenticate);

// @route   GET /api/dashboard/overview
// @desc    Get dashboard overview with key metrics
// @access  Private
router.get('/overview', getDashboardOverview);

// @route   GET /api/dashboard/wellness-metrics
// @desc    Get wellness metrics with trends
// @access  Private
router.get('/wellness-metrics', [
  query('period')
    .optional()
    .isIn(['week', 'month'])
    .withMessage('Period must be week or month')
], getWellnessMetrics);

// @route   GET /api/dashboard/streak
// @desc    Get current streak information
// @access  Private
router.get('/streak', getCurrentStreak);

// @route   GET /api/dashboard/updates
// @desc    Get real-time dashboard updates
// @access  Private
router.get('/updates', [
  query('lastUpdate')
    .optional()
    .isISO8601()
    .withMessage('Last update must be in ISO 8601 format')
], getRealTimeUpdates);

// @route   GET /api/dashboard/heatmap
// @desc    Get activity heatmap data
// @access  Private
router.get('/heatmap', [
  query('year')
    .optional()
    .isInt({ min: 2020, max: 2030 })
    .withMessage('Year must be between 2020 and 2030')
], getActivityHeatmap);

// @route   GET /api/dashboard/insights
// @desc    Get motivational insights
// @access  Private
router.get('/insights', getMotivationalInsights);

export default router;