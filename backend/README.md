# Trivana Mental Health API Backend

[![Backend API Tests](https://github.com/PictureResearch/MentalHealth_App/workflows/Backend%20API%20Tests/badge.svg)](https://github.com/PictureResearch/MentalHealth_App/actions)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D16.0.0-brightgreen.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A comprehensive REST API for mental health support, designed specifically for college students. This backend provides AI-powered mental health assistance, therapeutic journaling, wellness tracking, crisis intervention, and personalized support features.

## 🌟 Features

### Core Functionality
- **User Authentication & Authorization** - JWT-based auth with email verification and refresh token rotation
- **Profile Management** - Complete user profile system with preferences
- **Mental Health Assessments** - Lifestyle and stress assessments with AI insights
- **Therapeutic Journaling** - Secure journaling with mood tracking and analysis
- **Therapy Sessions** - Guided therapeutic sessions with AI-powered insights
- **Crisis Intervention** - Emergency support and resource recommendations
- **Activity Tracking** - Mental wellness activity logging and analytics
- **Dashboard Analytics** - Comprehensive mental health progress tracking
- **Goals & Habits** - Daily/weekly goal creation, check-ins, and streak tracking
- **Rewards & Gamification** - XP, gems, level tiers, achievements, quests, and leaderboard

### Technical Features
- **Email Integration** - SendGrid-powered email system for notifications
- **Security** - Rate limiting, input validation, XSS protection, and CORS
- **Documentation** - Comprehensive Swagger/OpenAPI 3.0 documentation
- **Logging** - Winston-based structured logging
- **Database** - MongoDB with Mongoose ODM
- **Testing** - Jest with comprehensive test coverage
- **Production Ready** - Optimized for serverless deployment

## 🚀 Quick Start

### Prerequisites

- Node.js (v16.0.0 or higher)
- MongoDB (v5.0 or higher)
- npm or yarn package manager

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/PictureResearch/MentalHealth_App.git
   cd MentalHealth_App/backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp .env.example .env
   ```

4. **Configure environment variables** (see [Environment Variables](#environment-variables))

5. **Start the development server**
   ```bash
   npm run dev
   ```

The API will be available at `http://localhost:8080`

## 📋 Environment Variables

Create a `.env` file in the backend directory:

```bash
# Server Configuration
NODE_ENV=development
PORT=8080

# Database Configuration
MONGODB_URI=mongodb://localhost:27017/trivana-backend
MONGODB_URI_PROD=mongodb://localhost:27017/trivana-backend
# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-here-change-this-in-production
JWT_EXPIRE=7d
JWT_REFRESH_SECRET=your-super-secret-refresh-key-here-change-this-in-production
JWT_REFRESH_EXPIRE=30d

# Email Configuration (SendGrid)
SENDGRID_API_KEY=your-sendgrid-api-key
FROM_EMAIL=noreply@yourapp.com

# Alternative Email Configuration (SMTP)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password

# Security & Rate Limiting
RATE_LIMIT_MAX_REQUESTS=100

# Frontend Configuration
CLIENT_URL=http://localhost:19006

# Application Settings
APP_NAME=Trivana Mental Health
ADMIN_EMAIL=admin@yourapp.com
```

## 📖 API Documentation

### Interactive Documentation
- **Development**: http://localhost:8080/api/docs
- **Production**: https://your-deployed-url.com/api/docs
- **Swagger JSON**: http://localhost:8080/api/docs/swagger.json

### API Endpoints Overview

#### Authentication (`/api/auth`)
- `POST /register` - User registration with email verification
- `POST /login` - User login with JWT token generation
- `POST /verify-email` - Email verification with code
- `POST /forgot-password` - Password reset request
- `POST /reset-password` - Password reset confirmation
- `POST /refresh-token` - JWT token refresh
- `POST /lifestyle-assessment` - Submit lifestyle assessment
- `PUT /communication-preferences` - Update user preferences

#### User Management (`/api/users`)
- `GET /profile` - Get user profile
- `PUT /profile` - Update user profile
- `PUT /change-password` - Change user password
- `POST /resend-verification` - Resend verification email
- `GET /stats` - Get user statistics
- `DELETE /account` - Delete user account

#### Assessments (`/api/assessments`)
- `GET /lifestyle` - Get lifestyle assessments
- `GET /lifestyle/:id` - Get specific assessment
- `POST /lifestyle/retake` - Retake lifestyle assessment
- `GET /lifestyle/stats/overview` - Assessment statistics
- `GET /lifestyle/recommendations` - Get personalized recommendations

#### Therapeutic Journal (`/api/therapeutic-journal`)
- `POST /entries` - Create journal entry
- `GET /entries` - Get journal entries with pagination
- `GET /entries/:id` - Get specific journal entry
- `PUT /entries/:id` - Update journal entry
- `DELETE /entries/:id` - Delete journal entry
- `GET /entries/stats` - Journal statistics
- `GET /entries/analysis` - AI-powered journal analysis

#### Therapy Sessions (`/api/therapy-sessions`)
- `POST /` - Start new therapy session
- `GET /` - Get therapy sessions
- `GET /:id` - Get specific session
- `PUT /:id/complete` - Complete therapy session
- `GET /categories` - Get session categories
- `GET /stats` - Therapy session statistics

#### Crisis Intervention (`/api/crisis`)
- `POST /assess` - Crisis assessment
- `GET /resources` - Get crisis resources
- `POST /emergency-contact` - Emergency contact submission
- `GET /hotlines` - Get crisis hotlines

#### Activities (`/api/activities`)
- `POST /log` - Log mental health activity
- `GET /log` - Get activity history
- `PUT /log/:id` - Update activity entry
- `DELETE /log/:id` - Delete activity entry
- `GET /suggestions` - Get activity suggestions

#### Dashboard (`/api/dashboard`)
- `GET /overview` - Get dashboard overview
- `GET /stats` - Get detailed statistics
- `GET /insights` - Get AI-powered insights
- `GET /progress` - Get progress tracking data

#### Goals (`/api/goals`)
- `POST /` - Create a new goal
- `GET /` - Get all goals for the user
- `PUT /:id` - Update a goal (title, frequency, status, etc.)
- `DELETE /:id` - Archive a goal
- `POST /:id/checkin` - Record a daily check-in
- `DELETE /:id/checkin` - Remove today's check-in
- `GET /today` - Get today's goals with completion status
- `GET /analytics` - Get streak and completion analytics

#### Rewards (`/api/rewards`)
- `GET /profile` - Get full reward profile (level, XP, gems, streak, multiplier)
- `POST /xp` - Award XP for an activity
- `POST /gems` - Award gems for an activity
- `GET /achievements` - Get achievement progress (overall, recommended, unviewed)
- `PUT /achievements/:id/view` - Mark achievement as viewed
- `GET /quests` - Get active quests with progress
- `GET /leaderboard` - Get leaderboard rankings

## 🧪 Testing

### Running Tests

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test -- --coverage

# Run tests in watch mode
npm run test:watch

# Run specific test file
npm test -- tests/api.test.js
```

### Test Structure

The test suite covers:
- ✅ **Authentication endpoints** - Registration, login, verification
- ✅ **User management** - Profile operations, password changes
- ✅ **Assessments** - Lifestyle assessments and recommendations
- ✅ **Journal operations** - CRUD operations and analysis
- ✅ **Email functionality** - Mocked email services
- ✅ **Rate limiting** - API protection mechanisms
- ✅ **Error handling** - Graceful error responses
- ✅ **Security** - Input validation and sanitization

### Email Testing

Email functionality is properly mocked in tests to prevent actual emails from being sent. The test suite verifies that:
- Email service functions are called with correct parameters
- Email sending failures are handled gracefully
- Welcome emails are triggered after profile completion

## 🚀 Deployment

### Production Setup

1. **Environment Variables**
   - Set `NODE_ENV=production`
   - Configure production MongoDB URI
   - Set up SendGrid API key for email
   - Use strong JWT secrets

2. **Database Setup**
   - Ensure MongoDB indexes are created
   - Run database seeding if needed

3. **Performance Optimization**
   - Enable compression middleware
   - Configure proper CORS origins
   - Set up rate limiting for production loads

### Deployment Platforms

The API is optimized for deployment on:
- **Vercel** (Recommended) - Serverless deployment
- **Railway** - Container-based deployment
- **Heroku** - Traditional PaaS deployment
- **DigitalOcean App Platform** - Container deployment

## 🏗️ Architecture

### Project Structure

```
backend/
├── src/
│   ├── controllers/          # Request handlers
│   ├── models/              # MongoDB/Mongoose models
│   ├── routes/              # API route definitions
│   ├── middleware/          # Custom middleware
│   ├── services/            # Business logic services
│   ├── config/              # Configuration files
│   ├── utils/               # Utility functions
│   └── app.js               # Express app setup
├── tests/
│   └── api.test.js          # Comprehensive test suite
├── .env                     # Environment variables
├── package.json            # Dependencies and scripts
└── README.md               # This file
```

### Security Features

- **Authentication**: JWT tokens with refresh token rotation
- **Rate Limiting**: Configurable request limits per IP
- **Input Validation**: Express-validator for request validation
- **XSS Protection**: XSS-clean middleware
- **NoSQL Injection Prevention**: Express-mongo-sanitize
- **CORS**: Configured for specific origins
- **Helmet**: Security headers
- **HPP**: HTTP Parameter Pollution prevention

### Database Models

- **User**: Authentication, profile, preferences
- **LifestyleAssessment**: Wellness assessments and scores
- **TherapeuticJournalEntry**: Secure journal entries
- **TherapySession**: Guided therapy session data
- **ActivityLog**: Mental health activity tracking
- **CrisisIntervention**: Crisis support records

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Make your changes
4. Run tests (`npm test`)
5. Run linting (`npm run lint:fix`)
6. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
7. Push to the branch (`git push origin feature/AmazingFeature`)
8. Open a Pull Request

### Development Guidelines

- Follow the existing code style (ESLint + Prettier)
- Write comprehensive tests for new features
- Update documentation for API changes
- Ensure all tests pass before submitting PR
- Use meaningful commit messages

## 📝 API Rate Limits

- **Authentication endpoints**: 5 requests per 15 minutes per IP
- **General endpoints**: 100 requests per 15 minutes per user
- **File upload endpoints**: 10 requests per hour per user

## 🔧 Available Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm test` - Run test suite
- `npm run test:watch` - Run tests in watch mode
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Run ESLint with auto-fix
- `npm run seed` - Seed database with sample data

