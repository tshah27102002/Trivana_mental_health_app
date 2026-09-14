import { describe, test, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';

// Setup test environment before any imports
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://localhost:27017/trivana-test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key-for-testing-only';
process.env.RESEND_API_KEY = 'test-resend-key';
process.env.FROM_EMAIL = 'test@test.com';

// Only mock email service - keep database real for integration testing
vi.mock('../src/services/emailService.js', () => ({
  default: {
    sendVerificationEmail: vi.fn().mockResolvedValue({ messageId: 'test-message-id' }),
    sendPasswordResetCodeEmail: vi.fn().mockResolvedValue({ messageId: 'test-message-id' }),
    sendPasswordResetEmail: vi.fn().mockResolvedValue({ messageId: 'test-message-id' }),
    sendWelcomeEmail: vi.fn().mockResolvedValue({ messageId: 'test-message-id' })
  }
}));

describe('Trivana Mental Health API Integration Tests', () => {
  let app;
  let testUser;
  let authToken;
  let refreshToken;

  beforeAll(async () => {
    try {
      // Connect to test database first
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect('mongodb://localhost:27017/trivana-test', {
          useNewUrlParser: true,
          useUnifiedTopology: true
        });
      }
      
      // Import the app after database connection
      const appModule = await import('../src/app.js');
      app = appModule.default;
      
      console.log('✅ Test setup complete - using real database');
    } catch (error) {
      console.error('❌ Test setup failed:', error.message);
      throw error;
    }
  }, 30000);

  beforeEach(async () => {
    try {
      // Clear test database before each test
      const collections = await mongoose.connection.db.collections();
      for (let collection of collections) {
        await collection.deleteMany({});
      }
      
      // Reset variables
      testUser = null;
      authToken = null;
      refreshToken = null;
    } catch (error) {
      console.log('Warning: Could not clear database:', error.message);
    }
  });

  afterAll(async () => {
    try {
      // Clean up test database
      const collections = await mongoose.connection.db.collections();
      for (let collection of collections) {
        await collection.deleteMany({});
      }
      
      // Close database connection
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
      }
    } catch (error) {
      console.log('Cleanup error:', error.message);
    }
  });

  describe('Health Check', () => {
    test('GET /api/health should return API health status', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        message: expect.stringContaining('Trivana'),
        environment: expect.any(String),
        version: expect.any(String)
      });
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe('Authentication Endpoints', () => {
    describe('POST /api/auth/register', () => {
      test('should register a new user successfully with real database', async () => {
        const userData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          password: 'TestPassword123!'
        };

        const response = await request(app)
          .post('/api/auth/register')
          .send(userData)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.user.email).toBe(userData.email);
        expect(response.body.user.firstName).toBe(userData.firstName);
        expect(response.body.user.lastName).toBe(userData.lastName);
        expect(response.body.token).toBeDefined();
        expect(response.body.refreshToken).toBeDefined();
        expect(response.body.user.isEmailVerified).toBe(false);

        // Save for subsequent tests
        testUser = response.body.user;
        authToken = response.body.token;
        refreshToken = response.body.refreshToken;

        // Verify user was actually saved to database
        const User = (await import('../src/models/User.js')).default;
        const savedUser = await User.findOne({ email: userData.email });
        expect(savedUser).toBeTruthy();
        expect(savedUser.firstName).toBe(userData.firstName);
        expect(savedUser.email).toBe(userData.email);
      });

      test('should reject registration with invalid email', async () => {
        const userData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'invalid-email',
          password: 'TestPassword123!'
        };

        const response = await request(app)
          .post('/api/auth/register')
          .send(userData)
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBeDefined();
      });

      test('should reject registration with weak password', async () => {
        const userData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          password: '123'
        };

        const response = await request(app)
          .post('/api/auth/register')
          .send(userData)
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBeDefined();
      });

      test('should reject duplicate email registration', async () => {
        const userData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          password: 'TestPassword123!'
        };

        // Register first user
        await request(app)
          .post('/api/auth/register')
          .send(userData)
          .expect(201);

        // Try to register with same email
        const response = await request(app)
          .post('/api/auth/register')
          .send(userData)
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('already exists');
      });
    });

    describe('POST /api/auth/login', () => {
      beforeEach(async () => {
        // Create a user for login tests
        const userData = {
          firstName: 'Jane',
          lastName: 'Smith',
          email: 'jane.smith@example.com',
          password: 'TestPassword123!'
        };
        
        const registerResponse = await request(app)
          .post('/api/auth/register')
          .send(userData);
          
        testUser = registerResponse.body.user;
        authToken = registerResponse.body.token;
      });

      test('should login with valid credentials', async () => {
        const loginData = {
          email: 'jane.smith@example.com',
          password: 'TestPassword123!'
        };

        const response = await request(app)
          .post('/api/auth/login')
          .send(loginData)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.user.email).toBe(loginData.email);
        expect(response.body.user.firstName).toBe('Jane');
        expect(response.body.token).toBeDefined();
        expect(response.body.refreshToken).toBeDefined();
        
        // Verify token is different from registration token (new login session)
        expect(response.body.token).not.toBe(authToken);
      });

      test('should reject login with invalid credentials', async () => {
        const loginData = {
          email: 'jane.smith@example.com',
          password: 'WrongPassword123!'
        };

        const response = await request(app)
          .post('/api/auth/login')
          .send(loginData)
          .expect(401);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toBeDefined();
      });

      test('should reject login with non-existent email', async () => {
        const loginData = {
          email: 'nonexistent@example.com',
          password: 'TestPassword123!'
        };

        const response = await request(app)
          .post('/api/auth/login')
          .send(loginData)
          .expect(401);

        expect(response.body.success).toBe(false);
      });
    });

    describe('POST /api/auth/forgot-password', () => {
      beforeEach(async () => {
        // Create a user for password reset tests
        const userData = {
          firstName: 'Bob',
          lastName: 'Johnson',
          email: 'bob.johnson@example.com',
          password: 'TestPassword123!'
        };
        
        await request(app)
          .post('/api/auth/register')
          .send(userData);
      });

      test('should send password reset code for existing user', async () => {
        const response = await request(app)
          .post('/api/auth/forgot-password')
          .send({ email: 'bob.johnson@example.com' })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toContain('reset code');
        
        // Verify reset code was saved to database
        const User = (await import('../src/models/User.js')).default;
        const user = await User.findOne({ email: 'bob.johnson@example.com' });
        expect(user.passwordResetCode).toBeDefined();
        expect(user.passwordResetExpires).toBeDefined();
      });

      test('should return error for non-existent user', async () => {
        const response = await request(app)
          .post('/api/auth/forgot-password')
          .send({ email: 'nonexistent@example.com' })
          .expect(404);

        expect(response.body.success).toBe(false);
      });
    });
  });

  describe('User Profile Endpoints', () => {
    beforeEach(async () => {
      // Create and login user for profile tests
      const userData = {
        firstName: 'Alice',
        lastName: 'Wilson',
        email: 'alice.wilson@example.com',
        password: 'TestPassword123!'
      };
      
      const registerResponse = await request(app)
        .post('/api/auth/register')
        .send(userData);
        
      authToken = registerResponse.body.token;
      testUser = registerResponse.body.user;
    });

    describe('GET /api/users/profile', () => {
      test('should get user profile with valid token', async () => {
        const response = await request(app)
          .get('/api/users/profile')
          .set('Authorization', `Bearer ${authToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.user.email).toBe('alice.wilson@example.com');
        expect(response.body.user.firstName).toBe('Alice');
        expect(response.body.user.lastName).toBe('Wilson');
      });

      test('should reject request without token', async () => {
        const response = await request(app)
          .get('/api/users/profile')
          .expect(401);

        expect(response.body.success).toBe(false);
      });

      test('should reject request with invalid token', async () => {
        const response = await request(app)
          .get('/api/users/profile')
          .set('Authorization', 'Bearer invalid-token')
          .expect(401);

        expect(response.body.success).toBe(false);
      });
    });

    describe('PUT /api/users/profile', () => {
      test('should update user profile with valid data', async () => {
        const updateData = {
          firstName: 'Updated',
          lastName: 'Name'
        };

        const response = await request(app)
          .put('/api/users/profile')
          .set('Authorization', `Bearer ${authToken}`)
          .send(updateData)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.user.firstName).toBe(updateData.firstName);
        expect(response.body.user.lastName).toBe(updateData.lastName);
        
        // Verify update persisted to database
        const User = (await import('../src/models/User.js')).default;
        const updatedUser = await User.findById(testUser.id);
        expect(updatedUser.firstName).toBe(updateData.firstName);
        expect(updatedUser.lastName).toBe(updateData.lastName);
      });
    });

    describe('PUT /api/users/change-password', () => {
      test('should change password with valid current password', async () => {
        const passwordData = {
          currentPassword: 'TestPassword123!',
          newPassword: 'NewPassword123!'
        };

        const response = await request(app)
          .put('/api/users/change-password')
          .set('Authorization', `Bearer ${authToken}`)
          .send(passwordData)
          .expect(200);

        expect(response.body.success).toBe(true);
        
        // Verify can login with new password
        const loginResponse = await request(app)
          .post('/api/auth/login')
          .send({
            email: 'alice.wilson@example.com',
            password: 'NewPassword123!'
          })
          .expect(200);
          
        expect(loginResponse.body.success).toBe(true);
      });

      test('should reject password change with invalid current password', async () => {
        const passwordData = {
          currentPassword: 'WrongPassword123!',
          newPassword: 'NewPassword123!'
        };

        const response = await request(app)
          .put('/api/users/change-password')
          .set('Authorization', `Bearer ${authToken}`)
          .send(passwordData)
          .expect(400);

        expect(response.body.success).toBe(false);
      });
    });
  });

  describe('Assessment Endpoints', () => {
    beforeEach(async () => {
      // Create and login user for assessment tests
      const userData = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test.user@example.com',
        password: 'TestPassword123!'
      };
      
      const registerResponse = await request(app)
        .post('/api/auth/register')
        .send(userData);
        
      authToken = registerResponse.body.token;
      testUser = registerResponse.body.user;
    });

    describe('POST /api/auth/lifestyle-assessment', () => {
      test('should submit lifestyle assessment and save to database', async () => {
        const assessmentData = {
          responses: {
            physicalExercise: { answer: 'daily', score: 5 },
            phoneUsage: { answer: '2-4 hours', score: 4 },
            aloneTime: { answer: 'comfortable', score: 4 },
            socializing: { answer: 'weekly', score: 3 },
            leisureTime: { answer: 'often', score: 4 },
            sleepHours: { answer: '7-8 hours', score: 5 }
          },
          completionTime: 120
        };

        const response = await request(app)
          .post('/api/auth/lifestyle-assessment')
          .set('Authorization', `Bearer ${authToken}`)
          .send(assessmentData)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.data.assessment).toBeDefined();
        expect(response.body.data.assessment.totalScore).toBeDefined();
        expect(response.body.data.assessment.wellnessLevel).toBeDefined();
        
        // Verify assessment was saved to database
        const LifestyleAssessment = (await import('../src/models/LifestyleAssessment.js')).default;
        const savedAssessment = await LifestyleAssessment.findOne({ userId: testUser.id });
        expect(savedAssessment).toBeTruthy();
        expect(savedAssessment.responses.physicalExercise.answer).toBe('daily');
      });
    });
  });

  describe('Database Integration Tests', () => {
    test('should handle database connection properly', async () => {
      expect(mongoose.connection.readyState).toBe(1); // Connected
      expect(mongoose.connection.name).toBe('trivana-test');
    });

    test('should create and retrieve users from database', async () => {
      const userData = {
        firstName: 'Database',
        lastName: 'Test',
        email: 'db.test@example.com',
        password: 'TestPassword123!'
      };

      // Create user via API
      const createResponse = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(201);

      const userId = createResponse.body.user.id;

      // Retrieve user directly from database
      const User = (await import('../src/models/User.js')).default;
      const dbUser = await User.findById(userId);
      
      expect(dbUser).toBeTruthy();
      expect(dbUser.email).toBe(userData.email);
      expect(dbUser.firstName).toBe(userData.firstName);
      expect(dbUser.isEmailVerified).toBe(false);
      expect(dbUser.createdAt).toBeDefined();
      expect(dbUser.updatedAt).toBeDefined();
    });

    test('should validate unique email constraint in database', async () => {
      const userData = {
        firstName: 'Unique',
        lastName: 'Test',
        email: 'unique.test@example.com',
        password: 'TestPassword123!'
      };

      // Create first user
      await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(201);

      // Try to create duplicate - should be handled by application logic
      const duplicateResponse = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(400);

      expect(duplicateResponse.body.success).toBe(false);
      expect(duplicateResponse.body.message).toContain('already exists');
    });
  });

  describe('Error Handling', () => {
    test('should return 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/api/non-existent-endpoint')
        .expect(404);

      expect(response.body.success).toBe(false);
    });

    test('should handle malformed JSON gracefully', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .set('Content-Type', 'application/json')
        .send('invalid json')
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });
});