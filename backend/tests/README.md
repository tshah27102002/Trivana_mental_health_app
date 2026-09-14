# Backend API Tests

This directory contains comprehensive tests for the Trivana Mental Health API backend.

## Test Types

### 1. Integration Tests (Recommended)
- **File**: `api.test.js`
- **Database**: Real MongoDB connection
- **Email**: Mocked (no real emails sent)
- **Coverage**: Full API endpoints with real database operations

### 2. Unit Tests (Fallback)
- **File**: `api-mocked.test.js`  
- **Database**: Fully mocked
- **Email**: Mocked
- **Coverage**: API structure and validation logic

## Prerequisites for Integration Tests

### Option 1: Local MongoDB
```bash
# Install MongoDB Community Server
# https://www.mongodb.com/try/download/community

# Start MongoDB service
mongod --dbpath ./data/db
```

### Option 2: Docker MongoDB
```bash
# Run MongoDB in Docker
docker run --name mongodb-test -p 27017:27017 -d mongo:latest

# Stop when done
docker stop mongodb-test
docker rm mongodb-test
```

### Option 3: MongoDB Atlas (Cloud)
```bash
# Update MONGODB_URI in tests to use Atlas connection string
# Example: mongodb+srv://user:pass@cluster.mongodb.net/trivana-test
```

## Running Tests

### Integration Tests (with MongoDB)
```bash
cd backend
npm test
```

### Unit Tests (no MongoDB required)
```bash
cd backend
npm run test:unit
```

### Both Test Suites
```bash
cd backend
npm run test:all
```

## Test Configuration

The tests automatically:
- ✅ Use a separate test database (`trivana-test`)
- ✅ Clear database before each test
- ✅ Mock email services (no real emails sent)
- ✅ Generate test JWT tokens
- ✅ Clean up after test completion

## Test Coverage

### API Endpoints Tested
- `GET /api/health` - Health check
- `GET /api/docs` - API documentation
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login  
- `POST /api/auth/forgot-password` - Password reset
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `PUT /api/users/change-password` - Change password
- `POST /api/auth/lifestyle-assessment` - Submit assessment

### Test Scenarios
- ✅ Successful operations
- ✅ Input validation (invalid emails, weak passwords)
- ✅ Authentication & authorization
- ✅ Duplicate data handling
- ✅ Error responses (404, 400, 401)
- ✅ Database persistence verification
- ✅ Password hashing and comparison
- ✅ JWT token generation and validation

### Database Integration
- ✅ Real CRUD operations
- ✅ Data persistence validation  
- ✅ Constraint validation (unique emails)
- ✅ Database connection handling
- ✅ Transaction integrity

## Troubleshooting

### "ECONNREFUSED 127.0.0.1:27017"
- MongoDB is not running locally
- Solution: Start MongoDB service or use Docker
- Alternative: Run unit tests instead (`npm run test:unit`)

### "Hook timed out"
- Database connection taking too long
- Solution: Check MongoDB is accessible
- Alternative: Increase timeout in vitest.config.js

### Tests pass but no database verification
- Using mocked tests instead of integration tests
- Solution: Ensure MongoDB is running and run `npm test`

## Email Service Testing

All tests mock the email service to prevent:
- ❌ Sending real emails during tests
- ❌ External API calls to SendGrid
- ❌ Email quota consumption
- ❌ Test failures due to email service issues

The email mocks verify:
- ✅ Email functions are called with correct parameters
- ✅ Email service integration points work
- ✅ Error handling for email failures