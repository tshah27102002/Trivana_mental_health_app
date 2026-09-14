import AsyncStorage from '@react-native-async-storage/async-storage';
import { Message } from '../components/chat/MessageBubble';
import { apiService } from './apiService';

export interface ChatSession {
  id: string;
  userId: string;
  startTime: Date;
  endTime?: Date;
  messages: Message[];
  mood: {
    initial?: number; // 1-10 scale
    final?: number;
    notes?: string;
  };
  topics: string[];
  crisis: {
    detected: boolean;
    level: 'low' | 'medium' | 'high' | 'emergency';
    interventions: Array<{
      type: 'breathing' | 'grounding' | 'resources' | 'professional_referral';
      timestamp: Date;
      effective?: boolean;
    }>;
  };
  assessmentTriggers: Array<{
    type: 'phq9' | 'gad7' | 'stress' | 'sleep';
    reason: string;
    timestamp: Date;
    completed?: boolean;
  }>;
  metadata: {
    platform: 'mobile' | 'web';
    version: string;
    duration?: number; // in seconds
    messageCount: number;
    wordsPerMessage: number;
  };
}

export interface WeeklyReport {
  weekStart: Date;
  weekEnd: Date;
  sessions: ChatSession[];
  analytics: {
    totalSessions: number;
    averageSessionLength: number;
    mood: {
      average: number;
      trend: 'improving' | 'stable' | 'declining';
      consistency: number; // 0-1
    };
    topics: Array<{ topic: string; frequency: number }>;
    crisisEvents: number;
    interventionsUsed: Array<{ type: string; count: number; effectiveness: number }>;
  };
  recommendations: Array<{
    type: 'intervention' | 'assessment' | 'professional' | 'lifestyle';
    priority: 'low' | 'medium' | 'high';
    message: string;
    action?: string;
  }>;
}

class SessionService {
  private currentSession: ChatSession | null = null;
  private readonly STORAGE_KEY = 'trivana_chat_sessions';
  private readonly CURRENT_SESSION_KEY = 'trivana_current_session';

  async startSession(userId: string): Promise<ChatSession> {
    // Always use local session for now (backend requires authentication setup)
    const session: ChatSession = {
      id: `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId,
      startTime: new Date(),
      messages: [],
      mood: {},
      topics: [],
      crisis: {
        detected: false,
        level: 'low',
        interventions: []
      },
      assessmentTriggers: [],
      metadata: {
        platform: 'mobile',
        version: '1.0.0',
        messageCount: 0,
        wordsPerMessage: 0
      }
    };

    this.currentSession = session;
    await this.saveCurrentSession();
    console.log('✅ Local chat session created:', session.id);
    
    return session;
  }

  async endSession(): Promise<void> {
    if (!this.currentSession) return;

    this.currentSession.endTime = new Date();
    this.currentSession.metadata.duration = 
      (this.currentSession.endTime.getTime() - this.currentSession.startTime.getTime()) / 1000;

    // Calculate average words per message
    const totalWords = this.currentSession.messages.reduce((total, msg) => 
      total + (msg.sender === 'user' ? msg.text.split(' ').length : 0), 0
    );
    this.currentSession.metadata.wordsPerMessage = 
      this.currentSession.metadata.messageCount > 0 ? totalWords / this.currentSession.metadata.messageCount : 0;

    try {
      // Try to end session on backend
      await apiService.endChatSession(this.currentSession.id);
    } catch (error) {
      console.warn('Failed to end backend session:', error);
    }

    await this.saveSession(this.currentSession);
    await AsyncStorage.removeItem(this.CURRENT_SESSION_KEY);
    this.currentSession = null;
  }

  async addMessage(message: Message): Promise<void> {
    if (!this.currentSession) return;

    this.currentSession.messages.push(message);
    
    // Update message count for user messages
    if (message.sender === 'user') {
      this.currentSession.metadata.messageCount++;
    }

    // Analyze message for topics and crisis indicators (local backup)
    if (message.sender === 'user') {
      await this.analyzeMessage(message);
    }

    await this.saveCurrentSession();
    console.log('💬 Message added to local session:', message.sender, message.text.substring(0, 50) + '...');
  }

  async updateMood(mood: number, notes?: string): Promise<void> {
    if (!this.currentSession) return;

    if (!this.currentSession.mood.initial) {
      this.currentSession.mood.initial = mood;
    } else {
      this.currentSession.mood.final = mood;
    }

    if (notes) {
      this.currentSession.mood.notes = notes;
    }

    await this.saveCurrentSession();
    console.log('😊 Mood updated:', mood, notes || '');
  }

  async addCrisisIntervention(
    type: 'breathing' | 'grounding' | 'resources' | 'professional_referral',
    effective?: boolean
  ): Promise<void> {
    if (!this.currentSession) return;

    this.currentSession.crisis.interventions.push({
      type,
      timestamp: new Date(),
      effective
    });

    await this.saveCurrentSession();
    console.log('🚨 Crisis intervention added:', type, effective ? 'effective' : 'pending');
  }

  async triggerAssessment(
    type: 'phq9' | 'gad7' | 'stress' | 'sleep',
    reason: string
  ): Promise<void> {
    if (!this.currentSession) return;

    this.currentSession.assessmentTriggers.push({
      type,
      reason,
      timestamp: new Date()
    });

    await this.saveCurrentSession();
  }

  private async analyzeMessage(message: Message): Promise<void> {
    if (!this.currentSession) return;

    const text = message.text.toLowerCase();

    // Topic extraction
    const topicKeywords = {
      'academic_stress': ['exam', 'test', 'grade', 'study', 'homework', 'professor', 'class'],
      'relationship': ['friend', 'boyfriend', 'girlfriend', 'family', 'parents', 'roommate'],
      'sleep': ['sleep', 'tired', 'insomnia', 'nightmare', 'rest'],
      'anxiety': ['anxious', 'worried', 'panic', 'nervous', 'overwhelmed'],
      'depression': ['sad', 'depressed', 'hopeless', 'empty', 'worthless'],
      'substance': ['drink', 'alcohol', 'drugs', 'smoking', 'weed'],
      'eating': ['eat', 'food', 'hungry', 'diet', 'weight'],
      'self_harm': ['cut', 'hurt myself', 'self-harm', 'pain']
    };

    for (const [topic, keywords] of Object.entries(topicKeywords)) {
      if (keywords.some(keyword => text.includes(keyword))) {
        if (!this.currentSession.topics.includes(topic)) {
          this.currentSession.topics.push(topic);
        }
      }
    }

    // Crisis detection
    const crisisKeywords = {
      'high': ['suicide', 'kill myself', 'end it all', 'better off dead'],
      'medium': ['self-harm', 'hurt myself', 'cut myself', 'hate myself'],
      'low': ['hopeless', 'worthless', 'can\'t go on', 'give up']
    };

    for (const [level, keywords] of Object.entries(crisisKeywords)) {
      if (keywords.some(keyword => text.includes(keyword))) {
        this.currentSession.crisis.detected = true;
        this.currentSession.crisis.level = level as 'low' | 'medium' | 'high';
        break;
      }
    }

    // Assessment triggers
    if (text.includes('phq') || this.currentSession.topics.includes('depression')) {
      const hasRecentPHQ = this.currentSession.assessmentTriggers.some(
        trigger => trigger.type === 'phq9' && 
        (Date.now() - trigger.timestamp.getTime()) < 7 * 24 * 60 * 60 * 1000 // 7 days
      );
      
      if (!hasRecentPHQ) {
        await this.triggerAssessment('phq9', 'Depression indicators detected');
      }
    }

    if (text.includes('anxiety') || this.currentSession.topics.includes('anxiety')) {
      const hasRecentGAD = this.currentSession.assessmentTriggers.some(
        trigger => trigger.type === 'gad7' && 
        (Date.now() - trigger.timestamp.getTime()) < 7 * 24 * 60 * 60 * 1000 // 7 days
      );
      
      if (!hasRecentGAD) {
        await this.triggerAssessment('gad7', 'Anxiety indicators detected');
      }
    }
  }

  private async saveCurrentSession(): Promise<void> {
    if (this.currentSession) {
      await AsyncStorage.setItem(
        this.CURRENT_SESSION_KEY,
        JSON.stringify(this.currentSession)
      );
    }
  }

  private async saveSession(session: ChatSession): Promise<void> {
    try {
      const existingSessions = await this.getSessions();
      existingSessions.push(session);
      
      // Keep only last 50 sessions to manage storage
      const recentSessions = existingSessions.slice(-50);
      
      await AsyncStorage.setItem(
        this.STORAGE_KEY,
        JSON.stringify(recentSessions)
      );
    } catch (error) {
      console.error('Failed to save session:', error);
    }
  }

  async getSessions(): Promise<ChatSession[]> {
    try {
      const sessionsData = await AsyncStorage.getItem(this.STORAGE_KEY);
      return sessionsData ? JSON.parse(sessionsData) : [];
    } catch (error) {
      console.error('Failed to load sessions:', error);
      return [];
    }
  }

  async getCurrentSession(): Promise<ChatSession | null> {
    if (this.currentSession) return this.currentSession;

    try {
      const sessionData = await AsyncStorage.getItem(this.CURRENT_SESSION_KEY);
      if (sessionData) {
        this.currentSession = JSON.parse(sessionData);
        return this.currentSession;
      }
    } catch (error) {
      console.error('Failed to load current session:', error);
    }

    return null;
  }

  async generateWeeklyReport(userId: string): Promise<WeeklyReport> {
    const sessions = await this.getSessions();
    const userSessions = sessions.filter(s => s.userId === userId);
    
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 7);
    
    const weeklySessions = userSessions.filter(
      s => new Date(s.startTime) >= weekStart && new Date(s.startTime) <= now
    );

    // Calculate analytics
    const totalSessions = weeklySessions.length;
    const averageSessionLength = weeklySessions.reduce(
      (sum, s) => sum + (s.metadata.duration || 0), 0
    ) / totalSessions || 0;

    const moods = weeklySessions
      .filter(s => s.mood.initial !== undefined)
      .map(s => s.mood.initial!);
    
    const averageMood = moods.reduce((sum, mood) => sum + mood, 0) / moods.length || 0;
    
    const moodTrend = this.calculateMoodTrend(moods);
    
    const topicCount: { [key: string]: number } = {};
    weeklySessions.forEach(s => {
      s.topics.forEach(topic => {
        topicCount[topic] = (topicCount[topic] || 0) + 1;
      });
    });

    const sortedTopics = Object.entries(topicCount)
      .map(([topic, frequency]) => ({ topic, frequency }))
      .sort((a, b) => b.frequency - a.frequency);

    const crisisEvents = weeklySessions.filter(s => s.crisis.detected).length;

    // Generate recommendations
    const recommendations = this.generateRecommendations(weeklySessions, averageMood, sortedTopics);

    return {
      weekStart,
      weekEnd: now,
      sessions: weeklySessions,
      analytics: {
        totalSessions,
        averageSessionLength,
        mood: {
          average: averageMood,
          trend: moodTrend,
          consistency: this.calculateMoodConsistency(moods)
        },
        topics: sortedTopics,
        crisisEvents,
        interventionsUsed: this.calculateInterventionEffectiveness(weeklySessions)
      },
      recommendations
    };
  }

  private calculateMoodTrend(moods: number[]): 'improving' | 'stable' | 'declining' {
    if (moods.length < 2) return 'stable';
    
    const firstHalf = moods.slice(0, Math.floor(moods.length / 2));
    const secondHalf = moods.slice(Math.floor(moods.length / 2));
    
    const firstAvg = firstHalf.reduce((sum, mood) => sum + mood, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, mood) => sum + mood, 0) / secondHalf.length;
    
    const difference = secondAvg - firstAvg;
    
    if (difference > 0.5) return 'improving';
    if (difference < -0.5) return 'declining';
    return 'stable';
  }

  private calculateMoodConsistency(moods: number[]): number {
    if (moods.length < 2) return 1;
    
    const average = moods.reduce((sum, mood) => sum + mood, 0) / moods.length;
    const variance = moods.reduce((sum, mood) => sum + Math.pow(mood - average, 2), 0) / moods.length;
    const standardDeviation = Math.sqrt(variance);
    
    // Return consistency score (0-1, where 1 is perfectly consistent)
    return Math.max(0, 1 - (standardDeviation / 5));
  }

  private calculateInterventionEffectiveness(sessions: ChatSession[]): Array<{ type: string; count: number; effectiveness: number }> {
    const interventions: { [key: string]: { count: number; effective: number } } = {};
    
    sessions.forEach(session => {
      session.crisis.interventions.forEach(intervention => {
        if (!interventions[intervention.type]) {
          interventions[intervention.type] = { count: 0, effective: 0 };
        }
        interventions[intervention.type].count++;
        if (intervention.effective === true) {
          interventions[intervention.type].effective++;
        }
      });
    });

    return Object.entries(interventions).map(([type, data]) => ({
      type,
      count: data.count,
      effectiveness: data.count > 0 ? data.effective / data.count : 0
    }));
  }

  private generateRecommendations(
    sessions: ChatSession[],
    averageMood: number,
    topics: Array<{ topic: string; frequency: number }>
  ): Array<{ type: 'intervention' | 'assessment' | 'professional' | 'lifestyle'; priority: 'low' | 'medium' | 'high'; message: string; action?: string }> {
    const recommendations = [];

    // Mood-based recommendations
    if (averageMood < 4) {
      recommendations.push({
        type: 'professional' as const,
        priority: 'high' as const,
        message: 'Your mood has been consistently low this week. Consider speaking with a counselor.',
        action: 'schedule_appointment'
      });
    } else if (averageMood < 6) {
      recommendations.push({
        type: 'intervention' as const,
        priority: 'medium' as const,
        message: 'Try incorporating daily mood tracking and breathing exercises.',
        action: 'mood_tracking'
      });
    }

    // Topic-based recommendations
    if (topics.find(t => t.topic === 'academic_stress')?.frequency >= 3) {
      recommendations.push({
        type: 'lifestyle' as const,
        priority: 'medium' as const,
        message: 'Academic stress seems to be a recurring theme. Consider time management strategies.',
        action: 'study_skills'
      });
    }

    if (topics.find(t => t.topic === 'sleep')?.frequency >= 2) {
      recommendations.push({
        type: 'assessment' as const,
        priority: 'medium' as const,
        message: 'Complete a sleep quality assessment to get personalized recommendations.',
        action: 'sleep_assessment'
      });
    }

    // Crisis-based recommendations
    const crisisSessions = sessions.filter(s => s.crisis.detected);
    if (crisisSessions.length > 0) {
      recommendations.push({
        type: 'professional' as const,
        priority: 'high' as const,
        message: 'Crisis indicators detected. Please reach out to campus counseling services.',
        action: 'crisis_resources'
      });
    }

    return recommendations;
  }

  // Method to export session data for professional use
  async exportSessionData(userId: string, startDate?: Date, endDate?: Date): Promise<string> {
    const sessions = await this.getSessions();
    let userSessions = sessions.filter(s => s.userId === userId);

    if (startDate || endDate) {
      userSessions = userSessions.filter(s => {
        const sessionDate = new Date(s.startTime);
        return (!startDate || sessionDate >= startDate) && 
               (!endDate || sessionDate <= endDate);
      });
    }

    // Create anonymized export for professional review
    const exportData = {
      exportDate: new Date().toISOString(),
      userId: `user_${userId.slice(-8)}`, // Partial anonymization
      sessionCount: userSessions.length,
      sessions: userSessions.map(session => ({
        id: session.id,
        date: session.startTime,
        duration: session.metadata.duration,
        messageCount: session.metadata.messageCount,
        topics: session.topics,
        moodInitial: session.mood.initial,
        moodFinal: session.mood.final,
        crisisDetected: session.crisis.detected,
        crisisLevel: session.crisis.level,
        interventions: session.crisis.interventions.map(i => ({
          type: i.type,
          timestamp: i.timestamp,
          effective: i.effective
        })),
        assessmentTriggers: session.assessmentTriggers
      }))
    };

    return JSON.stringify(exportData, null, 2);
  }
}

export const sessionService = new SessionService();