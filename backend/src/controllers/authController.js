import crypto from 'crypto';
import User from '../models/User.js';
import UserRewards from '../models/UserRewards.js';
import LifestyleAssessment from '../models/LifestyleAssessment.js';
import logger from '../config/logger.js';
import emailService from '../services/emailService.js';

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    const { firstName, lastName, email, password } = req.body;

    // Check if user already exists (case insensitive)
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email address'
      });
    }

    // Create user with normalized email
    const user = await User.create({
      firstName,
      lastName,
      email: email.toLowerCase(),
      password
    });

    // Create UserRewards profile immediately after user creation
    try {
      await UserRewards.create({
        user: user._id
      });
      logger.info(`UserRewards profile created for user: ${user._id}`);
    } catch (rewardsError) {
      logger.warn(`Failed to create UserRewards for ${user.email}: ${rewardsError.message}`);
      // Don't fail registration if rewards creation fails
    }

    // Generate email verification code (6 digits)
    const verificationCode = user.generateEmailVerificationCode();
    await user.save();

    // Send verification email
    try {
      await emailService.sendVerificationEmail(user.email, verificationCode, user.firstName);
    } catch (emailError) {
      logger.warn(`Failed to send verification email to ${user.email}: ${emailError.message}`);
    }

    // Generate JWT token
    const token = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    // Remove password from response
    user.password = undefined;

    logger.info(`New user registered: ${user.email}`);

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please check your email for verification.',
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          isEmailVerified: user.isEmailVerified,
          createdAt: user.createdAt
        },
        tokens: {
          accessToken: token,
          refreshToken,
          expiresIn: process.env.JWT_EXPIRE
        }
      }
    });
  } catch (error) {
    logger.error(`Registration error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Registration failed. Please try again.'
    });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check for user and include password (case insensitive)
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account has been deactivated. Please contact support.'
      });
    }

    // Validate password
    const isPasswordCorrect = await user.comparePassword(password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check email verification status
    if (!user.isEmailVerified) {
      // Generate new verification code
      const verificationCode = user.generateEmailVerificationCode();
      await user.save();

      // Send new verification email
      try {
        await emailService.sendVerificationEmail(user.email, verificationCode, user.firstName);
        logger.info(`Verification email resent to unverified user: ${user.email}`);
      } catch (emailError) {
        logger.warn(`Failed to send verification email: ${emailError.message}`);
      }

      // Return special response for unverified email
      return res.status(403).json({
        success: false,
        requiresEmailVerification: true,
        email: user.email,
        message: 'Please verify your email address. A new verification code has been sent to your email.'
      });
    }

    // Ensure UserRewards exists for this user (for existing users who registered before rewards system)
    try {
      const existingRewards = await UserRewards.findOne({ user: user._id });
      if (!existingRewards) {
        await UserRewards.create({ user: user._id });
        logger.info(`UserRewards profile created for existing user: ${user._id}`);
      }
    } catch (rewardsError) {
      logger.warn(`Failed to ensure UserRewards for ${user.email}: ${rewardsError.message}`);
    }

    // Generate tokens first
    const token = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    // Update last login only after successful token generation
    user.lastLogin = new Date();
    await user.save();

    // Remove password from response
    user.password = undefined;

    logger.info(`User logged in: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          isEmailVerified: user.isEmailVerified,
          profileCompletionStep: user.profileCompletionStep,
          profileCompletedAt: user.profileCompletedAt,
          birthDate: user.birthDate,
          gender: user.gender,
          institutionType: user.institutionType,
          institutionName: user.institutionName,
          major: user.major,
          currentYear: user.currentYear,
          phoneNumber: user.phoneNumber,
          primaryConcerns: user.primaryConcerns,
          address: user.address,
          lifestyleAssessment: user.lifestyleAssessment,
          stressAssessment: user.stressAssessment,
          onboardingResponses: user.onboardingResponses,
          lastLogin: user.lastLogin
        },
        tokens: {
          accessToken: token,
          refreshToken,
          expiresIn: process.env.JWT_EXPIRE
        }
      }
    });
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.'
    });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: user.fullName,
          email: user.email,
          isEmailVerified: user.isEmailVerified,
          birthDate: user.birthDate,
          gender: user.gender,
          age: user.age,
          institutionType: user.institutionType,
          institutionName: user.institutionName,
          major: user.major,
          currentYear: user.currentYear,
          phoneNumber: user.phoneNumber,
          primaryConcerns: user.primaryConcerns,
          address: user.address,
          stressAssessment: user.stressAssessment,
          communicationStyle: user.communicationStyle,
          notificationFrequency: user.notificationFrequency,
          onboardingResponses: user.onboardingResponses,
          profileCompletedAt: user.profileCompletedAt,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt
        }
      }
    });
  } catch (error) {
    logger.error(`Get current user error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve user information'
    });
  }
};

// @desc    Update personal information (birthdate and gender)
// @route   PUT /api/auth/personal-info
// @access  Private
const updatePersonalInfo = async (req, res) => {
  try {
    const { birthDate, gender, phoneNumber } = req.body;

    // Debug logging for birthDate issue
    logger.info(`updatePersonalInfo called with: birthDate=${birthDate}, gender=${gender}, phoneNumber=${phoneNumber}`);
    logger.info(`birthDate type: ${typeof birthDate}, value: ${JSON.stringify(birthDate)}`);

    const updateData = {};

    if (gender) {
      updateData.gender = gender;
    }

    if (birthDate) {
      updateData.birthDate = new Date(birthDate);
      logger.info(`Setting birthDate to: ${updateData.birthDate}`);
    } else {
      logger.warn(`birthDate was falsy: ${birthDate}`);
    }

    if (phoneNumber !== undefined) {
      updateData.phoneNumber = phoneNumber;
    }

    logger.info(`updateData to be saved: ${JSON.stringify(updateData)}`);

    // Get current user to check existing fields
    const currentUser = await User.findById(req.user.id);

    // Update profile completion step based on what's being updated
    if (phoneNumber !== undefined && phoneNumber && currentUser.profileCompletionStep === 'phone-number') {
      // Phone number step completed
      updateData.profileCompletionStep = 'wellness-concerns';
    } else if (birthDate && gender) {
      // Both birthdate and gender provided together
      updateData.profileCompletionStep = 'academic-info';
    } else if (gender && currentUser.birthDate) {
      // Gender provided and birthdate already exists
      updateData.profileCompletionStep = 'academic-info';
    } else if (birthDate && currentUser.gender) {
      // Birthdate provided and gender already exists
      updateData.profileCompletionStep = 'academic-info';
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      { new: true, runValidators: true }
    );

    logger.info(`Personal info updated for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Personal information updated successfully',
      data: {
        user: {
          id: user._id,
          birthDate: user.birthDate,
          gender: user.gender,
          phoneNumber: user.phoneNumber,
          age: user.age
        }
      }
    });
  } catch (error) {
    logger.error(`Personal info update error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update personal information'
    });
  }
};

// @desc    Update academic information
// @route   PUT /api/auth/academic-info
// @access  Private
const updateAcademicInfo = async (req, res) => {
  try {
    const { institutionType, institutionName, major, currentYear } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        institutionType,
        institutionName,
        major,
        currentYear,
        // Update profile completion step to phone-number after academic info
        profileCompletionStep: 'phone-number'
      },
      { new: true, runValidators: true }
    );

    logger.info(`Academic info updated for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Academic information updated successfully',
      data: {
        user: {
          id: user._id,
          institutionType: user.institutionType,
          institutionName: user.institutionName,
          major: user.major,
          currentYear: user.currentYear
        }
      }
    });
  } catch (error) {
    logger.error(`Academic info update error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update academic information'
    });
  }
};

// @desc    Update primary concerns
// @route   PUT /api/auth/primary-concerns
// @access  Private
const updatePrimaryConcerns = async (req, res) => {
  try {
    const { primaryConcerns } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        primaryConcerns,
        // Update profile completion step to address after primary concerns
        profileCompletionStep: 'address'
      },
      { new: true, runValidators: true }
    );

    logger.info(`Primary concerns updated for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Primary concerns updated successfully',
      data: {
        user: {
          id: user._id,
          primaryConcerns: user.primaryConcerns
        }
      }
    });
  } catch (error) {
    logger.error(`Primary concerns update error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update primary concerns'
    });
  }
};

// @desc    Submit lifestyle assessment
// @route   POST /api/auth/lifestyle-assessment
// @access  Private
const submitLifestyleAssessment = async (req, res) => {
  try {
    const { responses, completionTime } = req.body;

    // Debug logging
    logger.info(`Lifestyle assessment request for user ${req.user.email}:`, JSON.stringify(req.body, null, 2));

    // Validate that all required responses are present
    if (!responses) {
      return res.status(400).json({
        success: false,
        message: 'Responses object is required'
      });
    }

    const requiredFields = ['physicalExercise', 'phoneUsage', 'aloneTime', 'socializing', 'leisureTime', 'sleepHours'];
    const missingFields = requiredFields.filter(field => !responses[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required response fields: ${missingFields.join(', ')}`
      });
    }

    // Use centralized questions configuration
    const { getQuestionsMap } = await import('../config/lifestyleQuestions.js');
    const questionsMap = getQuestionsMap();

    // Add question text to each response
    const responsesWithQuestions = {};
    Object.keys(responses).forEach(key => {
      responsesWithQuestions[key] = {
        ...responses[key],
        question: questionsMap[key]
      };
    });

    logger.info(`📊 Responses with questions for ${req.user.email}:`, responsesWithQuestions);

    // Create lifestyle assessment record
    const assessment = await LifestyleAssessment.create({
      user: req.user.id,
      responses: responsesWithQuestions,
      completionTime,
      assessmentType: 'initial'
    });

    // Update user's lifestyle assessment summary with full response objects
    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        'lifestyleAssessment.physicalExercise': responsesWithQuestions.physicalExercise,
        'lifestyleAssessment.phoneUsage': responsesWithQuestions.phoneUsage,
        'lifestyleAssessment.aloneTime': responsesWithQuestions.aloneTime,
        'lifestyleAssessment.socializing': responsesWithQuestions.socializing,
        'lifestyleAssessment.leisureTime': responsesWithQuestions.leisureTime,
        'lifestyleAssessment.sleepHours': responsesWithQuestions.sleepHours,
        'lifestyleAssessment.totalScore': assessment.totalScore,
        'lifestyleAssessment.wellnessLevel': assessment.wellnessLevel,
        'lifestyleAssessment.completedAt': new Date(),
        // Advance to daily routine questions after lifestyle assessment
        'profileCompletionStep': 'daily-routine'
      },
      { new: true, runValidators: true }
    );

    logger.info(`Lifestyle assessment completed for user: ${user.email} - Wellness Level: ${assessment.wellnessLevel}`);

    res.status(201).json({
      success: true,
      message: 'Lifestyle assessment completed successfully',
      data: {
        assessment: {
          id: assessment._id,
          totalScore: assessment.totalScore,
          averageScore: assessment.averageScore,
          wellnessLevel: assessment.wellnessLevel,
          wellnessDescription: assessment.wellnessDescription,
          recommendations: assessment.recommendations,
          completedAt: assessment.createdAt
        },
        user: {
          lifestyleAssessment: user.lifestyleAssessment
        }
      }
    });
  } catch (error) {
    logger.error(`Lifestyle assessment error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to submit lifestyle assessment'
    });
  }
};

// @desc    Update address information
// @route   PUT /api/auth/address
// @access  Private
const updateAddress = async (req, res) => {
  try {
    const { 
      streetAddress, 
      apartmentUnit, 
      city, 
      state, 
      zipCode, 
      country = 'United States',
      latitude,
      longitude
    } = req.body;

    // Build full address string
    const fullAddressParts = [streetAddress, city, state, zipCode, country].filter(Boolean);
    const fullAddress = fullAddressParts.join(', ');

    const addressData = {
      'address.streetAddress': streetAddress,
      'address.apartmentUnit': apartmentUnit,
      'address.city': city,
      'address.state': state,
      'address.zipCode': zipCode,
      'address.country': country,
      'address.fullAddress': fullAddress,
      'address.updatedAt': new Date()
    };

    // Add coordinates if provided
    if (latitude !== null && longitude !== null) {
      addressData['address.coordinates.latitude'] = latitude;
      addressData['address.coordinates.longitude'] = longitude;
    }

    // Add profile completion step update
    addressData.profileCompletionStep = 'stress-level';

    const user = await User.findByIdAndUpdate(
      req.user.id,
      addressData,
      { new: true, runValidators: true }
    );

    logger.info(`Address updated for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Address updated successfully',
      data: {
        user: {
          id: user._id,
          address: user.address
        }
      }
    });
  } catch (error) {
    logger.error(`Address update error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update address'
    });
  }
};

// @desc    Update communication preferences
// @route   PUT /api/auth/communication-preferences
// @access  Private
const updateCommunicationPreferences = async (req, res) => {
  try {
    const { communicationStyle, notificationFrequency } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        communicationStyle,
        notificationFrequency,
        profileCompletionStep: 'completed',
        profileCompletedAt: new Date()
      },
      { new: true, runValidators: true }
    );

    logger.info(`Communication preferences updated for user: ${user.email} - Profile completed`);

    // Send welcome email after profile completion
    try {
      const stressLevel = user.stressAssessment?.level || user.lifestyleAssessment?.wellnessLevel || 'moderate';
      await emailService.sendWelcomeEmail(user.email, user.firstName, stressLevel);
    } catch (emailError) {
      logger.warn(`Failed to send welcome email to ${user.email}: ${emailError.message}`);
    }

    res.status(200).json({
      success: true,
      message: 'Communication preferences updated successfully. Profile setup complete!',
      data: {
        user: {
          id: user._id,
          communicationStyle: user.communicationStyle,
          notificationFrequency: user.notificationFrequency,
          profileCompletedAt: user.profileCompletedAt
        }
      }
    });
  } catch (error) {
    logger.error(`Communication preferences update error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update communication preferences'
    });
  }
};

// @desc    Save onboarding questionnaire responses
// @route   PUT /api/auth/onboarding-responses
// @access  Private
const updateOnboardingResponses = async (req, res) => {
  try {
    const { responses, nextStep } = req.body;

    if (!responses || !Array.isArray(responses) || responses.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Responses array is required'
      });
    }

    // Validate each response has required fields
    for (const r of responses) {
      if (!r.questionId || !r.question || r.answer === undefined || r.answer === null) {
        return res.status(400).json({
          success: false,
          message: `Each response must have questionId, question, and answer. Missing in: ${r.questionId || 'unknown'}`
        });
      }
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Upsert responses: update existing by questionId or add new ones
    for (const newResp of responses) {
      const existingIdx = user.onboardingResponses.findIndex(
        r => r.questionId === newResp.questionId
      );
      const responseData = {
        questionId: newResp.questionId,
        question: newResp.question,
        answer: newResp.answer,
        category: newResp.category,
        answeredAt: new Date()
      };

      if (existingIdx >= 0) {
        user.onboardingResponses[existingIdx] = responseData;
      } else {
        user.onboardingResponses.push(responseData);
      }
    }

    // Update profile completion step if provided
    const validSteps = [
      'daily-routine', 'eating-habits', 'happiness-pocket',
      'personal-joy', 'relationship-support', 'goals-motivation', 'completed'
    ];
    if (nextStep && validSteps.includes(nextStep)) {
      user.profileCompletionStep = nextStep;
      if (nextStep === 'completed') {
        user.profileCompletedAt = new Date();
      }
    }

    await user.save();

    logger.info(`Onboarding responses updated for user: ${user.email} (${responses.length} responses, step: ${nextStep || 'unchanged'})`);

    res.status(200).json({
      success: true,
      message: 'Onboarding responses saved successfully',
      data: {
        responsesCount: user.onboardingResponses.length,
        profileCompletionStep: user.profileCompletionStep
      }
    });
  } catch (error) {
    logger.error(`Onboarding responses update error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to save onboarding responses'
    });
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';

    const user = await User.findOne({ email: normalizedEmail });
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No user found with that email address'
      });
    }

    // Generate 6-digit reset code instead of token
    const resetCode = user.generatePasswordResetCode();
    await user.save();

    // Send reset email with code
    try {
      await emailService.sendPasswordResetCodeEmail(user.email, resetCode, user.firstName);
      
      res.status(200).json({
        success: true,
        message: 'Password reset code sent to your email'
      });
    } catch (emailError) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save();
      
      logger.error(`Failed to send reset email: ${emailError.message}`);
      
      return res.status(500).json({
        success: false,
        message: 'Failed to send password reset email. Please try again.'
      });
    }
  } catch (error) {
    logger.error(`Forgot password error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Password reset request failed. Please try again.'
    });
  }
};

// @desc    Reset password
// @route   PUT /api/auth/reset-password/:resetToken
// @access  Public
const resetPassword = async (req, res) => {
  try {
    const { password } = req.body;
    const { resetToken } = req.params;

    // Hash the token to compare with stored hash
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token'
      });
    }

    // Set new password
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    // Generate new tokens
    const token = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    logger.info(`Password reset successful for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password reset successful',
      data: {
        tokens: {
          accessToken: token,
          refreshToken,
          expiresIn: process.env.JWT_EXPIRE
        }
      }
    });
  } catch (error) {
    logger.error(`Reset password error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Password reset failed. Please try again.'
    });
  }
};

// @desc    Reset password with 6-digit code (for mobile app)
// @route   POST /api/auth/reset-password-code
// @access  Public
const resetPasswordWithCode = async (req, res) => {
  try {
    const { email, resetCode, password } = req.body;

    // Hash the reset code to compare with stored hash
    const hashedCode = crypto
      .createHash('sha256')
      .update(resetCode)
      .digest('hex');

    const user = await User.findOne({
      email,
      resetPasswordToken: hashedCode,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset code'
      });
    }

    // Set new password
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    // Generate new tokens
    const token = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    logger.info(`Password reset with code successful for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password reset successful',
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          isEmailVerified: user.isEmailVerified
        },
        tokens: {
          accessToken: token,
          refreshToken,
          expiresIn: process.env.JWT_EXPIRE
        }
      }
    });
  } catch (error) {
    logger.error(`Reset password with code error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Password reset failed. Please try again.'
    });
  }
};

// @desc    Verify email with 6-digit code
// @route   POST /api/auth/verify-email
// @access  Public
const verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;
    
    // Debug logging
    logger.info(`Verification attempt - Email: ${email}, Code: ${code}, Body: ${JSON.stringify(req.body)}`);

    // Validate input
    if (!email || !code) {
      logger.warn(`Missing verification data - Email: ${email}, Code: ${code}`);
      return res.status(400).json({
        success: false,
        message: 'Email and verification code are required'
      });
    }

    // Validate code format (6 digits)
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({
        success: false,
        message: 'Verification code must be 6 digits'
      });
    }

    // Hash the code to compare with stored hash
    const hashedCode = crypto
      .createHash('sha256')
      .update(code)
      .digest('hex');

    // First check if user exists and is already verified
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    
    if (!existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User not found'
      });
    }

    // If user is already verified, return success (idempotent operation)
    if (existingUser.isEmailVerified) {
      logger.info(`Email already verified for user: ${existingUser.email}`);
      
      // Generate fresh tokens for automatic authentication
      const accessToken = existingUser.generateAuthToken();
      const refreshToken = existingUser.generateRefreshToken();

      return res.status(200).json({
        success: true,
        message: 'Email already verified',
        data: {
          user: {
            id: existingUser._id,
            email: existingUser.email,
            firstName: existingUser.firstName,
            lastName: existingUser.lastName,
            isEmailVerified: existingUser.isEmailVerified
          },
          tokens: {
            accessToken,
            refreshToken
          }
        }
      });
    }

    // Find user with valid verification token
    const user = await User.findOne({
      email: email.toLowerCase(),
      emailVerificationToken: hashedCode,
      emailVerificationExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code'
      });
    }

    // Verify email
    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpire = undefined;
    // Update profile completion step to next step after email verification
    user.profileCompletionStep = 'birthdate';
    await user.save();

    logger.info(`Email verified for user: ${user.email}`);

    // Generate tokens for automatic authentication after verification
    const accessToken = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    res.status(200).json({
      success: true,
      message: 'Email verified successfully',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          isEmailVerified: user.isEmailVerified
        },
        tokens: {
          accessToken,
          refreshToken
        }
      }
    });
  } catch (error) {
    logger.error(`Email verification error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Email verification failed'
    });
  }
};

// @desc    Resend verification code
// @route   POST /api/auth/resend-verification
// @access  Public
const resendVerificationCode = async (req, res) => {
  try {
    logger.info('=== RESEND VERIFICATION REQUEST ===');
    logger.info(`Request body: ${JSON.stringify(req.body, null, 2)}`);
    logger.info(`Headers: ${JSON.stringify(req.headers, null, 2)}`);
    
    const { email } = req.body;

    if (!email) {
      logger.error('Missing email in resend verification request');
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }
    
    logger.info(`Resend verification requested for email: ${email}`);

    const user = await User.findOne({ email: email.toLowerCase() });
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No user found with that email address'
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email is already verified'
      });
    }

    // Generate new verification code
    const verificationCode = user.generateEmailVerificationCode();
    await user.save();

    // Send verification email
    try {
      logger.info(`Sending verification email to: ${user.email} with code: ${verificationCode}`);
      await emailService.sendVerificationEmail(user.email, verificationCode, user.firstName);
      
      logger.info(`✅ Verification email sent successfully to: ${user.email}`);
      res.status(200).json({
        success: true,
        message: 'Verification code sent successfully'
      });
    } catch (emailError) {
      logger.error(`Failed to resend verification email: ${emailError.message}`);
      
      return res.status(500).json({
        success: false,
        message: 'Failed to send verification code. Please try again.'
      });
    }
  } catch (error) {
    logger.error(`Resend verification error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to resend verification code'
    });
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
const logout = async (req, res) => {
  try {
    // In a production app, you might want to blacklist the token
    // For now, we'll just return a success message
    
    logger.info(`User logged out: ${req.user.email}`);
    
    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    logger.error(`Logout error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
};

export {
  register,
  login,
  getMe,
  updatePersonalInfo,
  updateAcademicInfo,
  updatePrimaryConcerns,
  submitLifestyleAssessment,
  updateAddress,
  updateCommunicationPreferences,
  updateOnboardingResponses,
  forgotPassword,
  resetPassword,
  resetPasswordWithCode,
  verifyEmail,
  resendVerificationCode,
  logout
};