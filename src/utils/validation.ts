// Email validation
export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Password strength validation
export interface PasswordStrength {
  score: number; // 0-4 (very weak to very strong)
  label: string;
  color: string;
  feedback: string[];
}

export const checkPasswordStrength = (password: string): PasswordStrength => {
  const feedback: string[] = [];
  let score = 0;

  // Length check
  if (password.length >= 8) {
    score += 1;
  } else {
    feedback.push('Use at least 8 characters');
  }

  // Uppercase check
  if (/[A-Z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Add uppercase letters');
  }

  // Lowercase check
  if (/[a-z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Add lowercase letters');
  }

  // Number check
  if (/\d/.test(password)) {
    score += 1;
  } else {
    feedback.push('Add numbers');
  }

  // Special character check
  if (/[@$!%*?&]/.test(password)) {
    score += 1;
  } else {
    feedback.push('Add special characters (@$!%*?&)');
  }

  // Additional length bonus
  if (password.length >= 12) {
    score += 1;
  }

  // Cap at 4
  score = Math.min(score, 4);

  let label: string;
  let color: string;

  switch (score) {
    case 0:
    case 1:
      label = 'Very Weak';
      color = '#ef4444';
      break;
    case 2:
      label = 'Weak';
      color = '#f97316';
      break;
    case 3:
      label = 'Good';
      color = '#eab308';
      break;
    case 4:
      label = 'Strong';
      color = '#22c55e';
      break;
    default:
      label = 'Very Weak';
      color = '#ef4444';
  }

  return {
    score,
    label,
    color,
    feedback: feedback.slice(0, 2), // Show max 2 feedback items
  };
};

// Password confirmation validation
export const validatePasswordConfirmation = (
  password: string,
  confirmPassword: string
): boolean => {
  return password === confirmPassword;
};

// Name validation
export const validateName = (name: string): boolean => {
  return name.trim().length >= 2 && /^[a-zA-Z\s]+$/.test(name.trim());
};

// Phone validation (optional)
export const validatePhone = (phone: string): boolean => {
  const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/;
  return phoneRegex.test(phone);
};

// Generic required field validation
export const validateRequired = (value: string): boolean => {
  return value.trim().length > 0;
};

// Institution name validation
export const validateInstitutionName = (name: string): boolean => {
  return name.trim().length >= 2 && name.trim().length <= 100;
};

// Major validation
export const validateMajor = (major: string): boolean => {
  return major.trim().length >= 2 && major.trim().length <= 100;
};

// Verification code validation (6 digits)
export const validateVerificationCode = (code: string): boolean => {
  return /^\d{6}$/.test(code);
};

// Form validation helper
export const getErrorMessage = (field: string, value: string, confirmValue?: string, institutionType?: string): string => {
  switch (field) {
    case 'firstName':
    case 'lastName':
      if (!validateRequired(value)) return `${field === 'firstName' ? 'First' : 'Last'} name is required`;
      if (!validateName(value)) return `${field === 'firstName' ? 'First' : 'Last'} name must contain only letters and spaces`;
      return '';
    
    case 'email':
      if (!validateRequired(value)) return 'Email is required';
      if (!validateEmail(value)) return 'Please enter a valid email address';
      return '';
    
    case 'password':
      if (!validateRequired(value)) return 'Password is required';
      const strength = checkPasswordStrength(value);
      if (strength.score < 2) return 'Password is too weak';
      return '';
    
    case 'confirmPassword':
      if (!validateRequired(value)) return 'Please confirm your password';
      if (confirmValue && !validatePasswordConfirmation(confirmValue, value)) {
        return 'Passwords do not match';
      }
      return '';
    
    case 'institutionName':
      if (!validateRequired(value)) return 'Institution name is required';
      if (!validateInstitutionName(value)) return 'Institution name must be 2-100 characters';
      return '';
    
    case 'major':
      // Major is only required for university and college students
      const isMajorRequired = institutionType === 'university' || institutionType === 'college';
      if (isMajorRequired && !validateRequired(value)) return 'Field of study is required for university and college students';
      if (value && !validateMajor(value)) return 'Field of study must be 2-100 characters';
      return '';
    
    case 'verificationCode':
      if (!validateRequired(value)) return 'Verification code is required';
      if (!validateVerificationCode(value)) return 'Please enter a valid 6-digit code';
      return '';
    
    default:
      return '';
  }
};