import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import connectDB from './config/database-serverless.js';
import logger from './config/logger.js';
import seedDatabase from './utils/seedDatabase.js';
import ensureDBConnection from './middleware/database.js';
import { swaggerUi, swaggerSpec } from './config/swagger.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import {
  generalLimiter,
  helmetConfig,
  mongoSanitization,
  xssClean,
  preventPollution,
  compressionMiddleware,
  corsOptions
} from './middleware/security.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import journalRoutes from './routes/journalRoutes.js';
import therapeuticJournalRoutes from './routes/therapeuticJournalRoutes.js';
import therapySessionRoutes from './routes/therapySessionRoutes.js';
import crisisInterventionRoutes from './routes/crisisInterventionRoutes.js';
import rewardsRoutes from './routes/rewardsRoutes.js';
import cronRoutes from './routes/cronRoutes.js';
import mlDataRoutes from './routes/mlDataRoutes.js';
import ragPipelineRoutes from './routes/ragPipelineRoutes.js';
import vanaToolsRoutes from './routes/vanaToolsRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import {
  initializeLeaderboards,
  initializeQuests,
  startAllCronJobs,
  stopAllCronJobs
} from './jobs/rewardCronJobs.js';

// ES6 module equivalent of __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config();

// Verify critical environment variables
const requiredEnvVars = [
  'MONGODB_URI',
  'JWT_SECRET',
  'JWT_EXPIRE',
  'JWT_REFRESH_SECRET',
  'JWT_REFRESH_EXPIRE'
];

const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:');
  missingEnvVars.forEach(envVar => {
    console.error(`   - ${envVar}`);
  });
  console.error('\n📋 Please check your .env file and ensure all required variables are set.');
  
  // For serverless environments, don't exit - just log the error
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    console.warn('⚠️ Running in serverless environment - continuing with missing env vars');
  } else {
    process.exit(1);
  }
}

// Validate email configuration
const hasEmailConfig = (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) || 
                      (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS);

if (!hasEmailConfig && process.env.NODE_ENV !== 'development') {
  console.warn('⚠️  No email configuration detected. Email features will not work.');
  console.warn('   Set GMAIL_USER and GMAIL_APP_PASSWORD in your .env file.');
}

console.log('✅ Environment variables loaded successfully');

// Create Express app
const app = express();

// Connect to MongoDB and seed database (handle errors gracefully for serverless)
connectDB().then(async () => {
  // Seed database with default data
  try {
    await seedDatabase();
  } catch (error) {
    logger.warn(`Database seeding warning: ${error.message}`);
  }

  // Initialize reward system
  try {
    logger.info('🎮 Initializing reward system...');
    await initializeLeaderboards();
    await initializeQuests();
    logger.info('✅ Reward system initialized successfully');
  } catch (error) {
    logger.warn(`Reward system initialization warning: ${error.message}`);
  }

  // Start cron jobs (only in non-serverless environments)
  if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
    try {
      startAllCronJobs();
      logger.info('✅ Reward system cron jobs started');
    } catch (error) {
      logger.warn(`Cron jobs initialization warning: ${error.message}`);
    }
  }

  // Initialize Ollama service
  // try {
  //   logger.info('🤖 Initializing Ollama service...');
  //   await ollamaService.initialize();
  //   logger.info('✅ Ollama service initialized successfully');
  // } catch (error) {
  //   logger.warn(`Ollama service initialization warning: ${error.message}`);
  //   logger.warn('🔄 Chatbot will use fallback responses until Ollama is available');
  // }
}).catch((error) => {
  // Don't crash in serverless environments - just log the error
  logger.error(`Database connection failed: ${error.message}`);
  logger.warn('⚠️ API running without database connection. Some features may not work.');
});

// Trust proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmetConfig);
app.use(cors(corsOptions));
app.use(compressionMiddleware);
app.use(generalLimiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Data sanitization
app.use(mongoSanitization);
app.use(xssClean);
app.use(preventPollution);

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', {
    stream: {
      write: (message) => {
        logger.info(message.trim());
      }
    }
  }));
}

// Root endpoint for deployment verification
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: '🌟 Trivana Mental Health Backend is Live!',
    description: 'AI-powered mental health support API',
    endpoints: {
      health: '/api/health',
      docs: '/api/docs',
      auth: '/api/auth',
      // chat: '/api/chat' // Disabled
    },
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    version: '1.0.0',
    status: 'Deployed and Running ✅'
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Trivana Backend API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    version: '1.0.0'
  });
});

// API routes with database middleware
app.use('/api/auth', ensureDBConnection, authRoutes);
app.use('/api/users', ensureDBConnection, userRoutes);
app.use('/api/assessments', ensureDBConnection, assessmentRoutes);
// app.use('/api/chat', ensureDBConnection, chatRoutes); // Chat functionality disabled
app.use('/api/activities', ensureDBConnection, activityRoutes);
app.use('/api/dashboard', ensureDBConnection, dashboardRoutes);
app.use('/api/journals', ensureDBConnection, journalRoutes);
app.use('/api/therapeutic-journal', ensureDBConnection, therapeuticJournalRoutes);
app.use('/api/therapy-sessions', ensureDBConnection, therapySessionRoutes);
app.use('/api/crisis-interventions', ensureDBConnection, crisisInterventionRoutes);
app.use('/api/rewards', ensureDBConnection, rewardsRoutes);
app.use('/api/cron', ensureDBConnection, cronRoutes);
app.use('/api/ml-data', ensureDBConnection, mlDataRoutes);
app.use('/api/rag', ensureDBConnection, ragPipelineRoutes);
app.use('/api/vana/tools', ensureDBConnection, vanaToolsRoutes);
app.use('/api/goals', ensureDBConnection, goalRoutes);

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use(express.static(path.join(__dirname, '../public')));

/**
 * @swagger
 * /:
 *   get:
 *     summary: Get API information
 *     description: Returns basic information about the Trivana Mental Health API
 *     responses:
 *       200:
 *         description: API information retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 description:
 *                   type: string
 *                 endpoints:
 *                   type: object
 */

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Health check endpoint
 *     description: Check if the API is running and healthy
 *     responses:
 *       200:
 *         description: API is healthy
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
 *                   example: "Trivana Backend API is running"
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 environment:
 *                   type: string
 *                   example: "production"
 *                 version:
 *                   type: string
 *                   example: "1.0.0"
 */

// Serve swagger spec as JSON
app.get('/api/docs/swagger.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// Alternative simple docs endpoint
app.get('/api/docs', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Trivana Mental Health API Documentation</title>
      <link rel="stylesheet" type="text/css" href="https://unpkg.com/swagger-ui-dist@4.15.5/swagger-ui.css" />
      <style>
        .swagger-ui .topbar { display: none; }
        .swagger-ui .info .title { color: #6B46C1; }
        body { margin: 0; padding: 0; }
      </style>
    </head>
    <body>
      <div id="swagger-ui"></div>
      <script src="https://unpkg.com/swagger-ui-dist@4.15.5/swagger-ui-bundle.js"></script>
      <script>
        window.onload = function() {
          SwaggerUIBundle({
            url: '/api/docs/swagger.json',
            dom_id: '#swagger-ui',
            deepLinking: true,
            presets: [
              SwaggerUIBundle.presets.apis,
              SwaggerUIBundle.presets.standalone
            ],
            plugins: [
              SwaggerUIBundle.plugins.DownloadUrl
            ],
            persistAuthorization: true
          });
        };
      </script>
    </body>
    </html>
  `);
});

// Swagger UI setup (fallback)
app.use('/api/swagger', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Trivana Mental Health API Documentation',
  customfavIcon: '/favicon.ico',
  customCss: `
    .swagger-ui .topbar { display: none }
    .swagger-ui .info .title { color: #6B46C1; }
  `,
  swaggerOptions: {
    persistAuthorization: true
  }
}));

// JSON endpoint for API information
app.get('/api/info', (req, res) => {
  res.json({
    success: true,
    message: 'Trivana Mental Health API - Full Feature Set',
    version: '2.0.0',
    documentation: '/api/docs',
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      assessments: '/api/assessments',
      // chat: '/api/chat' // Disabled,
      activities: '/api/activities',
      dashboard: '/api/dashboard',
      journals: '/api/journals',
      therapeuticJournal: '/api/therapeutic-journal',
      therapySessions: '/api/therapy-sessions',
      crisisInterventions: '/api/crisis-interventions',
      rewards: '/api/rewards'
    },
    features: {
      authentication: 'JWT-based with refresh tokens',
      activities: 'Daily activity tracking and gamification',
      achievements: 'Comprehensive achievement system',
      dashboard: 'Real-time wellness metrics and insights',
      crisis: 'Crisis detection and intervention',
      chat: 'AI-powered mental health support'
    }
  });
});

// Handle undefined routes
app.use(notFound);

// Global error handler
app.use(errorHandler);

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, _promise) => {
  logger.error(`Unhandled Promise Rejection: ${err.message}`);
  console.log('Shutting down the server due to unhandled promise rejection');
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error(`Uncaught Exception: ${err.message}`);
  console.log('Shutting down the server due to uncaught exception');
  process.exit(1);
});

// Graceful shutdown
const gracefulShutdown = (signal) => {
  logger.info(`Received ${signal}. Graceful shutdown initiated.`);

  // Stop cron jobs
  try {
    stopAllCronJobs();
    logger.info('Cron jobs stopped');
  } catch (error) {
    logger.warn(`Error stopping cron jobs: ${error.message}`);
  }

  server.close(() => {
    logger.info('HTTP server closed.');

    // Cleanup Ollama service
    // ollamaService.cleanup();

    // Close database connection
    if (mongoose.connection.readyState === 1) {
      mongoose.connection.close(() => {
        logger.info('MongoDB connection closed.');
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  });

  // Force close server after 30secs
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 30000);
};

// Listen for SIGTERM and SIGINT
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, '0.0.0.0', () => {
  logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  console.log(`🚀 Trivana Backend API Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
  console.log(`📖 API docs: http://localhost:${PORT}/api/docs`);
  console.log(`🌐 Android device/emulator: http://10.154.14.184:${PORT}/api/health`);
  console.log(`🔄 Alternative Android: http://10.0.2.2:${PORT}/api/health`);
});

export default app;
