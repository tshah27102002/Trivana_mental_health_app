/* eslint-disable no-useless-escape */
/* eslint-disable radix */
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const userSchema = new mongoose.Schema({
  // Basic Information
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      'Please provide a valid email'
    ]
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false
  },
  
  // Personal Information
  birthDate: {
    type: Date
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'non-binary', 'prefer-not-to-say', 'other']
  },
  phoneNumber: {
    type: String,
    trim: true,
    match: [/^[\+]?[\d\s\-\(\)]{7,20}$/, 'Please provide a valid phone number']
  },
  
  // Academic Information (completed during onboarding)
  institutionType: {
    type: String,
    enum: ['university', 'college', 'community-college', 'trade-school', 'high-school', 'other']
  },
  institutionName: {
    type: String,
    trim: true
  },
  major: {
    type: String,
    trim: true
  },
  currentYear: {
    type: String,
    enum: [
      // High school grades
      '9th-grade', '10th-grade', '11th-grade', '12th-grade',
      // College years
      'freshman', 'sophomore', 'junior', 'senior', '5th-year', 'graduate',
      // General
      'other'
    ]
  },

  // Wellness Focus Areas
  primaryConcerns: [{
    type: String,
    enum: [
      'stress', 'anxiety', 'depression', 'sleep', 'focus', 'relationships', 'academic', 'selfesteem',
      'emotional-regulation', 'lovingkindness', 'self-confidence', 'purpose-meaning', 'insight-wisdom'
    ]
  }],

  // Address Information
  address: {
    streetAddress: {
      type: String,
      trim: true,
      maxlength: [200, 'Street address cannot exceed 200 characters']
    },
    apartmentUnit: {
      type: String,
      trim: true,
      maxlength: [50, 'Apartment/unit cannot exceed 50 characters']
    },
    city: {
      type: String,
      trim: true,
      maxlength: [100, 'City name cannot exceed 100 characters']
    },
    state: {
      type: String,
      trim: true,
      maxlength: [100, 'State/province cannot exceed 100 characters']
    },
    zipCode: {
      type: String,
      trim: true,
      maxlength: [20, 'ZIP/postal code cannot exceed 20 characters']
    },
    country: {
      type: String,
      trim: true,
      maxlength: [100, 'Country name cannot exceed 100 characters'],
      default: 'United States'
    },
    fullAddress: {
      type: String,
      trim: true,
      maxlength: [500, 'Full address cannot exceed 500 characters']
    },
    // Geographic coordinates for location-based features
    coordinates: {
      latitude: {
        type: Number,
        min: -90,
        max: 90
      },
      longitude: {
        type: Number,
        min: -180,
        max: 180
      }
    },
    // When address was added/updated
    updatedAt: {
      type: Date,
      default: Date.now
    }
  },

  // Lifestyle Assessment Summary
  lifestyleAssessment: {
    physicalExercise: {
      answer: String,
      score: {
        type: Number,
        min: 1,
        max: 9
      },
      question: String
    },
    phoneUsage: {
      answer: String,
      score: {
        type: Number,
        min: 1,
        max: 9
      },
      question: String
    },
    aloneTime: {
      answer: String,
      score: {
        type: Number,
        min: 1,
        max: 9
      },
      question: String
    },
    socializing: {
      answer: String,
      score: {
        type: Number,
        min: 1,
        max: 9
      },
      question: String
    },
    leisureTime: {
      answer: String,
      score: {
        type: Number,
        min: 1,
        max: 9
      },
      question: String
    },
    sleepHours: {
      answer: String,
      score: {
        type: Number,
        min: 1,
        max: 9
      },
      question: String
    },
    totalScore: {
      type: Number,
      min: 6,
      max: 54
    },
    wellnessLevel: {
      type: String,
      enum: ['excellent', 'good', 'moderate', 'concerning', 'poor'],
      default: 'moderate'
    },
    completedAt: {
      type: Date
    }
  },

  // Onboarding Questionnaire Responses (stores full Q&A for AI context)
  onboardingResponses: [{
    questionId: {
      type: String,
      required: true
    },
    question: {
      type: String,
      required: true
    },
    answer: {
      type: mongoose.Schema.Types.Mixed, // string, string[], or object
      required: true
    },
    category: {
      type: String,
      enum: [
        'daily-routine',
        'self-care-time',
        'wellness-focus',
        'eating-habits',
        'happiness-pocket',
        'personal-joy',
        'mental-health-practices',
        'relationship-support',
        'goals-motivation'
      ]
    },
    answeredAt: {
      type: Date,
      default: Date.now
    }
  }],

  // Communication Preferences
  communicationStyle: {
    type: String,
    enum: ['friendly', 'professional', 'gentle', 'motivational']
  },
  notificationFrequency: {
    type: String,
    enum: ['daily', 'few-times-week', 'weekly', 'on-demand', 'emergency-only']
  },

  // Reward System Integration
  rewards: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'UserRewards'
  },

  // Campus Information (for leaderboards)
  campus: {
    type: String,
    trim: true,
    index: true // For campus leaderboard queries
  },
  graduationYear: {
    type: Number,
    min: 2020,
    max: 2050
  },

  // Privacy Settings (for reward system)
  showOnLeaderboard: {
    type: Boolean,
    default: true
  },

  // Account Status
  isActive: {
    type: Boolean,
    default: true
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  
  // Security
  resetPasswordToken: String,
  resetPasswordExpire: Date,
  emailVerificationToken: String,
  emailVerificationExpire: Date,
  
  // Profile Completion Tracking
  profileCompletionStep: {
    type: String,
    enum: [
      'email-verification',    // Email not verified yet
      'birthdate',             // Needs birthdate
      'gender',                // Needs gender
      'academic-info',         // Needs institution info
      'phone-number',          // Needs phone number
      'wellness-concerns',     // Needs primary concerns
      'address',               // Needs address
      'stress-level',          // Needs stress/support info
      'lifestyle-assessment',  // Needs lifestyle questions
      'daily-routine',         // Needs daily routine & self-care time
      'eating-habits',         // Needs eating habits info
      'happiness-pocket',      // Needs happiness triggers
      'personal-joy',          // Needs personal joy & practices
      'relationship-support',  // Needs relationship info
      'goals-motivation',      // Needs goals & motivation
      'completed'              // Profile fully completed
    ],
    default: 'email-verification'
  },

  // Timestamps
  lastLogin: Date,
  profileCompletedAt: Date
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for age calculation
userSchema.virtual('age').get(function() {
  if (!this.birthDate) return null;
  
  const today = new Date();
  const birthDate = new Date(this.birthDate);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
});

// Virtual for wellness level description
userSchema.virtual('wellnessLevelDescription').get(function() {
  if (!this.lifestyleAssessment || !this.lifestyleAssessment.wellnessLevel) return null;
  
  switch(this.lifestyleAssessment.wellnessLevel) {
    case 'excellent': return 'Excellent lifestyle habits supporting optimal well-being';
    case 'good': return 'Good lifestyle habits with minor areas for improvement';
    case 'moderate': return 'Balanced lifestyle with some areas for optimization';
    case 'concerning': return 'Several lifestyle areas need improvement';
    case 'poor': return 'Lifestyle patterns need immediate attention';
    default: return 'Lifestyle assessment not completed';
  }
});

// Index for performance (email already has unique index from schema)
userSchema.index({ 'lifestyleAssessment.wellnessLevel': 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ campus: 1 }); // For campus leaderboard

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }

  const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_ROUNDS) || 12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Calculate wellness level before saving
userSchema.pre('save', function(next) {
  if (this.lifestyleAssessment && this.lifestyleAssessment.totalScore) {
    const score = this.lifestyleAssessment.totalScore;
    if (score <= 20) this.lifestyleAssessment.wellnessLevel = 'poor';
    else if (score <= 30) this.lifestyleAssessment.wellnessLevel = 'concerning';
    else if (score <= 40) this.lifestyleAssessment.wellnessLevel = 'moderate';
    else if (score <= 48) this.lifestyleAssessment.wellnessLevel = 'good';
    else this.lifestyleAssessment.wellnessLevel = 'excellent';
  }
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate JWT token
userSchema.methods.generateAuthToken = function() {
  return jwt.sign(
    { id: this._id, email: this.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE }
  );
};

// Generate refresh token
userSchema.methods.generateRefreshToken = function() {
  return jwt.sign(
    { id: this._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRE }
  );
};

// Generate reset password token
userSchema.methods.generateResetPasswordToken = function() {
  const resetToken = crypto.randomBytes(20).toString('hex');
  
  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
  
  this.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes
  
  return resetToken;
};

// Generate email verification code (6 digits)
userSchema.methods.generateEmailVerificationCode = function() {
  // Generate 6-digit random code
  const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
  
  // Store hashed version in database for security
  this.emailVerificationToken = crypto
    .createHash('sha256')
    .update(verificationCode)
    .digest('hex');
  
  this.emailVerificationExpire = Date.now() + 10 * 60 * 1000; // 10 minutes (shorter for codes)
  
  return verificationCode; // Return plain code for email
};

userSchema.methods.generatePasswordResetCode = function() {
  // Generate 6-digit random code
  const resetCode = Math.floor(100000 + Math.random() * 900000).toString();

  // Store hashed version in database for security
  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetCode)
    .digest('hex');

  this.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes

  return resetCode; // Return plain code for email
};

export default mongoose.model('User', userSchema);