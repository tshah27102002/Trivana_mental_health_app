export type RootStackParamList = {
  Splash: undefined;
  Auth: undefined;
  PermissionSetup: {
    onDismiss?: () => void;
    onComplete?: () => void;
  };
  Main: undefined;
  BreathingExercise: { autoStart?: boolean } | undefined;
};

export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Signup: undefined;
  EmailVerification: { email: string; fromSignup?: boolean };
  Birthdate: undefined;
  Gender: { birthDate: string };
  SignupStep1: { birthDate?: string; gender?: string };
  PhoneNumber: {
    birthDate?: string;
    gender?: string;
    institution?: string;
    institutionType?: string;
    year?: string;
    major?: string;
  };
  SignupStep2: {
    birthDate?: string;
    gender?: string;
    institution?: string;
    institutionType?: string;
    courseLoad?: string;
    year?: string;
    major?: string;
    phoneNumber?: string;
  };
  AddressScreen: {
    birthDate?: string;
    gender?: string;
    institution?: string;
    institutionType?: string;
    courseLoad?: string;
    year?: string;
    major?: string;
    phoneNumber?: string;
    primaryConcerns?: string[];
  };
  SignupStep3: undefined;
  SignupStep4: undefined;
  SignupStep5: undefined;
  LifestyleQuestion1: undefined;
  LifestyleQuestion2: undefined;
  LifestyleQuestion3: undefined;
  LifestyleQuestion4: undefined;
  LifestyleQuestion5: undefined;
  LifestyleQuestion6: undefined;
  DailyRoutine: undefined;
  EatingHabits: undefined;
  HappinessPocket: undefined;
  PersonalJoy: undefined;
  RelationshipSupport: undefined;
  GoalsMotivation: undefined;
  ForgotPassword: undefined;
  ResetPassword: { token: string };
  ResetPasswordCode: { email: string };
  NewPassword: { email: string; resetCode: string };
};

export type MainTabParamList = {
  Dashboard: undefined;
  RAGChat: undefined;
  Journal: undefined;
  Mindfulness: undefined;
  Profile: undefined;
  ActivityTracking: undefined;
  Rewards: undefined;
  Goals: undefined;
};

export type RewardsStackParamList = {
  RewardsHome: undefined;
  Leaderboard: undefined;
  Achievements: undefined;
  Quests: undefined;
  Friends: undefined;
};

export type GoalsStackParamList = {
  GoalsHome: undefined;
  GoalSetup: { templateId?: string };
  GoalDetail: { goalId: string };
  GoalAnalytics: undefined;
};

// ChatStackParamList removed - using RAGChat directly in main tabs

export type JournalStackParamList = {
  JournalMain: undefined;
  JournalList: undefined;
  JournalSwipe: undefined;
  NewEntryJournal: {
    entry?: any;
    isEditing?: boolean;
    draftId?: string;
  };
  GratitudeJournal: {
    entry?: any;
    isEditing?: boolean;
    draftId?: string;
  };
  AdvancedJournal: {
    entry?: any;
    isEditing?: boolean;
    draftId?: string;
  };
  JournalRead: {
    entryId: string;
  };
  FavoritesJournal: undefined;
  JournalAnalytics: undefined;
  JournalStats: undefined;
  TestJournal: undefined;
  TherapeuticJournal: undefined;
  TherapeuticJournalAnalytics: undefined;
  TherapyHistory: undefined;
};

export type DemoJournalStackParamList = {
  DemoJournalMain: undefined;
  DemoJournalList: undefined;
  DemoJournalSwipe: undefined;
  DemoNewEntryJournal: {
    entry?: any;
    isEditing?: boolean;
  };
  DemoGratitudeJournal: {
    entry?: any;
    isEditing?: boolean;
  };
  DemoAdvancedJournal: {
    entry?: any;
    isEditing?: boolean;
  };
  DemoJournalRead: {
    entryId: string;
  };
  DemoFavoritesJournal: undefined;
  DemoJournalAnalytics: undefined;
};

export type SignupData = {
  // Step 1: Basic Information
  fullName: string;
  email: string;
  phoneNumber: string;
  age?: number;
  gender?: string;

  // Step 2: Educational Information
  collegeName: string;
  yearOfStudy: string;
  major: string;
  studentId?: string;
  campusLocation: string;

  // Step 3: Personal Wellness Profile
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
  previousMentalHealthExperience?: string;
  preferredCommunicationMethods: string[];
  privacyPreferences: {
    shareDataForResearch: boolean;
    receiveReminders: boolean;
    shareProgressWithEmergencyContact: boolean;
  };

  // Step 4: Daily Activity Assessment
  averageScreenTime: string;
  sleepSchedule: {
    bedtime: string;
    wakeTime: string;
  };
  socialActivityLevel: string;
  studyHabits: string[];
  stressTriggers: string[];
  physicalActivityFrequency: string;
  socialMediaUsage: string;

  // Step 5: Initial Stress Level Assessment
  currentStressLevel: number;
  dailyRoutinePatterns: string[];
  currentCopingMechanisms: string[];
  supportSystemAvailability: string;
  sleepQuality: string;
  appetiteChanges: string;
  concentrationLevel: string;
  moodPatterns: string[];
};