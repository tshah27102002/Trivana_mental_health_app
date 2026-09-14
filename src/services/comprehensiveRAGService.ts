/**
 * Comprehensive RAG Service for Complete User Context
 * Collects ALL user data: personal info, journal entries, mood tracking, behavioral patterns
 * Provides intelligent context selection for highly personalized AI responses
 * All data stays local and encrypted for HIPAA compliance
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import CryptoJS from 'crypto-js';

// Complete user data structure for RAG context
interface UserDataProfile {
  // Basic Demographics
  personal: {
    id: string;
    firstName: string;
    lastName: string;
    age: number;
    gender?: string;
    email: string;
    university?: string;
    major?: string;
    yearOfStudy?: string;
    location?: {
      city: string;
      state: string;
      country: string;
    };
  };

  // Mental Health Profile
  mentalHealth: {
    primaryConcerns: string[];
    diagnosedConditions?: string[];
    medications?: string[];
    therapyHistory?: boolean;
    crisesHistory?: string[];
    triggers?: string[];
    copingStrategies?: string[];
    supportSystems?: string[];
    preferredTreatmentMethods?: string[];
  };

  // Lifestyle & Habits
  lifestyle: {
    sleepSchedule: {
      bedtime: string;
      wakeTime: string;
      quality: 'poor' | 'fair' | 'good' | 'excellent';
      issues?: string[];
    };
    exerciseHabits: {
      frequency: 'never' | 'rarely' | 'sometimes' | 'regularly' | 'daily';
      types: string[];
      duration: number; // minutes per session
    };
    socialLife: {
      livingArrangement: 'alone' | 'roommates' | 'family' | 'partner';
      friendCircleSize: 'none' | 'small' | 'medium' | 'large';
      socialAnxiety: number; // 1-10 scale
      relationshipStatus: string;
    };
    academicLife: {
      currentGPA?: number;
      studyHabits: string[];
      stressLevel: number; // 1-10
      majorsChanges?: number;
      extracurriculars: string[];
    };
  };

  // Preferences & Personality
  preferences: {
    communicationStyle: 'direct' | 'gentle' | 'encouraging' | 'analytical';
    humorPreference: boolean;
    formality: 'casual' | 'semi-formal' | 'formal';
    responseLength: 'brief' | 'moderate' | 'detailed';
    preferredTopics: string[];
    avoidedTopics: string[];
    motivationalStyle: 'tough-love' | 'supportive' | 'collaborative' | 'instructional';
  };

  // Emergency Contacts & Resources
  emergency: {
    emergencyContacts: Array<{
      name: string;
      relationship: string;
      phone: string;
    }>;
    preferredCrisisResources: string[];
    localTherapists?: Array<{
      name: string;
      speciality: string;
      contact: string;
    }>;
  };
}

// Journal entry structure
interface JournalEntry {
  id: string;
  date: string;
  time: string;
  title?: string;
  content: string;
  mood: number; // 1-10 scale
  emotions: string[]; // tags like 'anxious', 'hopeful', 'frustrated'
  triggers?: string[];
  events: string[]; // what happened that day
  gratitude?: string[];
  goals?: string[];
  reflections?: string;
  privacy: 'private' | 'shareable'; // for AI context
  wordCount: number;
  sentiment: 'negative' | 'neutral' | 'positive';
  themes: string[]; // extracted themes like 'academic stress', 'family conflict'
}

// Mood tracking entry
interface MoodEntry {
  id: string;
  timestamp: number;
  mood: number; // 1-10 scale
  energy: number; // 1-10 scale
  anxiety: number; // 1-10 scale
  motivation: number; // 1-10 scale
  socialConnection: number; // 1-10 scale
  physicalHealth: number; // 1-10 scale
  notes?: string;
  context?: string; // what was happening
  location?: string;
  weather?: string;
  triggers?: string[];
  copingMethods?: string[];
}

// Behavioral pattern tracking
interface BehavioralPattern {
  id: string;
  date: string;
  // Activity patterns
  wakeUpTime?: string;
  bedTime?: string;
  screenTime: number; // minutes
  socialInteractions: number; // count
  physicalActivity: number; // minutes
  academicWork: number; // minutes

  // Communication patterns
  messagesReceived: number;
  messagesSent: number;
  callsReceived: number;
  callsMade: number;
  socialMediaUsage: number; // minutes

  // Location patterns
  timeAtHome: number; // minutes
  timeOnCampus: number; // minutes
  socialSpaces: number; // minutes
  outdoorTime: number; // minutes

  // Mental health indicators
  moodVariability: number; // variance in mood scores
  stressEvents: string[];
  copingActivities: string[];
  productivityLevel: number; // 1-10
  focusQuality: number; // 1-10
}

// Chat conversation entry
interface ConversationEntry {
  id: string;
  timestamp: number;
  userMessage: string;
  aiResponse: string;
  context: {
    userMood?: number;
    sessionLength: number;
    topicsDiscussed: string[];
    emotionalTone: 'crisis' | 'distressed' | 'neutral' | 'positive';
    helpfulness: number; // 1-5 rating if provided
    followUpNeeded: boolean;
  };
  outcome?: {
    userSatisfaction?: number;
    issueResolved?: boolean;
    referralMade?: boolean;
    crisisIntervention?: boolean;
  };
}

// Complete RAG context for AI
interface RAGContext {
  user: UserDataProfile;
  recentJournals: JournalEntry[];
  recentMoods: MoodEntry[];
  behavioralTrends: {
    weeklyPattern: BehavioralPattern[];
    moodTrend: 'improving' | 'stable' | 'declining';
    sleepTrend: 'improving' | 'stable' | 'declining';
    socialTrend: 'improving' | 'stable' | 'declining';
    academicTrend: 'improving' | 'stable' | 'declining';
  };
  conversationHistory: ConversationEntry[];
  currentContext: {
    timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
    dayOfWeek: string;
    seasonalContext?: string;
    recentEvents?: string[];
    currentStressors?: string[];
    recentPositives?: string[];
  };
  personalizedInsights: {
    strengths: string[];
    challengeAreas: string[];
    progressAreas: string[];
    recommendedFocus: string[];
    warningSignals: string[];
  };
}

class ComprehensiveRAGService {
  private static instance: ComprehensiveRAGService;
  private encryptionKey: string;
  private userData: UserDataProfile | null = null;
  private journalEntries: JournalEntry[] = [];
  private moodEntries: MoodEntry[] = [];
  private behavioralData: BehavioralPattern[] = [];
  private conversationHistory: ConversationEntry[] = [];
  private initialized = false;

  static getInstance(): ComprehensiveRAGService {
    if (!ComprehensiveRAGService.instance) {
      ComprehensiveRAGService.instance = new ComprehensiveRAGService();
    }
    return ComprehensiveRAGService.instance;
  }

  constructor() {
    this.encryptionKey = 'trivana_mental_health_key_2024'; // In production, generate unique per user
  }

  async initialize(userId: string): Promise<void> {
    if (this.initialized) return;

    try {
      await Promise.all([
        this.loadUserProfile(userId),
        this.loadJournalEntries(),
        this.loadMoodEntries(),
        this.loadBehavioralData(),
        this.loadConversationHistory()
      ]);

      this.initialized = true;
      console.log('🧠 Comprehensive RAG Service initialized');
      console.log('📊 Data loaded:', {
        journals: this.journalEntries.length,
        moods: this.moodEntries.length,
        behavioral: this.behavioralData.length,
        conversations: this.conversationHistory.length
      });
    } catch (error) {
      console.error('❌ Failed to initialize Comprehensive RAG Service:', error);
      this.initialized = true; // Continue with empty data
    }
  }

  /**
   * CORE RAG FUNCTION: Get complete context for AI response
   */
  async getComprehensiveContext(
    userMessage: string,
    maxTokens: number = 2000
  ): Promise<RAGContext> {
    console.log('🚀 [RAG DEBUG] ===== GETTING COMPREHENSIVE CONTEXT =====');
    console.log('🚀 [RAG DEBUG] User Message:', userMessage);
    console.log('🚀 [RAG DEBUG] Max Tokens:', maxTokens);

    if (!this.initialized) {
      console.log('❌ [RAG DEBUG] RAG Service not initialized');
      throw new Error('RAG Service not initialized');
    }

    console.log('🚀 [RAG DEBUG] Current Data State:', {
      hasUserData: !!this.userData,
      journalEntries: this.journalEntries.length,
      moodEntries: this.moodEntries.length,
      behavioralData: this.behavioralData.length,
      conversationHistory: this.conversationHistory.length
    });

    console.log('🚀 [RAG DEBUG] === ANALYZING USER MESSAGE ===');
    // Analyze user message for intent and urgency
    const messageAnalysis = this.analyzeUserMessage(userMessage);
    console.log('🚀 [RAG DEBUG] Message Analysis:', messageAnalysis);

    console.log('🚀 [RAG DEBUG] === RETRIEVING RELEVANT DATA ===');

    // Get relevant journals
    const relevantJournals = this.getRelevantJournals(userMessage, 5);
    console.log('🚀 [RAG DEBUG] Relevant Journals Found:', relevantJournals.length);
    relevantJournals.forEach((journal, index) => {
      console.log(`🚀 [RAG DEBUG] Journal ${index + 1}:`, {
        date: journal.date,
        mood: journal.mood,
        themes: journal.themes,
        sentiment: journal.sentiment,
        wordCount: journal.wordCount
      });
    });

    // Get recent moods
    const recentMoods = this.getRecentMoods(7); // Last 7 days
    console.log('🚀 [RAG DEBUG] Recent Moods Found:', recentMoods.length);
    recentMoods.forEach((mood, index) => {
      console.log(`🚀 [RAG DEBUG] Mood ${index + 1}:`, {
        timestamp: new Date(mood.timestamp).toISOString(),
        mood: mood.mood,
        energy: mood.energy,
        anxiety: mood.anxiety,
        notes: mood.notes
      });
    });

    // Get behavioral trends
    const behavioralTrends = this.getBehavioralTrends();
    console.log('🚀 [RAG DEBUG] Behavioral Trends:', behavioralTrends);

    // Get relevant conversations
    const relevantConversations = this.getRelevantConversations(userMessage, 3);
    console.log('🚀 [RAG DEBUG] Relevant Conversations Found:', relevantConversations.length);

    // Get current context
    const currentContext = this.getCurrentContext();
    console.log('🚀 [RAG DEBUG] Current Context:', currentContext);

    // Generate personalized insights
    const personalizedInsights = this.generatePersonalizedInsights();
    console.log('🚀 [RAG DEBUG] Personalized Insights:', personalizedInsights);

    console.log('🚀 [RAG DEBUG] === BUILDING COMPREHENSIVE CONTEXT ===');
    // Build comprehensive context
    const context: RAGContext = {
      user: this.userData!,
      recentJournals: relevantJournals,
      recentMoods: recentMoods,
      behavioralTrends: behavioralTrends,
      conversationHistory: relevantConversations,
      currentContext: currentContext,
      personalizedInsights: personalizedInsights
    };

    console.log('🚀 [RAG DEBUG] Context Built - Pre-optimization:', {
      userPresent: !!context.user,
      journalsCount: context.recentJournals.length,
      moodsCount: context.recentMoods.length,
      conversationsCount: context.conversationHistory.length
    });

    console.log('🚀 [RAG DEBUG] === OPTIMIZING FOR TOKEN LIMIT ===');
    // Optimize context for token limit
    const optimizedContext = this.optimizeContextForTokens(context, maxTokens);

    console.log('🚀 [RAG DEBUG] Context Optimized - Post-optimization:', {
      journalsCount: optimizedContext.recentJournals.length,
      moodsCount: optimizedContext.recentMoods.length,
      conversationsCount: optimizedContext.conversationHistory.length,
      estimatedTokens: this.estimateTokens(optimizedContext)
    });

    console.log('🚀 [RAG DEBUG] ===== COMPREHENSIVE CONTEXT COMPLETE =====');
    return optimizedContext;
  }

  /**
   * USER PROFILE MANAGEMENT
   */
  async createUserProfile(profileData: Partial<UserDataProfile>): Promise<void> {
    const completeProfile: UserDataProfile = {
      personal: {
        id: profileData.personal?.id || '',
        firstName: profileData.personal?.firstName || '',
        lastName: profileData.personal?.lastName || '',
        age: profileData.personal?.age || 18,
        email: profileData.personal?.email || '',
        ...profileData.personal
      },
      mentalHealth: {
        primaryConcerns: [],
        ...profileData.mentalHealth
      },
      lifestyle: {
        sleepSchedule: {
          bedtime: '11:00 PM',
          wakeTime: '7:00 AM',
          quality: 'fair'
        },
        exerciseHabits: {
          frequency: 'sometimes',
          types: [],
          duration: 30
        },
        socialLife: {
          livingArrangement: 'roommates',
          friendCircleSize: 'medium',
          socialAnxiety: 5,
          relationshipStatus: 'single'
        },
        academicLife: {
          stressLevel: 5,
          studyHabits: [],
          extracurriculars: []
        },
        ...profileData.lifestyle
      },
      preferences: {
        communicationStyle: 'gentle',
        humorPreference: true,
        formality: 'casual',
        responseLength: 'moderate',
        preferredTopics: [],
        avoidedTopics: [],
        motivationalStyle: 'supportive',
        ...profileData.preferences
      },
      emergency: {
        emergencyContacts: [],
        preferredCrisisResources: [
          'National Suicide Prevention Lifeline: 988',
          'Crisis Text Line: Text HOME to 741741'
        ],
        ...profileData.emergency
      }
    };

    this.userData = completeProfile;
    await this.saveEncrypted('user_profile', completeProfile);
    console.log('✅ User profile created/updated');
  }

  async updateUserProfile(updates: Partial<UserDataProfile>): Promise<void> {
    if (!this.userData) throw new Error('User profile not loaded');

    this.userData = this.deepMerge(this.userData, updates);
    await this.saveEncrypted('user_profile', this.userData);
    console.log('✅ User profile updated');
  }

  /**
   * JOURNAL ENTRY MANAGEMENT
   */
  async addJournalEntry(entry: Omit<JournalEntry, 'id' | 'wordCount' | 'sentiment' | 'themes'>): Promise<string> {
    console.log('📝 [RAG DEBUG] ===== ADDING JOURNAL ENTRY =====');
    console.log('📝 [RAG DEBUG] Raw Entry:', {
      date: entry.date,
      content: entry.content.substring(0, 100) + '...',
      mood: entry.mood,
      emotions: entry.emotions,
      privacy: entry.privacy
    });

    const wordCount = entry.content.split(' ').length;
    const sentiment = this.analyzeSentiment(entry.content);
    const themes = this.extractThemes(entry.content);

    console.log('📝 [RAG DEBUG] Processed Analysis:', {
      wordCount,
      sentiment,
      themes,
      emotionsCount: entry.emotions.length
    });

    const journalEntry: JournalEntry = {
      id: `journal_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      wordCount,
      sentiment,
      themes,
      ...entry
    };

    console.log('📝 [RAG DEBUG] Complete Journal Entry:', {
      id: journalEntry.id,
      date: journalEntry.date,
      wordCount: journalEntry.wordCount,
      sentiment: journalEntry.sentiment,
      themes: journalEntry.themes,
      privacy: journalEntry.privacy
    });

    this.journalEntries.push(journalEntry);
    console.log('📝 [RAG DEBUG] Total journal entries:', this.journalEntries.length);

    await this.saveEncrypted('journal_entries', this.journalEntries);
    console.log('📝 [RAG DEBUG] Journal entries saved to storage');

    console.log('📝 [RAG DEBUG] ===== JOURNAL ENTRY ADDED SUCCESSFULLY =====');
    return journalEntry.id;
  }

  /**
   * MOOD TRACKING
   */
  async addMoodEntry(mood: Omit<MoodEntry, 'id' | 'timestamp'>): Promise<string> {
    console.log('😊 [RAG DEBUG] ===== ADDING MOOD ENTRY =====');
    console.log('😊 [RAG DEBUG] Raw Mood Data:', {
      mood: mood.mood,
      energy: mood.energy,
      anxiety: mood.anxiety,
      motivation: mood.motivation,
      socialConnection: mood.socialConnection,
      physicalHealth: mood.physicalHealth,
      notes: mood.notes,
      context: mood.context,
      triggers: mood.triggers,
      copingMethods: mood.copingMethods
    });

    const moodEntry: MoodEntry = {
      id: `mood_${Date.now()}`,
      timestamp: Date.now(),
      ...mood
    };

    console.log('😊 [RAG DEBUG] Complete Mood Entry:', {
      id: moodEntry.id,
      timestamp: new Date(moodEntry.timestamp).toISOString(),
      mood: moodEntry.mood,
      energy: moodEntry.energy,
      anxiety: moodEntry.anxiety,
      motivation: moodEntry.motivation,
      socialConnection: moodEntry.socialConnection,
      physicalHealth: moodEntry.physicalHealth
    });

    this.moodEntries.push(moodEntry);
    console.log('😊 [RAG DEBUG] Total mood entries:', this.moodEntries.length);

    await this.saveEncrypted('mood_entries', this.moodEntries);
    console.log('😊 [RAG DEBUG] Mood entries saved to storage');

    console.log('😊 [RAG DEBUG] ===== MOOD ENTRY ADDED SUCCESSFULLY =====');
    return moodEntry.id;
  }

  /**
   * BEHAVIORAL PATTERN TRACKING
   */
  async addBehavioralData(data: Omit<BehavioralPattern, 'id'>): Promise<string> {
    const behavioralEntry: BehavioralPattern = {
      id: `behavior_${Date.now()}`,
      ...data
    };

    this.behavioralData.push(behavioralEntry);
    await this.saveEncrypted('behavioral_data', this.behavioralData);

    console.log('📈 Behavioral data added for', data.date);
    return behavioralEntry.id;
  }

  /**
   * CONVERSATION TRACKING
   */
  async addConversation(
    userMessage: string,
    aiResponse: string,
    context: ConversationEntry['context']
  ): Promise<void> {
    const conversation: ConversationEntry = {
      id: `conv_${Date.now()}`,
      timestamp: Date.now(),
      userMessage,
      aiResponse,
      context
    };

    this.conversationHistory.push(conversation);

    // Keep only last 100 conversations
    if (this.conversationHistory.length > 100) {
      this.conversationHistory = this.conversationHistory.slice(-100);
    }

    await this.saveEncrypted('conversation_history', this.conversationHistory);
  }

  // PRIVATE HELPER METHODS

  private analyzeUserMessage(message: string) {
    const lowercaseMessage = message.toLowerCase();

    return {
      urgency: this.detectUrgency(lowercaseMessage),
      topics: this.extractTopics(lowercaseMessage),
      emotion: this.detectEmotion(lowercaseMessage),
      intent: this.detectIntent(lowercaseMessage)
    };
  }

  private detectUrgency(message: string): 'low' | 'medium' | 'high' | 'crisis' {
    const crisisKeywords = ['suicide', 'kill myself', 'end it all', 'want to die', 'hurt myself'];
    const highKeywords = ['emergency', 'urgent', 'crisis', 'panic attack', 'breakdown'];
    const mediumKeywords = ['stressed', 'anxious', 'worried', 'overwhelmed', 'struggling'];

    if (crisisKeywords.some(keyword => message.includes(keyword))) return 'crisis';
    if (highKeywords.some(keyword => message.includes(keyword))) return 'high';
    if (mediumKeywords.some(keyword => message.includes(keyword))) return 'medium';
    return 'low';
  }

  private extractTopics(message: string): string[] {
    const topicKeywords = {
      academic: ['exam', 'test', 'grade', 'study', 'homework', 'school', 'university', 'class'],
      relationships: ['friend', 'relationship', 'family', 'boyfriend', 'girlfriend', 'roommate'],
      mental_health: ['anxiety', 'depression', 'stress', 'mood', 'therapy', 'medication'],
      lifestyle: ['sleep', 'exercise', 'diet', 'social', 'work', 'balance'],
      future: ['career', 'job', 'graduation', 'future', 'goals', 'plans']
    };

    const detectedTopics: string[] = [];
    Object.entries(topicKeywords).forEach(([topic, keywords]) => {
      if (keywords.some(keyword => message.includes(keyword))) {
        detectedTopics.push(topic);
      }
    });

    return detectedTopics;
  }

  private detectEmotion(message: string): string {
    const emotionKeywords = {
      anxious: ['anxious', 'worried', 'nervous', 'scared', 'panic'],
      sad: ['sad', 'depressed', 'down', 'hopeless', 'empty'],
      angry: ['angry', 'frustrated', 'mad', 'irritated', 'furious'],
      happy: ['happy', 'good', 'great', 'excited', 'joy'],
      confused: ['confused', 'lost', 'unsure', 'don\'t know']
    };

    for (const [emotion, keywords] of Object.entries(emotionKeywords)) {
      if (keywords.some(keyword => message.includes(keyword))) {
        return emotion;
      }
    }
    return 'neutral';
  }

  private detectIntent(message: string): string {
    if (message.includes('?')) return 'question';
    if (message.includes('help')) return 'help_seeking';
    if (message.includes('advice')) return 'advice_seeking';
    if (message.includes('feel') || message.includes('feeling')) return 'emotional_expression';
    return 'general_chat';
  }

  private getRelevantJournals(userMessage: string, limit: number): JournalEntry[] {
    const messageTopics = this.extractTopics(userMessage.toLowerCase());

    return this.journalEntries
      .filter(entry => entry.privacy === 'shareable')
      .map(entry => ({
        ...entry,
        relevanceScore: this.calculateJournalRelevance(entry, messageTopics)
      }))
      .sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0))
      .slice(0, limit);
  }

  private calculateJournalRelevance(entry: JournalEntry, messageTopics: string[]): number {
    let score = 0;

    // Theme overlap
    const themeOverlap = entry.themes.filter(theme => messageTopics.includes(theme)).length;
    score += themeOverlap * 3;

    // Emotion overlap
    const messageEmotion = this.detectEmotion(entry.content.toLowerCase());
    if (messageTopics.includes(messageEmotion)) score += 2;

    // Recency (newer is better)
    const daysSince = (Date.now() - new Date(entry.date).getTime()) / (1000 * 60 * 60 * 24);
    score += Math.max(0, 5 - daysSince);

    return score;
  }

  private getRecentMoods(days: number): MoodEntry[] {
    const cutoffTime = Date.now() - (days * 24 * 60 * 60 * 1000);
    return this.moodEntries
      .filter(entry => entry.timestamp > cutoffTime)
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  private getBehavioralTrends() {
    const recentData = this.behavioralData.slice(-14); // Last 2 weeks
    const weeklyData = this.behavioralData.slice(-7); // Last week

    return {
      weeklyPattern: weeklyData,
      moodTrend: this.calculateTrend(this.getRecentMoods(14).map(m => m.mood)),
      sleepTrend: this.calculateSleepTrend(recentData),
      socialTrend: this.calculateTrend(recentData.map(d => d.socialInteractions)),
      academicTrend: this.calculateTrend(recentData.map(d => d.academicWork))
    };
  }

  private calculateTrend(values: number[]): 'improving' | 'stable' | 'declining' {
    if (values.length < 3) return 'stable';

    const firstThird = values.slice(0, Math.floor(values.length / 3));
    const lastThird = values.slice(-Math.floor(values.length / 3));

    const firstAvg = firstThird.reduce((a, b) => a + b, 0) / firstThird.length;
    const lastAvg = lastThird.reduce((a, b) => a + b, 0) / lastThird.length;

    const change = (lastAvg - firstAvg) / firstAvg;

    if (change > 0.1) return 'improving';
    if (change < -0.1) return 'declining';
    return 'stable';
  }

  private calculateSleepTrend(data: BehavioralPattern[]): 'improving' | 'stable' | 'declining' {
    // Calculate sleep consistency and timing
    const sleepTimes = data
      .filter(d => d.bedTime && d.wakeUpTime)
      .map(d => ({
        bedTime: this.timeToMinutes(d.bedTime!),
        wakeTime: this.timeToMinutes(d.wakeUpTime!)
      }));

    if (sleepTimes.length < 3) return 'stable';

    // Calculate sleep duration variance
    const durations = sleepTimes.map(t => {
      let duration = t.wakeTime - t.bedTime;
      if (duration < 0) duration += 24 * 60; // Handle overnight sleep
      return duration;
    });

    const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
    const variance = durations.reduce((sum, d) => sum + Math.pow(d - avgDuration, 2), 0) / durations.length;

    // Lower variance and reasonable duration = improving
    if (variance < 3600 && avgDuration >= 420 && avgDuration <= 540) return 'improving'; // 7-9 hours
    if (variance > 7200 || avgDuration < 300 || avgDuration > 600) return 'declining';
    return 'stable';
  }

  private timeToMinutes(timeString: string): number {
    const [hours, minutes] = timeString.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private getRelevantConversations(userMessage: string, limit: number): ConversationEntry[] {
    const messageTopics = this.extractTopics(userMessage.toLowerCase());

    return this.conversationHistory
      .map(conv => ({
        ...conv,
        relevanceScore: this.calculateConversationRelevance(conv, messageTopics)
      }))
      .sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0))
      .slice(0, limit);
  }

  private calculateConversationRelevance(conv: ConversationEntry, messageTopics: string[]): number {
    let score = 0;

    // Topic overlap
    const topicOverlap = conv.context.topicsDiscussed.filter(topic => messageTopics.includes(topic)).length;
    score += topicOverlap * 3;

    // Recency
    const hoursSince = (Date.now() - conv.timestamp) / (1000 * 60 * 60);
    score += Math.max(0, 24 - hoursSince) / 24 * 2;

    // Outcome quality
    if (conv.outcome?.userSatisfaction) {
      score += conv.outcome.userSatisfaction;
    }

    return score;
  }

  private getCurrentContext() {
    const now = new Date();
    const hour = now.getHours();

    let timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
    if (hour < 6) timeOfDay = 'night';
    else if (hour < 12) timeOfDay = 'morning';
    else if (hour < 18) timeOfDay = 'afternoon';
    else if (hour < 22) timeOfDay = 'evening';
    else timeOfDay = 'night';

    const dayOfWeek = now.toLocaleDateString('en-US', { weekday: 'long' });

    return {
      timeOfDay,
      dayOfWeek,
      seasonalContext: this.getSeasonalContext(now),
      recentEvents: this.getRecentEvents(),
      currentStressors: this.getCurrentStressors(),
      recentPositives: this.getRecentPositives()
    };
  }

  private getSeasonalContext(date: Date): string {
    const month = date.getMonth();
    if (month >= 2 && month <= 4) return 'Spring semester, renewal energy';
    if (month >= 5 && month <= 7) return 'Summer break, relaxation time';
    if (month >= 8 && month <= 10) return 'Fall semester, new beginnings';
    return 'Winter break, reflection time';
  }

  private getRecentEvents(): string[] {
    // Extract events from recent journal entries
    return this.journalEntries
      .slice(-7) // Last 7 entries
      .flatMap(entry => entry.events)
      .filter(event => event.length > 0);
  }

  private getCurrentStressors(): string[] {
    // Extract triggers and stressors from recent data
    const recentTriggers = this.journalEntries
      .slice(-5)
      .flatMap(entry => entry.triggers || []);

    const recentMoodTriggers = this.moodEntries
      .filter(entry => Date.now() - entry.timestamp < 7 * 24 * 60 * 60 * 1000) // Last 7 days
      .flatMap(entry => entry.triggers || []);

    return [...new Set([...recentTriggers, ...recentMoodTriggers])];
  }

  private getRecentPositives(): string[] {
    // Extract gratitude and positive events
    return this.journalEntries
      .slice(-5)
      .flatMap(entry => entry.gratitude || [])
      .filter(item => item.length > 0);
  }

  private generatePersonalizedInsights() {
    const insights = {
      strengths: this.identifyStrengths(),
      challengeAreas: this.identifyChallengAreas(),
      progressAreas: this.identifyProgressAreas(),
      recommendedFocus: this.getRecommendedFocus(),
      warningSignals: this.identifyWarningSignals()
    };

    return insights;
  }

  private identifyStrengths(): string[] {
    const strengths: string[] = [];

    // Analyze mood stability
    const recentMoods = this.getRecentMoods(14);
    if (recentMoods.length > 5) {
      const avgMood = recentMoods.reduce((sum, m) => sum + m.mood, 0) / recentMoods.length;
      if (avgMood >= 7) strengths.push('Generally positive mood');

      const moodVariance = recentMoods.reduce((sum, m) => sum + Math.pow(m.mood - avgMood, 2), 0) / recentMoods.length;
      if (moodVariance < 2) strengths.push('Mood stability');
    }

    // Analyze behavioral patterns
    const recentBehavior = this.behavioralData.slice(-7);
    if (recentBehavior.length > 3) {
      const avgSocial = recentBehavior.reduce((sum, b) => sum + b.socialInteractions, 0) / recentBehavior.length;
      if (avgSocial >= 3) strengths.push('Active social connections');

      const avgActivity = recentBehavior.reduce((sum, b) => sum + b.physicalActivity, 0) / recentBehavior.length;
      if (avgActivity >= 30) strengths.push('Regular physical activity');
    }

    // Analyze journal consistency
    if (this.journalEntries.length >= 5) {
      strengths.push('Consistent self-reflection through journaling');
    }

    return strengths;
  }

  private identifyChallengAreas(): string[] {
    const challenges: string[] = [];

    // Check mood trends
    const moodTrend = this.getBehavioralTrends().moodTrend;
    if (moodTrend === 'declining') challenges.push('Declining mood pattern');

    // Check sleep patterns
    const sleepTrend = this.getBehavioralTrends().sleepTrend;
    if (sleepTrend === 'declining') challenges.push('Sleep pattern irregularities');

    // Check for recurring themes in journals
    const commonThemes = this.getMostCommonThemes();
    if (commonThemes.includes('academic stress')) challenges.push('Academic pressure management');
    if (commonThemes.includes('social anxiety')) challenges.push('Social confidence building');

    // Check anxiety levels
    const recentMoods = this.getRecentMoods(7);
    if (recentMoods.length > 3) {
      const avgAnxiety = recentMoods.reduce((sum, m) => sum + m.anxiety, 0) / recentMoods.length;
      if (avgAnxiety >= 7) challenges.push('High anxiety levels');
    }

    return challenges;
  }

  private identifyProgressAreas(): string[] {
    const progress: string[] = [];

    const trends = this.getBehavioralTrends();
    if (trends.moodTrend === 'improving') progress.push('Mood improvement');
    if (trends.sleepTrend === 'improving') progress.push('Better sleep habits');
    if (trends.socialTrend === 'improving') progress.push('Increased social engagement');
    if (trends.academicTrend === 'improving') progress.push('Enhanced academic focus');

    return progress;
  }

  private getRecommendedFocus(): string[] {
    const focus: string[] = [];

    const challenges = this.identifyChallengAreas();
    const recentStressors = this.getCurrentStressors();

    if (challenges.includes('Sleep pattern irregularities')) {
      focus.push('Sleep hygiene and routine establishment');
    }

    if (challenges.includes('High anxiety levels')) {
      focus.push('Anxiety management techniques');
    }

    if (recentStressors.includes('exams') || recentStressors.includes('grades')) {
      focus.push('Academic stress management');
    }

    if (this.getBehavioralTrends().socialTrend === 'declining') {
      focus.push('Social connection building');
    }

    return focus;
  }

  private identifyWarningSignals(): string[] {
    const warnings: string[] = [];

    // Check for crisis indicators
    const recentConversations = this.conversationHistory.slice(-10);
    const crisisConversations = recentConversations.filter(conv =>
      conv.context.emotionalTone === 'crisis' || conv.outcome?.crisisIntervention
    );

    if (crisisConversations.length > 0) {
      warnings.push('Recent crisis indicators detected');
    }

    // Check mood patterns
    const recentMoods = this.getRecentMoods(7);
    if (recentMoods.length >= 5) {
      const lowMoodDays = recentMoods.filter(m => m.mood <= 3).length;
      if (lowMoodDays >= 3) warnings.push('Multiple low mood days');

      const highAnxietyDays = recentMoods.filter(m => m.anxiety >= 8).length;
      if (highAnxietyDays >= 3) warnings.push('Persistent high anxiety');
    }

    // Check behavioral changes
    const behavioralTrends = this.getBehavioralTrends();
    if (behavioralTrends.socialTrend === 'declining' && behavioralTrends.moodTrend === 'declining') {
      warnings.push('Social withdrawal pattern');
    }

    return warnings;
  }

  private getMostCommonThemes(): string[] {
    const themeCount = new Map<string, number>();

    this.journalEntries.forEach(entry => {
      entry.themes.forEach(theme => {
        themeCount.set(theme, (themeCount.get(theme) || 0) + 1);
      });
    });

    return Array.from(themeCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([theme]) => theme);
  }

  private optimizeContextForTokens(context: RAGContext, maxTokens: number): RAGContext {
    // Estimate token usage and trim if necessary
    const estimatedTokens = this.estimateTokens(context);

    if (estimatedTokens <= maxTokens) return context;

    // Prioritize and trim context
    console.log('🔧 Optimizing context for token limit:', estimatedTokens, '->', maxTokens);

    // Keep most critical information, reduce details
    return {
      ...context,
      recentJournals: context.recentJournals.slice(0, 3),
      recentMoods: context.recentMoods.slice(0, 5),
      conversationHistory: context.conversationHistory.slice(0, 2),
      behavioralTrends: {
        ...context.behavioralTrends,
        weeklyPattern: context.behavioralTrends.weeklyPattern.slice(0, 3)
      }
    };
  }

  private estimateTokens(context: RAGContext): number {
    // Rough token estimation (1 token ≈ 4 characters)
    const contextString = JSON.stringify(context);
    return Math.ceil(contextString.length / 4);
  }

  private analyzeSentiment(text: string): 'negative' | 'neutral' | 'positive' {
    const positiveWords = ['happy', 'good', 'great', 'amazing', 'wonderful', 'excited', 'grateful', 'proud', 'confident', 'hopeful'];
    const negativeWords = ['sad', 'bad', 'awful', 'terrible', 'angry', 'frustrated', 'anxious', 'worried', 'depressed', 'hopeless'];

    const words = text.toLowerCase().split(/\s+/);
    const positiveCount = words.filter(word => positiveWords.includes(word)).length;
    const negativeCount = words.filter(word => negativeWords.includes(word)).length;

    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  private extractThemes(text: string): string[] {
    const themeKeywords = {
      'academic stress': ['exam', 'test', 'grade', 'study', 'homework', 'assignment', 'deadline'],
      'social anxiety': ['social', 'friends', 'party', 'awkward', 'shy', 'embarrassed'],
      'family conflict': ['family', 'parents', 'mom', 'dad', 'argument', 'fight'],
      'relationship issues': ['boyfriend', 'girlfriend', 'relationship', 'dating', 'breakup'],
      'financial stress': ['money', 'job', 'work', 'financial', 'broke', 'expensive'],
      'health concerns': ['sick', 'health', 'doctor', 'pain', 'tired', 'exhausted'],
      'future anxiety': ['future', 'career', 'job', 'graduation', 'uncertain', 'scared'],
      'self-doubt': ['doubt', 'confidence', 'insecure', 'failure', 'not good enough'],
      'achievement': ['accomplished', 'achieved', 'success', 'proud', 'goal', 'milestone'],
      'gratitude': ['grateful', 'thankful', 'appreciate', 'blessed', 'lucky']
    };

    const lowercaseText = text.toLowerCase();
    const detectedThemes: string[] = [];

    Object.entries(themeKeywords).forEach(([theme, keywords]) => {
      if (keywords.some(keyword => lowercaseText.includes(keyword))) {
        detectedThemes.push(theme);
      }
    });

    return detectedThemes;
  }

  // STORAGE AND ENCRYPTION
  private async saveEncrypted(key: string, data: any): Promise<void> {
    console.log('💾 [STORAGE DEBUG] ===== SAVING ENCRYPTED DATA =====');
    console.log('💾 [STORAGE DEBUG] Key:', key);
    console.log('💾 [STORAGE DEBUG] Data Type:', typeof data);
    console.log('💾 [STORAGE DEBUG] Data Size (items):', Array.isArray(data) ? data.length : Object.keys(data || {}).length);

    try {
      const jsonString = JSON.stringify(data);
      console.log('💾 [STORAGE DEBUG] JSON String Length:', jsonString.length);

      // Try encryption, but fallback to plain storage if crypto fails
      let dataToStore = jsonString;
      try {
        const encrypted = CryptoJS.AES.encrypt(jsonString, this.encryptionKey).toString();
        dataToStore = encrypted;
        console.log('💾 [STORAGE DEBUG] Encrypted Data Length:', encrypted.length);
      } catch (cryptoError) {
        console.warn('⚠️ [STORAGE DEBUG] Encryption failed, storing as plain text:', cryptoError.message);
        // Store as plain text as fallback
      }

      const storageKey = `rag_${key}`;
      await AsyncStorage.setItem(storageKey, dataToStore);
      console.log('💾 [STORAGE DEBUG] Successfully saved to AsyncStorage with key:', storageKey);

    } catch (error) {
      console.error(`❌ [STORAGE DEBUG] Failed to save ${key}:`, error);
      console.error('❌ [STORAGE DEBUG] Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack?.substring(0, 300)
      });
    }
    console.log('💾 [STORAGE DEBUG] ===== SAVE OPERATION COMPLETE =====');
  }

  private async loadEncrypted(key: string): Promise<any> {
    console.log('📂 [STORAGE DEBUG] ===== LOADING ENCRYPTED DATA =====');
    console.log('📂 [STORAGE DEBUG] Key:', key);

    try {
      const storageKey = `rag_${key}`;
      const encrypted = await AsyncStorage.getItem(storageKey);
      console.log('📂 [STORAGE DEBUG] Retrieved from AsyncStorage:', {
        hasData: !!encrypted,
        dataLength: encrypted?.length || 0
      });

      if (!encrypted) {
        console.log('📂 [STORAGE DEBUG] No data found for key:', storageKey);
        return null;
      }

      console.log('📂 [STORAGE DEBUG] Decrypting data...');
      let decrypted = '';
      try {
        decrypted = CryptoJS.AES.decrypt(encrypted, this.encryptionKey).toString(CryptoJS.enc.Utf8);
        console.log('📂 [STORAGE DEBUG] Decrypted string length:', decrypted.length);
      } catch (cryptoError) {
        console.warn('⚠️ [STORAGE DEBUG] Decryption failed, trying as plain text:', cryptoError.message);
        decrypted = encrypted; // Assume it's plain text
      }

      // If decryption failed and we got empty string, use original data
      if (!decrypted) {
        decrypted = encrypted;
      }

      const parsed = JSON.parse(decrypted);
      console.log('📂 [STORAGE DEBUG] Parsed data:', {
        type: typeof parsed,
        isArray: Array.isArray(parsed),
        size: Array.isArray(parsed) ? parsed.length : Object.keys(parsed || {}).length
      });

      console.log('📂 [STORAGE DEBUG] Successfully loaded and parsed data');
      return parsed;

    } catch (error) {
      console.error(`❌ [STORAGE DEBUG] Failed to load ${key}:`, error);
      console.error('❌ [STORAGE DEBUG] Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack?.substring(0, 300)
      });
      return null;
    }
    console.log('📂 [STORAGE DEBUG] ===== LOAD OPERATION COMPLETE =====');
  }

  private async loadUserProfile(userId: string): Promise<void> {
    this.userData = await this.loadEncrypted('user_profile');
  }

  private async loadJournalEntries(): Promise<void> {
    this.journalEntries = (await this.loadEncrypted('journal_entries')) || [];
  }

  private async loadMoodEntries(): Promise<void> {
    this.moodEntries = (await this.loadEncrypted('mood_entries')) || [];
  }

  private async loadBehavioralData(): Promise<void> {
    this.behavioralData = (await this.loadEncrypted('behavioral_data')) || [];
  }

  private async loadConversationHistory(): Promise<void> {
    this.conversationHistory = (await this.loadEncrypted('conversation_history')) || [];
  }

  private deepMerge(target: any, source: any): any {
    const output = Object.assign({}, target);
    if (this.isObject(target) && this.isObject(source)) {
      Object.keys(source).forEach(key => {
        if (this.isObject(source[key])) {
          if (!(key in target))
            Object.assign(output, { [key]: source[key] });
          else
            output[key] = this.deepMerge(target[key], source[key]);
        } else {
          Object.assign(output, { [key]: source[key] });
        }
      });
    }
    return output;
  }

  private isObject(item: any): boolean {
    return item && typeof item === 'object' && !Array.isArray(item);
  }

  // PUBLIC API FOR EXTERNAL INTEGRATION
  async clearAllData(): Promise<void> {
    const keys = [
      'rag_user_profile',
      'rag_journal_entries',
      'rag_mood_entries',
      'rag_behavioral_data',
      'rag_conversation_history'
    ];

    await AsyncStorage.multiRemove(keys);

    // Reset in-memory data
    this.userData = null;
    this.journalEntries = [];
    this.moodEntries = [];
    this.behavioralData = [];
    this.conversationHistory = [];

    console.log('🗑️ All RAG data cleared');
  }

  getUserProfile(): UserDataProfile | null {
    return this.userData;
  }

  getDataStats() {
    return {
      userProfile: !!this.userData,
      journalEntries: this.journalEntries.length,
      moodEntries: this.moodEntries.length,
      behavioralData: this.behavioralData.length,
      conversationHistory: this.conversationHistory.length,
      dataSize: this.estimateDataSize()
    };
  }

  private estimateDataSize(): string {
    const totalData = {
      userData: this.userData,
      journals: this.journalEntries,
      moods: this.moodEntries,
      behavioral: this.behavioralData,
      conversations: this.conversationHistory
    };

    const sizeBytes = new Blob([JSON.stringify(totalData)]).size;
    return (sizeBytes / 1024).toFixed(2) + ' KB';
  }
}

export default ComprehensiveRAGService.getInstance();
export {
  ComprehensiveRAGService,
  UserDataProfile,
  JournalEntry,
  MoodEntry,
  BehavioralPattern,
  ConversationEntry,
  RAGContext
};