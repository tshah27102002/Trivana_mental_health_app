import connectDB from '../config/database-serverless.js';
import logger from '../config/logger.js';

// Middleware to ensure database connection with retry logic
const ensureDBConnection = async (req, res, next) => {
  const maxRetries = 3;
  let retryCount = 0;
  
  while (retryCount < maxRetries) {
    try {
      // Ensure we have a database connection
      await connectDB();
      return next();
    } catch (error) {
      retryCount++;
      logger.warn(`Database connection attempt ${retryCount}/${maxRetries} failed: ${error.message}`);
      
      if (retryCount === maxRetries) {
        logger.error(`Database connection failed after ${maxRetries} attempts`);
        return res.status(500).json({
          success: false,
          message: 'Database temporarily unavailable. Please try again later.',
          error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
      }
      
      // Wait before retry (exponential backoff)
      const waitTime = Math.pow(2, retryCount) * 1000; // 2s, 4s, 8s
      logger.info(`Retrying database connection in ${waitTime}ms...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }
};

export default ensureDBConnection;