import express from 'express';
import { body, param, query } from 'express-validator';
import {
  startChatSession,
  endChatSession,
  addMessage,
  updateMood,
  addCrisisIntervention,
  getUserChatSessions,
  getChatSession,
  getUserAnalytics,
  generateWeeklyReport,
  getUserWeeklyReports,
  getWeeklyReport,
  completeRecommendation,
  exportUserData,
  getCrisisSessions,
  getReportsForReview,
  completeProfessionalReview,
  generateAIResponse,
  getAIStatus,
  initializeAIService
} from '../controllers/chatController.js';
import { protect, authorize } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/security.js';

const router = express.Router();

/**
 * @swagger
 * tags:
 *   - name: Chat
 *     description: AI-powered chat and mental health support endpoints
 */

/**
 * @swagger
 * /api/chat/generate:
 *   post:
 *     summary: Generate AI response (public endpoint)
 *     tags: [Chat]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ChatMessage'
 *     responses:
 *       200:
 *         description: AI response generated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ChatResponse'
 *       400:
 *         description: Invalid input
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: AI service error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/chat/sessions:
 *   post:
 *     summary: Start a new chat session
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               sessionType:
 *                 type: string
 *                 enum: [general, crisis, therapy]
 *                 example: general
 *               initialMessage:
 *                 type: string
 *                 example: "I'm feeling anxious today"
 *     responses:
 *       201:
 *         description: Chat session started successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 sessionId:
 *                   type: string
 *                 message:
 *                   type: string
 *   get:
 *     summary: Get user's chat sessions
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Chat sessions retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 sessions:
 *                   type: array
 *                   items:
 *                     type: object
 *                 pagination:
 *                   type: object
 */

/**
 * @swagger
 * /api/chat/sessions/{sessionId}/messages:
 *   post:
 *     summary: Add message to chat session
 *     tags: [Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 example: "I'm having trouble sleeping"
 *               messageType:
 *                 type: string
 *                 enum: [user, ai]
 *                 default: user
 *     responses:
 *       201:
 *         description: Message added successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: object
 *                 aiResponse:
 *                   type: string
 */

// Rate limiters for different operations
const chatLimiter = createRateLimiter(100, 15); // 100 requests per 15 minutes
const messageLimiter = createRateLimiter(200, 15); // 200 messages per 15 minutes
const exportLimiter = createRateLimiter(5, 60); // 5 exports per hour

// Validation rules
const sessionValidation = [
  body('platform')
    .optional()
    .isIn(['mobile', 'web'])
    .withMessage('Platform must be either mobile or web'),
  body('version')
    .optional()
    .matches(/^\d+\.\d+\.\d+$/)
    .withMessage('Version must be in semver format (x.y.z)')
];

const messageValidation = [
  body('id')
    .notEmpty()
    .withMessage('Message ID is required')
    .isLength({ max: 100 })
    .withMessage('Message ID cannot exceed 100 characters'),
  body('text')
    .notEmpty()
    .withMessage('Message text is required')
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message text must be between 1 and 2000 characters'),
  body('sender')
    .isIn(['user', 'vana'])
    .withMessage('Sender must be either user or vana'),
  body('type')
    .optional()
    .isIn(['text', 'suggestion', 'activity', 'urgent'])
    .withMessage('Invalid message type'),
  body('metadata.category')
    .optional()
    .isIn(['breathing', 'sleep', 'anxiety', 'mood', 'general', 'crisis'])
    .withMessage('Invalid message category'),
  body('metadata.priority')
    .optional()
    .isIn(['low', 'medium', 'high'])
    .withMessage('Invalid message priority')
];

const moodValidation = [
  body('mood')
    .isFloat({ min: 1, max: 10 })
    .withMessage('Mood must be a number between 1 and 10'),
  body('notes')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Notes cannot exceed 500 characters')
];

const interventionValidation = [
  body('type')
    .isIn(['breathing', 'grounding', 'resources', 'professional_referral'])
    .withMessage('Invalid intervention type'),
  body('effective')
    .optional()
    .isBoolean()
    .withMessage('Effective must be a boolean value')
];

const aiGenerateValidation = [
  body('message')
    .notEmpty()
    .withMessage('Message is required')
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message must be between 1 and 2000 characters'),
  body('sessionId')
    .optional()
    .matches(/^session_\d+_[a-z0-9]+$/)
    .withMessage('Invalid session ID format'),
  body('conversationHistory')
    .optional()
    .isArray({ max: 50 })
    .withMessage('Conversation history must be an array with max 50 items')
];

const sessionIdValidation = [
  param('sessionId')
    .matches(/^session_\d+_[a-z0-9]+$/)
    .withMessage('Invalid session ID format')
];

const reportValidation = [
  body('weekStart')
    .optional()
    .isISO8601()
    .withMessage('Week start must be a valid ISO 8601 date'),
  body('weekEnd')
    .optional()
    .isISO8601()
    .withMessage('Week end must be a valid ISO 8601 date')
];

// AI Service routes (public access for testing)
router.post('/generate', 
  messageLimiter,
  aiGenerateValidation,
  generateAIResponse
);

router.get('/ai/status', 
  chatLimiter,
  getAIStatus
);

router.post('/ai/initialize', 
  chatLimiter,
  initializeAIService
);

// Apply protection to all other routes
router.use(protect);

// Chat session routes
router.post('/sessions', chatLimiter, sessionValidation, startChatSession);
router.get('/sessions', chatLimiter, getUserChatSessions);
router.get('/sessions/:sessionId', sessionIdValidation, getChatSession);
router.put('/sessions/:sessionId/end', sessionIdValidation, endChatSession);

// Message routes
router.post('/sessions/:sessionId/messages', 
  messageLimiter, 
  sessionIdValidation, 
  messageValidation, 
  addMessage
);

// Mood tracking routes
router.put('/sessions/:sessionId/mood', 
  sessionIdValidation, 
  moodValidation, 
  updateMood
);

// Crisis intervention routes
router.post('/sessions/:sessionId/interventions', 
  sessionIdValidation, 
  interventionValidation, 
  addCrisisIntervention
);

// Analytics routes
router.get('/analytics', 
  chatLimiter,
  [
    query('timeframe')
      .optional()
      .isInt({ min: 1, max: 365 })
      .withMessage('Timeframe must be between 1 and 365 days')
  ],
  getUserAnalytics
);

// Weekly report routes
router.post('/reports/weekly', 
  chatLimiter, 
  reportValidation, 
  generateWeeklyReport
);
router.get('/reports', chatLimiter, getUserWeeklyReports);
router.get('/reports/:reportId', 
  [
    param('reportId')
      .isMongoId()
      .withMessage('Invalid report ID')
  ],
  getWeeklyReport
);

// Recommendation completion
router.put('/reports/:reportId/recommendations/:index/complete',
  [
    param('reportId').isMongoId().withMessage('Invalid report ID'),
    param('index').isInt({ min: 0 }).withMessage('Invalid recommendation index')
  ],
  completeRecommendation
);

// Data export routes
router.get('/export', 
  exportLimiter,
  [
    query('startDate')
      .optional()
      .isISO8601()
      .withMessage('Start date must be a valid ISO 8601 date'),
    query('endDate')
      .optional()
      .isISO8601()
      .withMessage('End date must be a valid ISO 8601 date'),
    query('format')
      .optional()
      .isIn(['json', 'csv'])
      .withMessage('Format must be either json or csv')
  ],
  exportUserData
);

// Admin routes (require admin role)
router.get('/admin/crisis-sessions', 
  authorize('admin', 'counselor'),
  [
    query('timeframe')
      .optional()
      .isInt({ min: 1, max: 168 })
      .withMessage('Timeframe must be between 1 and 168 hours')
  ],
  getCrisisSessions
);

router.get('/admin/review-required', 
  authorize('admin', 'counselor'),
  getReportsForReview
);

router.put('/admin/reports/:reportId/review',
  authorize('admin', 'counselor'),
  [
    param('reportId').isMongoId().withMessage('Invalid report ID'),
    body('notes')
      .optional()
      .isLength({ max: 1000 })
      .withMessage('Notes cannot exceed 1000 characters')
  ],
  completeProfessionalReview
);

// Duplicate routes removed - now placed above authentication middleware

export default router;