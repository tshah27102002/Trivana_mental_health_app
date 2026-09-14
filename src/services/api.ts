import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import config from '../config/environment';

// Create axios instance with dynamic URL detection
const createApiInstance = async () => {
  const baseURL = await config.getSmartAPIUrl();
  return axios.create({
    baseURL,
    timeout: 10000,
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

// Initialize with static URL as fallback
const api = axios.create({
  baseURL: config.API_BASE_URL,
  timeout: 15000, // Increased timeout to 15 seconds
  headers: {
    'Content-Type': 'application/json',
  },
});

// Track if smart URL has been initialized
let smartURLInitialized = false;
let smartURLPromise: Promise<void> | null = null;

// Initialize smart URL once
const initializeSmartURL = async () => {
  if (smartURLInitialized) return;
  if (smartURLPromise) return smartURLPromise;

  smartURLPromise = (async () => {
    try {
      console.log('🚀 Initializing API service...');
      console.log('📍 Initial baseURL:', config.API_BASE_URL);
      const smartURL = await config.getSmartAPIUrl();
      api.defaults.baseURL = smartURL;
      smartURLInitialized = true;
      console.log('✅ API configured with smart URL:', smartURL);
      console.log('🎯 Axios instance ready with baseURL:', api.defaults.baseURL);
    } catch (error: any) {
      console.error('⚠️ Failed to detect smart URL, using fallback:', config.API_BASE_URL);
      console.error('   Error:', error?.message);
      smartURLInitialized = true; // Mark as initialized even if failed
    }
  })();

  return smartURLPromise;
};

// Start initialization immediately
initializeSmartURL();

// Request interceptor to add auth token and ensure smart URL
api.interceptors.request.use(
  async (requestConfig) => {
    console.log('🌐 API Request interceptor triggered');
    console.log('   Method:', requestConfig.method?.toUpperCase());
    console.log('   URL:', requestConfig.url);
    console.log('   BaseURL:', requestConfig.baseURL || api.defaults.baseURL);

    try {
      // CRITICAL: Wait for smart URL initialization before making requests
      await initializeSmartURL();

      // Force requestConfig to use the updated baseURL
      requestConfig.baseURL = api.defaults.baseURL;

      const credentials = await Keychain.getGenericPassword();
      if (credentials && credentials.password) {
        requestConfig.headers.Authorization = `Bearer ${credentials.password}`;
        console.log('🔐 Auth token attached to request');
      } else {
        console.log('📭 No auth token available');
      }
    } catch (error: any) {
      console.warn('❌ Failed in request interceptor:', error?.message);
    }

    console.log('📤 Final request URL:', `${requestConfig.baseURL}${requestConfig.url}`);
    return requestConfig;
  },
  (error) => {
    console.error('❌ Request interceptor error:', error?.message);
    return Promise.reject(error);
  }
);

// Response interceptor to handle auth errors and provide better error messages
api.interceptors.response.use(
  (response) => {
    // Only log in development and for non-routine requests
    if (__DEV__ && !response.config.url?.includes('/auth/me')) {
      console.log('✅ API Response:', response.status, response.config.url);
    }
    return response;
  },
  async (error) => {
    const isNetworkError = error.message === 'Network Error';
    const isAuthCheck = error.config?.url?.includes('/auth/me');

    // Don't log verbose errors for expected failures (network errors during auth check)
    if (isNetworkError && isAuthCheck) {
      // Silently fail - this is expected when backend is offline or user is logged out
    } else {
      // Log actual errors that need attention
      console.warn('❌ API Error:', error.config?.url, '-', error.message);
      if (error.response?.status) {
        console.warn('   Status:', error.response.status, error.response?.data?.message || '');
      }
    }

    if (error.response?.status === 401) {
      // Clear stored credentials on auth error
      console.log('🔐 Clearing auth credentials due to 401');
      await Keychain.resetGenericPassword();
      await AsyncStorage.removeItem('user');
    }

    // Provide better error message
    if (error.response?.data?.message) {
      error.message = error.response.data.message;
    } else if (error.response?.data?.error) {
      error.message = error.response.data.error;
    }

    return Promise.reject(error);
  }
);

// Auth API functions
export const authAPI = {
  // Register new user
  register: async (userData: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }) => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },

  // Login user
  login: async (credentials: { email: string; password: string }) => {
    const response = await api.post('/auth/login', credentials);
    const body = response.data;

    if (!body?.success || !body?.data?.user || !body?.data?.tokens?.accessToken) {
      const msg = body?.message || 'Login failed. Please try again.';
      throw new Error(msg);
    }

    await Keychain.setGenericPassword(credentials.email, body.data.tokens.accessToken);
    await AsyncStorage.setItem('user', JSON.stringify(body.data.user));
    if (body.data.user.onboardingResponses) {
      await AsyncStorage.setItem(
        'user_onboarding_responses',
        JSON.stringify(body.data.user.onboardingResponses),
      );
    }

    return body;
  },

  // Logout
  logout: async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      await Keychain.resetGenericPassword();
      await AsyncStorage.removeItem('user');
    }
  },

  // Get current user
  getCurrentUser: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  // Forgot password
  forgotPassword: async (email: string) => {
    const response = await api.post('/auth/forgot-password', { email });
    return response.data;
  },

  // Reset password
  resetPassword: async (token: string, password: string, confirmPassword: string) => {
    const response = await api.put(`/auth/reset-password/${token}`, {
      password,
      confirmPassword,
    });
    return response.data;
  },

  // Reset password with code (for mobile app)
  resetPasswordWithCode: async (email: string, resetCode: string, password: string) => {
    const response = await api.post('/auth/reset-password-code', {
      email,
      resetCode,
      password,
    });
    return response.data;
  },

  // Verify email with 6-digit code
  verifyEmail: async (email: string, code: string) => {
    const response = await api.post('/auth/verify-email', { email, code });
    return response.data;
  },

  // Resend verification code
  resendVerification: async (email: string) => {
    const response = await api.post('/auth/resend-verification', { email });
    return response.data;
  },

  // Update personal info
  updatePersonalInfo: async (data: {
    birthDate?: string;
    gender?: string;
  }) => {
    const response = await api.put('/auth/personal-info', data);
    return response.data;
  },

  // Update academic info
  updateAcademicInfo: async (data: {
    institutionType: string;
    institutionName: string;
    major: string;
    currentYear: string;
    courseLoad: string;
  }) => {
    const response = await api.put('/auth/academic-info', data);
    return response.data;
  },

  // Update primary concerns
  updatePrimaryConcerns: async (primaryConcerns: string[]) => {
    const response = await api.put('/auth/primary-concerns', { primaryConcerns });
    return response.data;
  },

  // Update address information
  updateAddress: async (data: {
    streetAddress: string;
    apartmentUnit?: string;
    city: string;
    state: string;
    zipCode: string;
    country?: string;
    latitude?: number | null;
    longitude?: number | null;
  }) => {
    const response = await api.put('/auth/address', data);
    return response.data;
  },

  // Submit lifestyle assessment
  submitLifestyleAssessment: async (data: {
    responses: {
      physicalExercise: { answer: string; score: number };
      phoneUsage: { answer: string; score: number };
      aloneTime: { answer: string; score: number };
      socializing: { answer: string; score: number };
      leisureTime: { answer: string; score: number };
      sleepHours: { answer: string; score: number };
    };
    completionTime?: number;
  }) => {
    const response = await api.post('/auth/lifestyle-assessment', data);
    return response.data;
  },

  // Update communication preferences
  updateCommunicationPreferences: async (data: {
    communicationStyle: string;
    notificationFrequency: string;
  }) => {
    const response = await api.put('/auth/communication-preferences', data);
    return response.data;
  },

  // Save onboarding questionnaire responses
  updateOnboardingResponses: async (data: {
    responses: Array<{
      questionId: string;
      question: string;
      answer: string | string[] | Record<string, any>;
      category: string;
    }>;
    nextStep?: string;
  }) => {
    const response = await api.put('/auth/onboarding-responses', data);

    // Cache onboarding responses locally for RAG context
    try {
      const existingStr = await AsyncStorage.getItem('user_onboarding_responses');
      const existing = existingStr ? JSON.parse(existingStr) : [];
      // Upsert: update existing by questionId or add new
      const updated = [...existing];
      for (const newResp of data.responses) {
        const idx = updated.findIndex((r: any) => r.questionId === newResp.questionId);
        if (idx >= 0) {
          updated[idx] = newResp;
        } else {
          updated.push(newResp);
        }
      }
      await AsyncStorage.setItem('user_onboarding_responses', JSON.stringify(updated));
    } catch (cacheError) {
      console.warn('Failed to cache onboarding responses:', cacheError);
    }

    return response.data;
  },

  // Update user profile
  updateProfile: async (data: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phoneNumber?: string;
    dateOfBirth?: string;
    gender?: string;
    institution?: string;
    major?: string;
    yearOfStudy?: string;
    studentId?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelation?: string;
    communicationStyle?: string;
    notificationFrequency?: string;
    shareDataForResearch?: boolean;
    receiveReminders?: boolean;
  }) => {
    const response = await api.put('/users/profile', data);
    return response.data;
  },
};

// User API functions
export const userAPI = {
  // Get user profile
  getProfile: async () => {
    const response = await api.get('/users/profile');
    return response.data;
  },

  // Update user profile
  updateProfile: async (data: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phoneNumber?: string;
    dateOfBirth?: string;
    gender?: string;
    institution?: string;
    major?: string;
    yearOfStudy?: string;
    studentId?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelation?: string;
    communicationStyle?: string;
    notificationFrequency?: string;
    shareDataForResearch?: boolean;
    receiveReminders?: boolean;
  }) => {
    const response = await api.put('/users/profile', data);
    return response.data;
  },

  // Change password
  changePassword: async (data: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    const response = await api.put('/users/change-password', data);
    return response.data;
  },

  // Get user stats
  getStats: async () => {
    const response = await api.get('/users/stats');
    return response.data;
  },
};

// Assessment API functions
export const assessmentAPI = {
  // Get assessments
  getAssessments: async (page = 1, limit = 10) => {
    const response = await api.get(`/assessments?page=${page}&limit=${limit}`);
    return response.data;
  },

  // Get assessment by ID
  getAssessmentById: async (id: string) => {
    const response = await api.get(`/assessments/${id}`);
    return response.data;
  },

  // Retake lifestyle assessment
  retakeLifestyleAssessment: async (data: {
    responses: {
      physicalExercise: { answer: string; score: number };
      phoneUsage: { answer: string; score: number };
      aloneTime: { answer: string; score: number };
      socializing: { answer: string; score: number };
      leisureTime: { answer: string; score: number };
      sleepHours: { answer: string; score: number };
    };
    completionTime?: number;
  }) => {
    const response = await api.post('/assessments/lifestyle/retake', data);
    return response.data;
  },

  // Get lifestyle assessment stats
  getLifestyleStats: async (range = '30') => {
    const response = await api.get(`/assessments/lifestyle/stats/overview?range=${range}`);
    return response.data;
  },

  // Get lifestyle recommendations
  getLifestyleRecommendations: async () => {
    const response = await api.get('/assessments/lifestyle/recommendations');
    return response.data;
  },
};

// Activity API functions
export const activityAPI = {
  // Get daily activities
  getDailyActivities: async (date?: string) => {
    const params = date ? { date } : {};
    const response = await api.get('/activities/daily', { params });
    return response.data;
  },

  // Complete activity
  completeActivity: async (activityId: string, data?: {
    actualDuration?: number;
    data?: any;
    engagement?: {
      timeToComplete?: number;
      interruptions?: number;
      completionQuality?: number;
    };
  }) => {
    const response = await api.put(`/activities/${activityId}/complete`, data || {});
    return response.data;
  },

  // Record mood
  recordMood: async (moodData: {
    mood: number;
    notes?: string;
    timestamp?: string;
  }) => {
    const response = await api.post('/activities/mood', moodData);
    return response.data;
  },

  // Get achievements
  getAchievements: async (options?: {
    category?: string;
    unlocked?: boolean;
  }) => {
    const response = await api.get('/activities/achievements', { params: options });
    return response.data;
  },

  // Mark achievement as viewed
  markAchievementViewed: async (achievementId: string) => {
    const response = await api.put(`/activities/achievements/${achievementId}/view`);
    return response.data;
  },

  // Create custom activity
  createCustomActivity: async (activityData: {
    type: string;
    title: string;
    description?: string;
    estimatedDuration?: number;
    points?: number;
    scheduledFor?: string;
    data?: any;
  }) => {
    const response = await api.post('/activities/custom', activityData);
    return response.data;
  },

  // Get activity statistics
  getActivityStats: async (period?: 'week' | 'month' | 'all') => {
    const params = period ? { period } : {};
    const response = await api.get('/activities/stats', { params });
    return response.data;
  },

  // Get weekly breakdown
  getWeeklyBreakdown: async (startDate?: string) => {
    const params = startDate ? { startDate } : {};
    const response = await api.get('/activities/weekly', { params });
    return response.data;
  },

  // Get activity recommendations
  getActivityRecommendations: async () => {
    const response = await api.get('/activities/recommendations');
    return response.data;
  },
};

// Dashboard API functions
export const dashboardAPI = {
  // Get dashboard overview
  getOverview: async () => {
    const response = await api.get('/dashboard/overview');
    return response.data;
  },

  // Get wellness metrics
  getWellnessMetrics: async (period?: 'week' | 'month') => {
    const params = period ? { period } : {};
    const response = await api.get('/dashboard/wellness-metrics', { params });
    return response.data;
  },

  // Get current streak
  getCurrentStreak: async () => {
    const response = await api.get('/dashboard/streak');
    return response.data;
  },

  // Get real-time updates
  getRealTimeUpdates: async (lastUpdate?: string) => {
    const params = lastUpdate ? { lastUpdate } : {};
    const response = await api.get('/dashboard/updates', { params });
    return response.data;
  },

  // Get activity heatmap
  getActivityHeatmap: async (year?: number) => {
    const params = year ? { year } : {};
    const response = await api.get('/dashboard/heatmap', { params });
    return response.data;
  },

  // Get motivational insights
  getMotivationalInsights: async () => {
    const response = await api.get('/dashboard/insights');
    return response.data;
  },
};

// Therapeutic Journal API functions
export const therapeuticJournalAPI = {
  // Create therapeutic journal entry
  createEntry: async (data: {
    promptId: string;
    promptTitle: string;
    category: string;
    responses: { [questionIndex: number]: string };
    questions: { [questionIndex: number]: string };
    timeSpent: number;
    moodBefore?: number;
    moodAfter?: number;
    insights?: string;
    nextSteps?: string;
  }) => {
    const response = await api.post('/therapeutic-journal/entries', data);
    return response.data;
  },

  // Get therapeutic journal entries
  getEntries: async (params?: {
    page?: number;
    limit?: number;
    category?: string;
    dateFrom?: string;
    dateTo?: string;
    sortBy?: 'createdAt' | 'timeSpent' | 'category';
    sortOrder?: 'asc' | 'desc';
  }) => {
    const response = await api.get('/therapeutic-journal/entries', { params });
    return response.data;
  },

  // Get entry by ID
  getEntryById: async (id: string) => {
    const response = await api.get(`/therapeutic-journal/entries/${id}`);
    return response.data;
  },

  // Update entry (add post-session insights)
  updateEntry: async (id: string, data: {
    moodAfter?: number;
    insights?: string;
    nextSteps?: string;
  }) => {
    const response = await api.put(`/therapeutic-journal/entries/${id}`, data);
    return response.data;
  },

  // Delete entry
  deleteEntry: async (id: string) => {
    const response = await api.delete(`/therapeutic-journal/entries/${id}`);
    return response.data;
  },

  // Get analytics
  getAnalytics: async (params?: {
    timeframe?: 'week' | 'month' | 'all';
    category?: string;
  }) => {
    const response = await api.get('/therapeutic-journal/analytics', { params });
    return response.data;
  },

  // Get insights
  getInsights: async (timeframe?: 'week' | 'month' | 'all') => {
    const params = timeframe ? { timeframe } : {};
    const response = await api.get('/therapeutic-journal/insights', { params });
    return response.data;
  },

  // Get progress tracking
  getProgress: async (category?: string) => {
    const params = category ? { category } : {};
    const response = await api.get('/therapeutic-journal/progress', { params });
    return response.data;
  },

  // Export data
  exportData: async (params?: {
    format?: 'json' | 'csv' | 'pdf';
    timeframe?: 'week' | 'month' | 'all';
    includeResponses?: boolean;
  }) => {
    const response = await api.get('/therapeutic-journal/export', { params });
    return response.data;
  },

  // Get daily completion status
  getDailyCompletions: async (date?: string) => {
    const params = date ? { date } : {};
    const response = await api.get('/therapeutic-journal/daily-completions', { params });
    return response.data;
  },

  // Mark prompt as completed for the day
  markPromptCompleted: async (promptId: string, date?: string) => {
    const response = await api.post('/therapeutic-journal/mark-completed', {
      promptId,
      date: date || new Date().toISOString().split('T')[0]
    });
    return response.data;
  },

  // Get therapy history with advanced filtering
  getHistory: async (params?: {
    page?: number;
    limit?: number;
    dateFrom?: string;
    dateTo?: string;
    category?: string;
    promptId?: string;
    sortBy?: 'createdAt' | 'timeSpent' | 'category';
    sortOrder?: 'asc' | 'desc';
    includeResponses?: string;
    searchTerm?: string;
    moodRange?: string;
    progressRange?: string;
    emotionalTags?: string;
    therapyGoals?: string;
  }) => {
    const response = await api.get('/therapeutic-journal/history', { params });
    return response.data;
  }
};

// ML Data API functions
export { mlDataAPI } from './mlDataAPI';

export default api;