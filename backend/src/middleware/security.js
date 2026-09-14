import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import xss from 'xss-clean';
import hpp from 'hpp';
import compression from 'compression';

// Rate limiting configuration
// Skip rate limiting in development mode
const isDevelopment = process.env.NODE_ENV === 'development';

const createRateLimit = (windowMs, max, message) => {
  // In development mode, use a very high limit effectively disabling rate limiting
  if (isDevelopment) {
    return (req, res, next) => next(); // Pass-through middleware
  }
  
  return rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      message
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
};

// General rate limiting (disabled in development)
const generalLimiter = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  'Too many requests from this IP, please try again later.'
);

// Strict rate limiting for sensitive endpoints
const strictLimiter = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  5,
  'Too many requests to this endpoint, please try again later.'
);

// Export rate limiter creator for custom limits (also disabled in development)
export const createRateLimiter = (max, windowMinutes = 15) => {
  if (isDevelopment) {
    return (req, res, next) => next(); // Pass-through middleware
  }
  
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    max,
    message: {
      success: false,
      message: 'Too many requests from this IP, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
  });
};

// Configure helmet for security headers
const helmetConfig = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", 'data:', "https://unpkg.com"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
});

// Data sanitization against NoSQL query injection
const mongoSanitization = mongoSanitize();

// Data sanitization against XSS
const xssClean = xss();

// Prevent parameter pollution
const preventPollution = hpp({
  whitelist: ['page', 'limit', 'sort', 'fields', 'range']
});

// Compression middleware
const compressionMiddleware = compression({
  level: 6,
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  }
});

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:19006', // Expo dev server
      'http://localhost:8081', // React Native Metro bundler
      'exp://192.168.1.100:19000', // Expo LAN
      'exp://localhost:19000', // Expo local
      'http://10.154.14.184:19006', // University network Expo - UPDATED
      'http://192.168.1.49:19006', // Home network Expo
      process.env.CLIENT_URL
    ].filter(Boolean);

    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      // Allow any localhost for development
      if (origin && (origin.includes('localhost') || origin.includes('127.0.0.1') || origin.includes('192.168.'))) {
        callback(null, true);
      } else {
        console.warn(`CORS blocked origin: ${origin}`);
        callback(new Error('Not allowed by CORS'));
      }
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  exposedHeaders: ['X-Total-Count'],
  optionsSuccessStatus: 200 // Some legacy browsers choke on 204
};

export {
  generalLimiter,
  strictLimiter,
  helmetConfig,
  mongoSanitization,
  xssClean,
  preventPollution,
  compressionMiddleware,
  corsOptions
};