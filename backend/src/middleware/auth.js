import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import logger from '../config/logger.js';

// Verify JWT token
const authenticate = async (req, res, next) => {
  try {
    let token;

    // Check for token in Authorization header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    // Check if token exists
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.'
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from token — wrap in its own try/catch so we can log the exact
    // MongoDB error name and message before returning a user-facing response.
    let user;
    try {
      user = await User.findById(decoded.id).select('-password');
    } catch (dbError) {
      logger.error(`User.findById failed: name=${dbError.name} msg=${dbError.message}`);
      throw dbError; // re-throw so the outer catch classifies and responds
    }
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Token is valid but user not found'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account has been deactivated'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    logger.error(`Authentication middleware error: ${error.message}`);

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired'
      });
    }

    // MongoDB/Mongoose connectivity errors — the database is unavailable, not
    // an authentication failure. Return 503 so clients can distinguish the two
    // and retry, rather than treating it as a bad credential.
    const dbErrorNames = [
      'MongoNetworkError',
      'MongoServerSelectionError',
      'MongooseServerSelectionError',
      'MongoNotConnectedError',
      'MongoNetworkTimeoutError',
    ];
    if (
      dbErrorNames.includes(error.name) ||
      (error.message && error.message.includes('buffering timed out'))
    ) {
      logger.error(`Database error during authentication: ${error.name} — ${error.message}`);
      return res.status(503).json({
        success: false,
        message: 'Service temporarily unavailable. Please try again.'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Authentication failed'
    });
  }
};

// Check if user has completed profile
const requireCompleteProfile = async (req, res, next) => {
  try {
    if (!req.user.profileCompletedAt) {
      return res.status(403).json({
        success: false,
        message: 'Please complete your profile to access this resource',
        requiresProfileCompletion: true
      });
    }
    next();
  } catch (error) {
    logger.error(`Profile completion check error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: 'Profile verification failed'
    });
  }
};

// Check if user has completed stress assessment
const requireStressAssessment = async (req, res, next) => {
  try {
    if (!req.user.stressAssessment || !req.user.stressAssessment.completedAt) {
      return res.status(403).json({
        success: false,
        message: 'Please complete your stress assessment to access this resource',
        requiresStressAssessment: true
      });
    }
    next();
  } catch (error) {
    logger.error(`Stress assessment check error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: 'Stress assessment verification failed'
    });
  }
};

// Check if user has completed lifestyle assessment
const requireLifestyleAssessment = async (req, res, next) => {
  try {
    if (!req.user.lifestyleAssessment || !req.user.lifestyleAssessment.completedAt) {
      return res.status(403).json({
        success: false,
        message: 'Please complete your lifestyle assessment to access this resource',
        requiresLifestyleAssessment: true
      });
    }
    next();
  } catch (error) {
    logger.error(`Lifestyle assessment check error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: 'Lifestyle assessment verification failed'
    });
  }
};

// Admin role check
const requireAdmin = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }
    next();
  } catch (error) {
    logger.error(`Admin authorization error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: 'Authorization failed'
    });
  }
};

// Role-based authorization
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${roles.join(' or ')}`
      });
    }

    next();
  };
};

// Alias for authenticate (commonly used as protect)
const protect = authenticate;

// Optional authentication (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      
      if (user && user.isActive) {
        req.user = user;
      }
    }

    next();
  } catch (error) {
    // Continue without authentication if token is invalid
    next();
  }
};

export {
  authenticate,
  protect,
  authorize,
  requireCompleteProfile,
  requireStressAssessment,
  requireLifestyleAssessment,
  requireAdmin,
  optionalAuth
};