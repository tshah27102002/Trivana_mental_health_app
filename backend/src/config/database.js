import mongoose from 'mongoose';
import logger from './logger.js';

const connectDB = async () => {
  try {
    const mongoURI = process.env.NODE_ENV === 'production' 
      ? process.env.MONGODB_URI_PROD 
      : process.env.MONGODB_URI;

    // Debug logging for environment issues
    if (!mongoURI) {
      logger.error('MongoDB URI is undefined. Check your .env file.');
      logger.info(`NODE_ENV: ${process.env.NODE_ENV}`);
      logger.info('Expected environment variable: MONGODB_URI');
      
      // For serverless environments, don't exit - just throw error
      if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
        throw new Error('MongoDB URI is required but not provided');
      } else {
        process.exit(1);
      }
    }

    logger.info('Attempting to connect to MongoDB...');
    
    // Serverless-optimized connection options
    const connectionOptions = {
      bufferCommands: false, // Disable mongoose buffering
      serverSelectionTimeoutMS: 5000, // Keep trying to send operations for 5 seconds
      socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
      family: 4, // Use IPv4, skip trying IPv6
    };
    
    const conn = await mongoose.connect(mongoURI, connectionOptions);

    logger.info(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error(`Database connection error: ${error.message}`);
    
    // For development, warn but don't exit - API will work with limited functionality
    if (process.env.NODE_ENV === 'development') {
      logger.warn('Continuing in development mode without database. Some features may not work.');
      logger.warn('Please install and start MongoDB for full functionality.');
      return;
    }
    
    // For serverless environments, don't exit - just throw error
    if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      throw new Error(`Database connection failed: ${error.message}`);
    } else {
      process.exit(1);
    }
  }
};

// Handle connection events
mongoose.connection.on('connected', () => {
  logger.info('Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  logger.error(`Mongoose connection error: ${err}`);
});

mongoose.connection.on('disconnected', () => {
  logger.warn('Mongoose disconnected from MongoDB');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  try {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed through app termination');
    process.exit(0);
  } catch (error) {
    logger.error(`Error during graceful shutdown: ${error.message}`);
    process.exit(1);
  }
});

export default connectDB;