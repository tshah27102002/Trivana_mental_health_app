import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  register,
  login,
  getMe,
  updatePersonalInfo,
  updateAcademicInfo,
  updatePrimaryConcerns,
  submitLifestyleAssessment,
  updateAddress,
  updateCommunicationPreferences,
  updateOnboardingResponses,
  forgotPassword,
  resetPassword,
  resetPasswordWithCode,
  verifyEmail,
  resendVerificationCode,
  logout
} from '../controllers/authController.js';

// Development auth controller for testing
import { devLogin, getDevMe } from '../controllers/devAuthController.js';

// Temporary auth controller to bypass MongoDB issues
import { tempLogin, getTempMe } from '../controllers/tempAuthController.js';

import {
  validateRegister,
  validateLogin,
  validateAcademicInfo,
  validatePrimaryConcerns,
  validateLifestyleAssessment,
  validateCommunicationPrefs,
  validateForgotPassword,
  validateResetPassword
} from '../middleware/validation.js';

import { authenticate } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     RegisterRequest:
 *       type: object
 *       required:
 *         - email
 *         - password
 *         - firstName
 *         - lastName
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *           example: "john.doe@example.com"
 *         password:
 *           type: string
 *           minimum: 8
 *           example: "SecurePassword123!"
 *         firstName:
 *           type: string
 *           example: "John"
 *         lastName:
 *           type: string
 *           example: "Doe"
 *     LoginRequest:
 *       type: object
 *       required:
 *         - email
 *         - password
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *           example: "john.doe@example.com"
 *         password:
 *           type: string
 *           example: "SecurePassword123!"
 * tags:
 *   - name: Authentication
 *     description: User authentication endpoints
 */

// Rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts per window per IP
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 password reset attempts per hour per IP
  message: {
    success: false,
    message: 'Too many password reset attempts. Please try again in 1 hour.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *     responses:
 *       201:
 *         description: User registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Invalid input or user already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       429:
 *         description: Too many requests
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       429:
 *         description: Too many requests
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Request password reset
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "john.doe@example.com"
 *     responses:
 *       200:
 *         description: Password reset email sent
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Password reset email sent"
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/auth/verify-email:
 *   post:
 *     summary: Verify user email
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - verificationCode
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               verificationCode:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Email verified successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Email verified successfully"
 */

// Public routes
router.post('/register', authLimiter, validateRegister, register);
router.post('/login', authLimiter, validateLogin, login);
router.post('/forgot-password', passwordResetLimiter, validateForgotPassword, forgotPassword);
router.put('/reset-password/:resetToken', authLimiter, validateResetPassword, resetPassword);
router.post('/reset-password-code', authLimiter, resetPasswordWithCode);
router.post('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerificationCode);

// Development routes (only available in development mode)
if (process.env.NODE_ENV === 'development') {
  router.post('/dev-login', devLogin);
  router.post('/temp-login', tempLogin); // Temporary login for MongoDB issues
}

// Protected routes (require authentication)
router.use(authenticate); // All routes below this middleware require authentication

// Development protected routes
if (process.env.NODE_ENV === 'development') {
  router.get('/dev-me', getDevMe);
  router.get('/temp-me', getTempMe); // Temporary user info for MongoDB issues
}

router.get('/me', getMe);
router.post('/logout', logout);

// Profile completion routes
router.put('/personal-info', updatePersonalInfo);
router.put('/academic-info', validateAcademicInfo, updateAcademicInfo);
router.put('/primary-concerns', validatePrimaryConcerns, updatePrimaryConcerns);
router.put('/address', updateAddress);
router.post('/lifestyle-assessment', validateLifestyleAssessment, submitLifestyleAssessment);
router.put('/communication-preferences', validateCommunicationPrefs, updateCommunicationPreferences);
router.put('/onboarding-responses', updateOnboardingResponses);

export default router;