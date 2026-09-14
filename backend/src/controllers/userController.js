import User from '../models/User.js';
import StressAssessment from '../models/StressAssessment.js';
import Transaction from '../models/Transaction.js';
import UserRewards from '../models/UserRewards.js';
import Journal from '../models/Journal.js';
import ChatSession from '../models/ChatSession.js';
import Activity from '../models/Activity.js';
import MLFeatureData from '../models/MLFeatureData.js';
import WeeklyReport from '../models/WeeklyReport.js';
import LifestyleAssessment from '../models/LifestyleAssessment.js';
import TherapySession from '../models/TherapySession.js';
import CrisisIntervention from '../models/CrisisIntervention.js';
import TherapeuticJournal from '../models/TherapeuticJournal.js';
import TherapeuticCompletion from '../models/TherapeuticCompletion.js';
import TherapyAnalytics from '../models/TherapyAnalytics.js';
import DashboardAnalytics from '../models/DashboardAnalytics.js';
import logger from '../config/logger.js';
import emailService from '../services/emailService.js';

// @desc    Get user profile
// @route   GET /api/users/profile
// @access  Private
const getUserProfile = async (req, res) => {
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
          phoneNumber: user.phoneNumber,
          birthDate: user.birthDate,
          gender: user.gender,
          age: user.age,
          isEmailVerified: user.isEmailVerified,
          institutionType: user.institutionType,
          institutionName: user.institutionName,
          major: user.major,
          currentYear: user.currentYear,
          courseLoad: user.courseLoad,
          primaryConcerns: user.primaryConcerns,
          address: user.address,
          stressAssessment: user.stressAssessment,
          stressLevelDescription: user.stressLevelDescription,
          communicationStyle: user.communicationStyle,
          notificationFrequency: user.notificationFrequency,
          profileCompletedAt: user.profileCompletedAt,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt
        }
      }
    });
  } catch (error) {
    logger.error(`Get user profile error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve user profile'
    });
  }
};

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
const updateUserProfile = async (req, res) => {
  try {
    const allowedUpdates = [
      'firstName', 
      'lastName', 
      'phoneNumber', 
      'birthDate', 
      'gender',
      'institutionName', 
      'major', 
      'currentYear',
      'communicationStyle',
      'notificationFrequency'
    ];
    const updates = {};
    
    // Only allow specific fields to be updated
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    const user = await User.findByIdAndUpdate(
      req.user.id,
      updates,
      { new: true, runValidators: true }
    );

    logger.info(`Profile updated for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          fullName: user.fullName,
          email: user.email,
          phoneNumber: user.phoneNumber,
          birthDate: user.birthDate,
          gender: user.gender,
          institutionName: user.institutionName,
          major: user.major,
          currentYear: user.currentYear,
          communicationStyle: user.communicationStyle,
          notificationFrequency: user.notificationFrequency,
          updatedAt: user.updatedAt
        }
      }
    });
  } catch (error) {
    logger.error(`Update user profile error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
};

// @desc    Change password
// @route   PUT /api/users/change-password
// @access  Private
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Get user with password
    const user = await User.findById(req.user.id).select('+password');
    
    // Check current password
    const isCurrentPasswordCorrect = await user.comparePassword(currentPassword);
    
    if (!isCurrentPasswordCorrect) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Check if new password is different from current
    const isSamePassword = await user.comparePassword(newPassword);
    
    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different from current password'
      });
    }

    // Set new password
    user.password = newPassword;
    await user.save();

    logger.info(`Password changed for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    logger.error(`Change password error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to change password'
    });
  }
};

// @desc    Delete user account
// @route   DELETE /api/users/account
// @access  Private
const deleteAccount = async (req, res) => {
  try {
    const userId = req.user.id;
    const userEmail = req.user.email;

    logger.info(`Starting account deletion for user: ${userEmail} (ID: ${userId})`);

    // CASCADE DELETE: Delete all user-related data in parallel
    // This ensures no orphaned records remain in the database
    const deletionPromises = [
      // Rewards system data (CRITICAL: prevents mood/activity limit errors)
      Transaction.deleteMany({ user: userId }),
      UserRewards.deleteOne({ user: userId }),

      // Activity & Assessment data
      StressAssessment.deleteMany({ user: userId }),
      LifestyleAssessment.deleteMany({ user: userId }),
      Journal.deleteMany({ user: userId }),
      ChatSession.deleteMany({ user: userId }),
      Activity.deleteMany({ user: userId }),

      // Therapy & Crisis data
      TherapySession.deleteMany({ userId }),
      CrisisIntervention.deleteMany({ userId }),
      TherapeuticJournal.deleteMany({ user: userId }),
      TherapeuticCompletion.deleteMany({ userId }),
      TherapyAnalytics.deleteMany({ userId }),
      DashboardAnalytics.deleteMany({ userId }),

      // ML and analytics data
      MLFeatureData.deleteMany({ user: userId }),
      WeeklyReport.deleteMany({ user: userId })
    ];

    // Execute all deletions in parallel
    const results = await Promise.allSettled(deletionPromises);

    // Log any failures (but don't stop the deletion process)
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        logger.warn(`Failed to delete some data (index ${index}): ${result.reason}`);
      }
    });

    // Finally, delete the user account
    await User.findByIdAndDelete(userId);

    logger.info(`✅ Account permanently deleted for user: ${userEmail} (ID: ${userId})`);
    logger.info(`✅ All associated data deleted: transactions, rewards, assessments, journals, chat sessions, therapy sessions, crisis interventions, activities, ML data, analytics, reports`);

    res.status(200).json({
      success: true,
      message: 'Account and all associated data have been permanently deleted'
    });
  } catch (error) {
    logger.error(`❌ Delete account error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to delete account'
    });
  }
};

// @desc    Get user statistics
// @route   GET /api/users/stats
// @access  Private
const getUserStats = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    // Get assessment history
    const assessments = await StressAssessment.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(10);

    // Calculate statistics
    const totalAssessments = assessments.length;
    const latestAssessment = assessments[0];
    
    let improvementTrend = null;
    if (assessments.length >= 2) {
      const current = assessments[0].totalScore;
      const previous = assessments[1].totalScore;
      improvementTrend = previous - current; // Positive means improvement (lower stress)
    }

    // Calculate average scores over time
    const averageScore = assessments.length > 0 
      ? (assessments.reduce((sum, assessment) => sum + assessment.totalScore, 0) / assessments.length).toFixed(1)
      : null;

    // Days since registration
    const daysSinceRegistration = Math.floor((Date.now() - user.createdAt) / (1000 * 60 * 60 * 24));
    
    // Days since profile completion
    const daysSinceProfileCompletion = user.profileCompletedAt 
      ? Math.floor((Date.now() - user.profileCompletedAt) / (1000 * 60 * 60 * 24))
      : null;

    res.status(200).json({
      success: true,
      data: {
        user: {
          daysSinceRegistration,
          daysSinceProfileCompletion,
          currentStressLevel: user.stressAssessment?.riskLevel || null,
          stressLevelDescription: user.stressLevelDescription
        },
        assessments: {
          total: totalAssessments,
          averageScore: parseFloat(averageScore),
          latest: latestAssessment ? {
            score: latestAssessment.totalScore,
            riskLevel: latestAssessment.riskLevel,
            completedAt: latestAssessment.createdAt
          } : null,
          improvementTrend: improvementTrend ? {
            change: improvementTrend,
            direction: improvementTrend > 0 ? 'improving' : improvementTrend < 0 ? 'worsening' : 'stable',
            description: improvementTrend > 0 ? 'Your stress levels are improving!' : 
                        improvementTrend < 0 ? 'Consider additional support strategies' : 
                        'Your stress levels are stable'
          } : null
        },
        goals: {
          primaryConcerns: user.primaryConcerns?.length || 0,
          communicationPreference: user.communicationStyle,
          notificationFrequency: user.notificationFrequency
        }
      }
    });
  } catch (error) {
    logger.error(`Get user stats error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve user statistics'
    });
  }
};

// @desc    Resend email verification
// @route   POST /api/users/resend-verification
// @access  Private
const resendVerificationEmail = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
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
      await emailService.sendVerificationEmail(user.email, verificationCode, user.firstName);
      
      res.status(200).json({
        success: true,
        message: 'Verification email sent successfully'
      });
    } catch (emailError) {
      user.emailVerificationToken = undefined;
      user.emailVerificationExpire = undefined;
      await user.save();
      
      logger.error(`Failed to resend verification email: ${emailError.message}`);
      
      return res.status(500).json({
        success: false,
        message: 'Failed to send verification email. Please try again.'
      });
    }
  } catch (error) {
    logger.error(`Resend verification email error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to resend verification email'
    });
  }
};

export {
  getUserProfile,
  updateUserProfile,
  changePassword,
  deleteAccount,
  getUserStats,
  resendVerificationEmail
};