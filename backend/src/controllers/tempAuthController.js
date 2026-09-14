// Temporary auth controller that bypasses MongoDB for your specific user
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import logger from '../config/logger.js';

// Your user data from the database
const mockUser = {
  _id: "68658892397cfda4b3894671",
  firstName: "Priyanshu",
  lastName: "Malaviya", 
  email: "priyanshumalaviya9@gmail.com",
  password: "$2a$12$FTJaonVLvgsgZbsRGeRADeYrjsc7W7zL42ONsruzLrKHuFspnuQaq", // Hashed: Gopinath9999@
  isEmailVerified: true,
  isActive: true,
  primaryConcerns: [],
  lifestyleAssessment: {
    wellnessLevel: "concerning",
    aloneTime: 4,
    completedAt: new Date("2025-07-02T12:37:32.458Z"),
    leisureTime: 4,
    phoneUsage: 7,
    physicalExercise: 1,
    sleepHours: 7,
    socializing: 3,
    totalScore: 26
  },
  createdAt: new Date("2025-07-02T12:36:02.948Z"),
  updatedAt: new Date("2025-07-02T12:37:32.459Z")
};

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

// @desc    Temporary login (bypasses MongoDB)
// @route   POST /api/auth/temp-login
// @access  Public
export const tempLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Check if email matches
    if (email.toLowerCase() !== mockUser.email.toLowerCase()) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Verify password against the stored hash
    const isPasswordCorrect = await bcrypt.compare(password, mockUser.password);
    
    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Generate tokens
    const token = generateToken(mockUser._id);
    const refreshToken = generateRefreshToken(mockUser._id);

    logger.info(`Temporary login successful for: ${mockUser.email}`);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: mockUser._id,
          firstName: mockUser.firstName,
          lastName: mockUser.lastName,
          email: mockUser.email,
          isEmailVerified: mockUser.isEmailVerified,
          profileCompletedAt: mockUser.lifestyleAssessment.completedAt,
          stressAssessment: null,
          lastLogin: new Date()
        },
        tokens: {
          accessToken: token,
          refreshToken,
          expiresIn: process.env.JWT_EXPIRE
        }
      }
    });
  } catch (error) {
    logger.error(`Temporary login error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.'
    });
  }
};

// @desc    Get current user (temporary)
// @route   GET /api/auth/temp-me
// @access  Private
export const getTempMe = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        user: {
          id: mockUser._id,
          firstName: mockUser.firstName,
          lastName: mockUser.lastName,
          email: mockUser.email,
          isEmailVerified: mockUser.isEmailVerified,
          lifestyleAssessment: mockUser.lifestyleAssessment,
          primaryConcerns: mockUser.primaryConcerns,
          createdAt: mockUser.createdAt
        }
      }
    });
  } catch (error) {
    logger.error(`Get temp user error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve user information'
    });
  }
};