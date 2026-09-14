// Development-only auth controller for testing without MongoDB
import jwt from 'jsonwebtoken';
import logger from '../config/logger.js';

// Mock user for development
const mockUser = {
  _id: '507f1f77bcf86cd799439011',
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  isEmailVerified: true,
  profileCompletedAt: new Date(),
  stressAssessment: null,
  lastLogin: new Date()
};

// Mock password (TestPassword123@)
const mockPassword = 'TestPassword123@';

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE,
  });
};

// Generate refresh token
const generateRefreshToken = (userId) => {
  return jwt.sign({ id: userId, type: 'refresh' }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE,
  });
};

// @desc    Development login (bypasses database)
// @route   POST /api/auth/dev-login
// @access  Public
export const devLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Simple validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Check mock credentials
    if (email.toLowerCase() === mockUser.email && password === mockPassword) {
      // Generate tokens
      const token = generateToken(mockUser._id);
      const refreshToken = generateRefreshToken(mockUser._id);

      logger.info(`Development login successful for: ${mockUser.email}`);

      res.status(200).json({
        success: true,
        message: 'Login successful (development mode)',
        data: {
          user: {
            id: mockUser._id,
            firstName: mockUser.firstName,
            lastName: mockUser.lastName,
            email: mockUser.email,
            isEmailVerified: mockUser.isEmailVerified,
            profileCompletedAt: mockUser.profileCompletedAt,
            stressAssessment: mockUser.stressAssessment,
            lastLogin: mockUser.lastLogin
          },
          tokens: {
            accessToken: token,
            refreshToken,
            expiresIn: process.env.JWT_EXPIRE
          }
        }
      });
    } else {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }
  } catch (error) {
    logger.error(`Development login error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.'
    });
  }
};

// @desc    Get mock user info
// @route   GET /api/auth/dev-me
// @access  Private
export const getDevMe = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        user: mockUser
      }
    });
  } catch (error) {
    logger.error(`Get dev user error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve user information'
    });
  }
};