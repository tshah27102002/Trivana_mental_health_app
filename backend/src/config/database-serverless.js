import mongoose from 'mongoose';
import logger from './logger.js';

// Global object to cache the database connection and the pending promise
let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    logger.info('Using cached MongoDB connection');
    return cached.conn;
  }

  const mongoURI = process.env.NODE_ENV === 'production' 
    ? process.env.MONGODB_URI_PROD 
    : process.env.MONGODB_URI;

  if (!mongoURI) {
    logger.error('MongoDB URI is undefined. Check your environment variables.');
    throw new Error('MongoDB URI is required but not provided');
  }

  if (!cached.promise) {
    logger.info('Creating new MongoDB connection...');
    
    const connectionOptions = {
      bufferCommands: false, // Disable mongoose buffering for serverless
      serverSelectionTimeoutMS: 8000, 
      socketTimeoutMS: 30000, 
      connectTimeoutMS: 8000,
      family: 4, 
      maxPoolSize: 10, // Increase slightly so concurrent requests don't choke
      minPoolSize: 1, 
      maxIdleTimeMS: 30000, 
    };
    
    cached.promise = mongoose.connect(mongoURI, connectionOptions).then((mongooseInstance) => {
      logger.info(`MongoDB Connected: ${mongooseInstance.connection.host}`);
      return mongooseInstance;
    }).catch(error => {
      cached.promise = null; // reset promise on failure
      logger.error(`Database connection error: ${error.message}`);
      throw error;
    });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
      throw new Error(`Database connection failed: ${error.message}`);
    } else {
      throw error;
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
  // Clear cache on disconnect so the next request reconnects.
  cached.conn = null;
  cached.promise = null;
});

export default connectDB;