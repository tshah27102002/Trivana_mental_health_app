import { body, validationResult } from 'express-validator';

// Handle validation errors
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => ({
      field: error.path || error.param,
      message: error.msg
    }));
    
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errorMessages
    });
  }
  
  next();
};

// User registration validation
const validateRegister = [
  body('firstName')
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('First name can only contain letters and spaces'),
    
  body('lastName')
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage('Last name can only contain letters and spaces'),
    
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail()
    .toLowerCase(),
    
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    
  handleValidation
];

// User login validation
const validateLogin = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail()
    .toLowerCase(),
    
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
    
  handleValidation
];

// Academic information validation
const validateAcademicInfo = [
  body('institutionType')
    .isIn(['university', 'college', 'community-college', 'trade-school', 'high-school', 'other'])
    .withMessage('Please select a valid institution type'),
    
  body('institutionName')
    .notEmpty()
    .withMessage('Institution name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Institution name must be between 2 and 100 characters'),
    
  body('major')
    .optional()
    .custom((value, { req }) => {
      const institutionType = req.body.institutionType;
      // Major is required only for university and college students
      if ((institutionType === 'university' || institutionType === 'college') && !value) {
        throw new Error('Field of study/major is required for university and college students');
      }
      // If major is provided, validate its length
      if (value && (value.length < 2 || value.length > 100)) {
        throw new Error('Major must be between 2 and 100 characters');
      }
      return true;
    }),
    
  body('currentYear')
    .isIn(['9th-grade', '10th-grade', '11th-grade', '12th-grade', 'freshman', 'sophomore', 'junior', 'senior', '5th-year', 'graduate', 'other'])
    .withMessage('Please select a valid current year'),
    
  handleValidation
];

// Primary concerns validation
const validatePrimaryConcerns = [
  body('primaryConcerns')
    .isArray({ min: 1 })
    .withMessage('Please select at least one primary concern')
    .custom((concerns) => {
      const validConcerns = ['stress', 'anxiety', 'depression', 'sleep', 'focus', 'relationships', 'academic', 'selfesteem'];
      const invalidConcerns = concerns.filter(concern => !validConcerns.includes(concern));
      
      if (invalidConcerns.length > 0) {
        throw new Error(`Invalid concerns: ${invalidConcerns.join(', ')}`);
      }
      
      return true;
    }),
    
  handleValidation
];

// Lifestyle assessment validation
const validateLifestyleAssessment = [
  body('responses.physicalExercise.answer')
    .isIn(['none', '1-2-times', '3-4-times', '5-6-times', 'daily'])
    .withMessage('Invalid physical exercise frequency answer'),
    
  body('responses.physicalExercise.score')
    .isInt({ min: 1, max: 9 })
    .withMessage('Physical exercise score must be between 1 and 9'),
    
  body('responses.phoneUsage.answer')
    .isIn(['less-than-1-hour', '1-3-hours', '3-5-hours', '5-8-hours', 'more-than-8-hours'])
    .withMessage('Invalid phone usage answer'),
    
  body('responses.phoneUsage.score')
    .isInt({ min: 1, max: 9 })
    .withMessage('Phone usage score must be between 1 and 9'),
    
  body('responses.aloneTime.answer')
    .isIn(['less-than-1-hour', '1-3-hours', '3-6-hours', '6-10-hours', 'more-than-10-hours'])
    .withMessage('Invalid alone time answer'),
    
  body('responses.aloneTime.score')
    .isInt({ min: 1, max: 9 })
    .withMessage('Alone time score must be between 1 and 9'),
    
  body('responses.socializing.answer')
    .isIn(['none', '1-3-hours', '3-6-hours', '6-10-hours', 'more-than-10-hours'])
    .withMessage('Invalid socializing time answer'),
    
  body('responses.socializing.score')
    .isInt({ min: 1, max: 9 })
    .withMessage('Socializing score must be between 1 and 9'),
    
  body('responses.leisureTime.answer')
    .isIn(['none', '1-3-hours', '3-6-hours', '6-10-hours', 'more-than-10-hours'])
    .withMessage('Invalid leisure time answer'),
    
  body('responses.leisureTime.score')
    .isInt({ min: 1, max: 9 })
    .withMessage('Leisure time score must be between 1 and 9'),
    
  body('responses.sleepHours.answer')
    .isIn(['less-than-4', '4-5-hours', '6-7-hours', '8-9-hours', 'more-than-9'])
    .withMessage('Invalid sleep hours answer'),
    
  body('responses.sleepHours.score')
    .isInt({ min: 1, max: 9 })
    .withMessage('Sleep hours score must be between 1 and 9'),
    
  body('completionTime')
    .optional()
    .isInt({ min: 0, max: 1800 })
    .withMessage('Completion time must be between 0 seconds and 30 minutes'),
    
  handleValidation
];

// Communication preferences validation
const validateCommunicationPrefs = [
  body('communicationStyle')
    .isIn(['friendly', 'professional', 'gentle', 'motivational'])
    .withMessage('Please select a valid communication style'),
    
  body('notificationFrequency')
    .isIn(['daily', 'few-times-week', 'weekly', 'on-demand', 'emergency-only'])
    .withMessage('Please select a valid notification frequency'),
    
  handleValidation
];

// Forgot password validation
const validateForgotPassword = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail()
    .toLowerCase(),
    
  handleValidation
];

// Reset password validation
const validateResetPassword = [
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    }),
    
  handleValidation
];

export {
  validateRegister,
  validateLogin,
  validateAcademicInfo,
  validatePrimaryConcerns,
  validateLifestyleAssessment,
  validateCommunicationPrefs,
  validateForgotPassword,
  validateResetPassword,
  handleValidation
};