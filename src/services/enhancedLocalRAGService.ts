/**
 * Enhanced Local RAG Service for HIPAA-compliant Mental Health Context
 * Integrates with comprehensive mental health data collection for intelligent context retrieval
 * All data stays on device - no external APIs or cloud storage
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityData,
  AudioData,
  CallData,
  LocationDurationData,
  BasicData
} from './mentalHealthDataCollector';
import UniversalEmbeddingService, { UniversalEmbedding } from './universalEmbeddingService';
import UserProfileService, { PersonalizationContext } from './userProfileService';

// Enhanced context types for mental health
interface ContextualData {
  id: string;
  type: 'user_profile' | 'activity_summary' | 'mood_entry' | 'journal' | 'chat_history' | 'behavioral_pattern';
  content: string;
  embedding: UniversalEmbedding; // Universal embedding that can handle any text
  rawData?: any; // Store original data for analysis
  timestamp: number;
  relevanceScore?: number;
  emotionalTone?: 'positive' | 'neutral' | 'negative';
  urgency?: 'low' | 'medium' | 'high';
  tags?: string[]; // Semantic tags for better retrieval
}

// Compressed 24-hour behavioral summary
interface BehavioralSummary24h {
  date: string; // YYYYMMDD
  activityLevel: 'very_low' | 'low' | 'moderate' | 'high' | 'very_high';
  socialInteraction: 'isolated' | 'minimal' | 'moderate' | 'active';
  moodTrend: 'declining' | 'stable' | 'improving';
  stressIndicators: string[]; // High-level stress signals
  sleepQuality: 'poor' | 'fair' | 'good' | 'excellent';
  locationPatterns: string[]; // Where user spent most time
  conversationTime: number; // Minutes of detected conversation
  phoneUsage: 'minimal' | 'normal' | 'excessive';
  physicalActivity: number; // Minutes of movement
  overallWellbeing: number; // 1-10 score
  keyInsights: string[]; // Human-readable insights
  dataCompleteness: number; // 0-1 how much data we have
}

// Context-aware response metadata with personalization
interface RAGContextResponse {
  personalContext: ContextualData[];
  behavioralSummary: BehavioralSummary24h | null;
  userProfile: PersonalizationContext | null; // Personal info from signup
  contextualInsights: string[];
  recommendedFocus: string[]; // What to focus conversation on
  riskFactors: string[]; // Things to watch for
  supportiveElements: string[]; // Positive reinforcement opportunities
  personalizedGreeting?: string; // Personalized greeting based on profile
  confidenceScore: number; // How relevant context is
  tokensBudget: number; // How many tokens we used for context
}

// Universal embedding service for handling any text content
// No more limited vocabulary - can handle personal info, journal entries, any content!

class EnhancedLocalRAGService {
  private static instance: EnhancedLocalRAGService;
  private contextualData: ContextualData[] = [];
  private behavioralSummaries: Map<string, BehavioralSummary24h> = new Map();
  private initialized = false;

  static getInstance(): EnhancedLocalRAGService {
    if (!EnhancedLocalRAGService.instance) {
      EnhancedLocalRAGService.instance = new EnhancedLocalRAGService();
    }
    return EnhancedLocalRAGService.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await Promise.all([
        UniversalEmbeddingService.initialize(), // Initialize universal embedding service
        UserProfileService.initialize(), // Initialize user profile service
        this.loadContextualData(),
        this.loadBehavioralSummaries(),
      ]);

      this.initialized = true;
      console.log('🧠 Enhanced RAG Service initialized with',
                  this.contextualData.length, 'context items and',
                  this.behavioralSummaries.size, 'behavioral summaries');

      // Show vocabulary stats
      const vocabStats = UniversalEmbeddingService.getVocabularyStats();
      console.log('📚 Universal Vocabulary:',
                  vocabStats.totalWords, 'words from',
                  vocabStats.totalDocuments, 'documents');

      // Check if user profile exists
      const hasProfile = await UserProfileService.hasProfile();
      console.log('👤 User profile available:', hasProfile);

      // Clean old data (keep only last 30 days)
      await this.cleanupOldData();

    } catch (error) {
      console.error('❌ Failed to initialize Enhanced RAG Service:', error);
      this.initialized = true; // Continue without stored data
    }
  }

  /**
   * Process and store 24-hour behavioral data
   */
  async processBehavioralData(
    basicData: BasicData,
    activityData: ActivityData,
    audioData: AudioData,
    callData: CallData,
    locationData: LocationDurationData
  ): Promise<void> {
    if (!this.initialized) await this.initialize();

    const summary = this.createBehavioralSummary24h(
      basicData, activityData, audioData, callData, locationData
    );

    // Store summary
    this.behavioralSummaries.set(summary.date, summary);

    // Create contextual data entry
    const contextEntry: ContextualData = {
      id: `behavioral_${summary.date}`,
      type: 'behavioral_pattern',
      content: this.summarizeToText(summary),
      rawData: { basicData, activityData, audioData, callData, locationData },
      timestamp: Date.now(),
      tags: this.extractTags(summary),
      emotionalTone: this.inferEmotionalTone(summary),
      urgency: this.assessUrgency(summary)
    };

    this.contextualData.push(contextEntry);

    // Save to storage
    await this.saveBehavioralSummaries();
    await this.saveContextualData();

    console.log('📊 Processed behavioral data for', summary.date,
               '- Activity:', summary.activityLevel,
               '- Mood:', summary.moodTrend,
               '- Wellbeing:', summary.overallWellbeing + '/10');
  }

  /**
   * Add user interaction context (journal, mood, chat)
   */
  async addUserContext(
    content: string,
    type: ContextualData['type'],
    metadata?: { mood?: number; urgency?: 'low' | 'medium' | 'high' }
  ): Promise<void> {
    if (!this.initialized) await this.initialize();

    // Create universal embedding for any text content
    const embedding = await UniversalEmbeddingService.createEmbedding(content, {
      useTFIDF: true,
      useWordFrequency: true,
      useCharNgrams: true, // Handles unknown words/names
      maxVocabSize: 3000 // Reasonable size for mobile
    });

    const contextEntry: ContextualData = {
      id: `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      type,
      content: content.substring(0, 1000), // Limit content size for storage
      embedding, // Universal embedding that can handle any text
      timestamp: Date.now(),
      tags: this.extractTextTags(content),
      emotionalTone: this.inferTextEmotionalTone(content),
      urgency: metadata?.urgency || this.inferUrgency(content)
    };

    this.contextualData.push(contextEntry);

    // Keep only recent context (last 200 items)
    if (this.contextualData.length > 200) {
      this.contextualData = this.contextualData
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 200);
    }

    await this.saveContextualData();
    console.log('📝 Added', type, 'context:', content.substring(0, 50) + '...');
  }

  /**
   * Retrieve contextually relevant information for chat with personalization
   */
  async getRelevantContext(
    userMessage: string,
    maxTokens: number = 400
  ): Promise<RAGContextResponse> {
    if (!this.initialized) await this.initialize();

    // Create universal embedding for user query - can handle any content
    const queryEmbedding = await UniversalEmbeddingService.createEmbedding(userMessage, {
      useTFIDF: true,
      useWordFrequency: true,
      useCharNgrams: true,
      maxVocabSize: 3000
    });

    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    // Get user profile for personalization
    const userProfile = await UserProfileService.getPersonalizationContext();

    // Get recent behavioral summary
    const recentSummary = this.getBehavioralSummary(today) ||
                         this.getBehavioralSummary(this.getYesterday(today));

    // Find relevant context using universal embeddings
    const relevantContext = this.findRelevantContext(queryEmbedding, userMessage, maxTokens * 0.6); // Leave more room for personalization

    // Generate insights with personalization
    const insights = this.generateContextualInsights(userMessage, relevantContext, recentSummary, userProfile);

    // Assess risk and support factors with personal context
    const riskFactors = this.assessRiskFactors(userMessage, relevantContext, recentSummary, userProfile);
    const supportiveElements = this.identifySupportiveElements(relevantContext, recentSummary, userProfile);

    // Calculate confidence
    const confidenceScore = this.calculateConfidence(relevantContext, recentSummary);

    // Generate personalized greeting if first interaction of day
    const personalizedGreeting = await this.generatePersonalizedGreeting(userMessage);

    return {
      personalContext: relevantContext,
      behavioralSummary: recentSummary,
      userProfile,
      contextualInsights: insights,
      recommendedFocus: this.getRecommendedFocus(userMessage, relevantContext, userProfile),
      riskFactors,
      supportiveElements,
      personalizedGreeting,
      confidenceScore,
      tokensBudget: this.estimateTokens(relevantContext) + this.estimateTokens([recentSummary]) + this.estimateTokens([userProfile])
    };
  }

  /**
   * Create behavioral summary from 24h data
   */
  private createBehavioralSummary24h(
    basicData: BasicData,
    activityData: ActivityData,
    audioData: AudioData,
    callData: CallData,
    locationData: LocationDurationData
  ): BehavioralSummary24h {
    // Calculate activity level
    const totalActivity = activityData.act_walking_ep_0 + activityData.act_running_ep_0 + activityData.act_on_bike_ep_0;
    let activityLevel: BehavioralSummary24h['activityLevel'] = 'very_low';
    if (totalActivity > 180) activityLevel = 'very_high';
    else if (totalActivity > 120) activityLevel = 'high';
    else if (totalActivity > 60) activityLevel = 'moderate';
    else if (totalActivity > 30) activityLevel = 'low';

    // Calculate social interaction
    const conversationTime = audioData.audio_convo_duration_ep_0;
    const totalCalls = callData.call_in_num_ep_0 + callData.call_out_num_ep_0;
    let socialInteraction: BehavioralSummary24h['socialInteraction'] = 'isolated';
    if (conversationTime > 120 || totalCalls > 10) socialInteraction = 'active';
    else if (conversationTime > 60 || totalCalls > 5) socialInteraction = 'moderate';
    else if (conversationTime > 20 || totalCalls > 2) socialInteraction = 'minimal';

    // Calculate location patterns
    const locationPatterns: string[] = [];
    if (locationData.loc_home_dur > 480) locationPatterns.push('mostly_home');
    if (locationData.loc_study_dur > 240) locationPatterns.push('studying');
    if (locationData.loc_social_dur > 120) locationPatterns.push('socializing');
    if (locationData.loc_workout_dur > 60) locationPatterns.push('exercising');

    // Generate insights
    const keyInsights: string[] = [];
    if (activityLevel === 'very_low' && socialInteraction === 'isolated') {
      keyInsights.push('Low activity and social isolation detected');
    }
    if (conversationTime > 180) {
      keyInsights.push('High social engagement today');
    }
    if (totalActivity > 120) {
      keyInsights.push('Good physical activity levels');
    }

    // Calculate overall wellbeing (1-10)
    let wellbeingScore = 5; // neutral
    if (activityLevel === 'high' || activityLevel === 'very_high') wellbeingScore += 1;
    if (socialInteraction === 'active' || socialInteraction === 'moderate') wellbeingScore += 1;
    if (conversationTime > 60) wellbeingScore += 1;
    if (locationPatterns.includes('exercising')) wellbeingScore += 1;
    if (activityLevel === 'very_low') wellbeingScore -= 2;
    if (socialInteraction === 'isolated') wellbeingScore -= 1;

    wellbeingScore = Math.max(1, Math.min(10, wellbeingScore));

    return {
      date: basicData.day,
      activityLevel,
      socialInteraction,
      moodTrend: 'stable', // Default - would be enhanced with mood data
      stressIndicators: this.identifyStressIndicators(activityData, audioData, callData),
      sleepQuality: 'fair', // Default - would need sleep data
      locationPatterns,
      conversationTime,
      phoneUsage: totalCalls > 20 ? 'excessive' : totalCalls > 10 ? 'normal' : 'minimal',
      physicalActivity: totalActivity,
      overallWellbeing: wellbeingScore,
      keyInsights,
      dataCompleteness: 0.8 // Estimate based on available data
    };
  }

  /**
   * Convert behavioral summary to human-readable text
   */
  private summarizeToText(summary: BehavioralSummary24h): string {
    return `Daily Summary ${summary.date}: Activity level was ${summary.activityLevel.replace('_', ' ')}, ` +
           `with ${summary.socialInteraction} social interaction. Had ${summary.conversationTime} minutes of conversation, ` +
           `${summary.physicalActivity} minutes of physical activity. Overall wellbeing: ${summary.overallWellbeing}/10. ` +
           `${summary.keyInsights.join('. ')}.`;
  }

  // Old embedding methods removed - now using UniversalEmbeddingService
  // which can handle any text: personal info, journal entries, names, places, etc.

  /**
   * Find most relevant contextual data
   */
  private findRelevantContext(
    queryEmbedding: UniversalEmbedding,
    userMessage: string,
    maxTokens: number
  ): ContextualData[] {
    const contextScores = this.contextualData.map(context => {
      // Use universal embedding similarity - can handle any text!
      const similarity = UniversalEmbeddingService.calculateSimilarity(queryEmbedding, context.embedding);

      // Boost score based on recency and type
      let boostedScore = similarity;
      const ageHours = (Date.now() - context.timestamp) / (1000 * 60 * 60);
      if (ageHours < 24) boostedScore *= 1.5; // Recent data
      if (context.type === 'mood_entry') boostedScore *= 1.3; // Mood is important
      if (context.urgency === 'high') boostedScore *= 1.4; // Urgent items

      // Boost by embedding confidence (better quality embeddings get higher scores)
      boostedScore *= (0.7 + 0.3 * context.embedding.confidence);

      return { ...context, relevanceScore: boostedScore };
    });

    // Sort by relevance and select top items within token budget
    const sortedContext = contextScores
      .filter(c => c.relevanceScore > 0.1)
      .sort((a, b) => b.relevanceScore - a.relevanceScore);

    const selected: ContextualData[] = [];
    let tokenCount = 0;

    for (const context of sortedContext) {
      const contextTokens = Math.ceil(context.content.length / 4);
      if (tokenCount + contextTokens <= maxTokens) {
        selected.push(context);
        tokenCount += contextTokens;
      } else {
        break;
      }
    }

    return selected;
  }

  /**
   * Generate contextual insights for the chat with personalization
   */
  private generateContextualInsights(
    userMessage: string,
    relevantContext: ContextualData[],
    behavioralSummary?: BehavioralSummary24h | null,
    userProfile?: PersonalizationContext | null
  ): string[] {
    const insights: string[] = [];

    // Analyze message sentiment and context patterns
    const messageWords = userMessage.toLowerCase();

    // Personal insights based on profile
    if (userProfile) {
      if (userProfile.university && (messageWords.includes('exam') || messageWords.includes('test') || messageWords.includes('study'))) {
        insights.push(`Academic stress detected - relevant to ${userProfile.university} student experience`);
      }

      if (userProfile.major && messageWords.includes('assignment')) {
        insights.push(`Assignment-related stress in ${userProfile.major} field`);
      }

      if (userProfile.goals && userProfile.goals.some(goal =>
        messageWords.includes(goal.toLowerCase().split(' ')[0]))) {
        insights.push('Message relates to one of their stated mental health goals');
      }

      if (userProfile.recentStressors && userProfile.recentStressors.some(stressor =>
        messageWords.includes(stressor.toLowerCase().split(' ')[0]))) {
        insights.push('User is discussing a known stressor from their profile');
      }
    }

    // Existing behavioral insights
    if (messageWords.includes('anxious') || messageWords.includes('worried')) {
      const anxietyContext = relevantContext.filter(c =>
        c.emotionalTone === 'negative' || c.tags?.includes('anxiety')
      );
      if (anxietyContext.length > 0) {
        insights.push('User has expressed anxiety concerns recently');
      }
    }

    if (behavioralSummary) {
      if (behavioralSummary.activityLevel === 'very_low') {
        insights.push('Low physical activity may be affecting mood');
      }
      if (behavioralSummary.socialInteraction === 'isolated') {
        insights.push('Limited social interaction detected');
      }
      if (behavioralSummary.overallWellbeing < 4) {
        insights.push('Wellbeing indicators suggest additional support may be helpful');
      }
    }

    return insights;
  }

  /**
   * Assess potential risk factors with personalization
   */
  private assessRiskFactors(
    userMessage: string,
    context: ContextualData[],
    behavioralSummary?: BehavioralSummary24h | null,
    userProfile?: PersonalizationContext | null
  ): string[] {
    const risks: string[] = [];

    // Check for crisis language
    const crisisWords = ['hurt', 'harm', 'end', 'die', 'suicide', 'hopeless'];
    if (crisisWords.some(word => userMessage.toLowerCase().includes(word))) {
      risks.push('crisis_language_detected');
    }

    // Personal risk factors based on profile
    if (userProfile) {
      const messageWords = userMessage.toLowerCase();

      // Academic stress indicators for students
      if (userProfile.university && (
        messageWords.includes('failing') ||
        messageWords.includes('dropping out') ||
        messageWords.includes("can't handle")
      )) {
        risks.push('academic_distress_detected');
      }

      // Check against known stressors
      if (userProfile.recentStressors && userProfile.recentStressors.some(stressor => {
        const stressorWords = stressor.toLowerCase().split(' ');
        return stressorWords.some(word => messageWords.includes(word));
      })) {
        risks.push('discussing_known_high_stressor');
      }
    }

    // Check behavioral patterns
    if (behavioralSummary) {
      if (behavioralSummary.socialInteraction === 'isolated' &&
          behavioralSummary.activityLevel === 'very_low') {
        risks.push('social_isolation_with_inactivity');
      }
    }

    // Check context patterns
    const recentNegativeContext = context.filter(c =>
      c.emotionalTone === 'negative' &&
      (Date.now() - c.timestamp) < 24 * 60 * 60 * 1000
    );

    if (recentNegativeContext.length > 3) {
      risks.push('persistent_negative_mood');
    }

    return risks;
  }

  /**
   * Identify supportive elements to highlight with personalization
   */
  private identifySupportiveElements(
    context: ContextualData[],
    behavioralSummary?: BehavioralSummary24h | null,
    userProfile?: PersonalizationContext | null
  ): string[] {
    const supportive: string[] = [];

    // Personal supportive elements
    if (userProfile) {
      if (userProfile.copingStrategies && userProfile.copingStrategies.length > 0) {
        supportive.push('has_established_coping_strategies');
      }

      if (userProfile.goals && userProfile.goals.length > 0) {
        supportive.push('clear_mental_health_goals_defined');
      }

      if (userProfile.university) {
        supportive.push('connected_to_academic_community');
      }

      if (userProfile.major) {
        supportive.push('pursuing_meaningful_education');
      }
    }

    // Behavioral supportive elements
    if (behavioralSummary) {
      if (behavioralSummary.physicalActivity > 60) {
        supportive.push('maintaining_good_activity_levels');
      }
      if (behavioralSummary.socialInteraction === 'active') {
        supportive.push('strong_social_connections');
      }
      if (behavioralSummary.overallWellbeing > 7) {
        supportive.push('positive_wellbeing_indicators');
      }
    }

    const positiveContext = context.filter(c => c.emotionalTone === 'positive');
    if (positiveContext.length > 0) {
      supportive.push('recent_positive_experiences');
    }

    return supportive;
  }

  // Utility methods
  // Old similarity calculation removed - now using UniversalEmbeddingService

  private estimateTokens(data: any[]): number {
    return JSON.stringify(data).length / 4; // Rough estimation
  }

  private calculateConfidence(context: ContextualData[], summary?: BehavioralSummary24h | null): number {
    const contextConfidence = context.length > 0 ?
      context.reduce((sum, c) => sum + (c.relevanceScore || 0), 0) / context.length : 0;
    const dataConfidence = summary?.dataCompleteness || 0;
    return (contextConfidence + dataConfidence) / 2;
  }

  private getRecommendedFocus(
    userMessage: string,
    context: ContextualData[],
    userProfile?: PersonalizationContext | null
  ): string[] {
    const focus: string[] = [];

    // Analyze user message for topics
    const messageWords = userMessage.toLowerCase();

    // Personal focus areas based on profile
    if (userProfile) {
      if (userProfile.goals) {
        userProfile.goals.forEach(goal => {
          const goalWords = goal.toLowerCase().split(' ');
          if (goalWords.some(word => messageWords.includes(word))) {
            focus.push(`goal_related_${goal.replace(/\s+/g, '_').toLowerCase()}`);
          }
        });
      }

      if (userProfile.university && (
        messageWords.includes('exam') ||
        messageWords.includes('study') ||
        messageWords.includes('assignment')
      )) {
        focus.push('academic_stress_management');
      }

      if (userProfile.copingStrategies && messageWords.includes('cope')) {
        focus.push('reinforcing_existing_coping_strategies');
      }
    }

    // General focus areas
    if (messageWords.includes('sleep') || messageWords.includes('tired')) {
      focus.push('sleep_hygiene');
    }
    if (messageWords.includes('anxious') || messageWords.includes('stress')) {
      focus.push('anxiety_management');
    }
    if (messageWords.includes('sad') || messageWords.includes('down')) {
      focus.push('mood_support');
    }

    // Default focus areas
    if (focus.length === 0) {
      if (userProfile && userProfile.university) {
        focus.push('student_wellbeing');
      } else {
        focus.push('general_wellbeing');
      }
    }

    return focus;
  }

  /**
   * Generate personalized greeting based on user profile and context
   */
  private async generatePersonalizedGreeting(userMessage: string): Promise<string | undefined> {
    try {
      const userProfile = await UserProfileService.getPersonalizationContext();
      if (!userProfile) return undefined;

      // Check if this might be first interaction of the day
      const isGreeting = userMessage.toLowerCase().includes('hello') ||
                        userMessage.toLowerCase().includes('hi') ||
                        userMessage.toLowerCase().includes('hey') ||
                        userMessage.length < 20; // Short messages might be greetings

      if (!isGreeting) return undefined;

      const greeting = await UserProfileService.getPersonalizedGreeting();
      return greeting;

    } catch (error) {
      console.error('❌ Error generating personalized greeting:', error);
      return undefined;
    }
  }

  // Storage and utility methods
  private async saveContextualData(): Promise<void> {
    try {
      await AsyncStorage.setItem('trivana_enhanced_rag_context', JSON.stringify(this.contextualData));
    } catch (error) {
      console.error('❌ Failed to save contextual data:', error);
    }
  }

  private async loadContextualData(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('trivana_enhanced_rag_context');
      if (stored) {
        this.contextualData = JSON.parse(stored);
      }
    } catch (error) {
      console.error('❌ Failed to load contextual data:', error);
      this.contextualData = [];
    }
  }

  private async saveBehavioralSummaries(): Promise<void> {
    try {
      const summariesArray = Array.from(this.behavioralSummaries.entries());
      await AsyncStorage.setItem('trivana_behavioral_summaries', JSON.stringify(summariesArray));
    } catch (error) {
      console.error('❌ Failed to save behavioral summaries:', error);
    }
  }

  private async loadBehavioralSummaries(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('trivana_behavioral_summaries');
      if (stored) {
        const summariesArray = JSON.parse(stored);
        this.behavioralSummaries = new Map(summariesArray);
      }
    } catch (error) {
      console.error('❌ Failed to load behavioral summaries:', error);
      this.behavioralSummaries = new Map();
    }
  }

  private async cleanupOldData(): Promise<void> {
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);

    // Clean contextual data
    this.contextualData = this.contextualData.filter(c => c.timestamp > thirtyDaysAgo);

    // Clean behavioral summaries
    const today = new Date();
    const thirtyDaysAgoDate = new Date(today.setDate(today.getDate() - 30))
      .toISOString().slice(0, 10).replace(/-/g, '');

    for (const [date] of this.behavioralSummaries) {
      if (date < thirtyDaysAgoDate) {
        this.behavioralSummaries.delete(date);
      }
    }

    await Promise.all([this.saveContextualData(), this.saveBehavioralSummaries()]);
    console.log('🧹 Cleaned up old RAG data (kept last 30 days)');
  }

  // Helper methods for data analysis
  private extractTags(summary: BehavioralSummary24h): string[] {
    const tags: string[] = [];
    tags.push(`activity_${summary.activityLevel}`);
    tags.push(`social_${summary.socialInteraction}`);
    tags.push(`mood_${summary.moodTrend}`);
    if (summary.overallWellbeing <= 3) tags.push('low_wellbeing');
    if (summary.overallWellbeing >= 8) tags.push('high_wellbeing');
    return tags;
  }

  private extractTextTags(text: string): string[] {
    const tags: string[] = [];
    const words = text.toLowerCase();

    // Emotion tags
    if (words.includes('anxious') || words.includes('worried')) tags.push('anxiety');
    if (words.includes('sad') || words.includes('down')) tags.push('depression');
    if (words.includes('happy') || words.includes('good')) tags.push('positive');
    if (words.includes('tired') || words.includes('sleep')) tags.push('fatigue');

    return tags;
  }

  private inferEmotionalTone(summary: BehavioralSummary24h): 'positive' | 'neutral' | 'negative' {
    if (summary.overallWellbeing >= 7) return 'positive';
    if (summary.overallWellbeing <= 4) return 'negative';
    return 'neutral';
  }

  private inferTextEmotionalTone(text: string): 'positive' | 'neutral' | 'negative' {
    const positiveWords = ['happy', 'good', 'great', 'better', 'excited', 'calm', 'peaceful'];
    const negativeWords = ['sad', 'bad', 'worried', 'anxious', 'stressed', 'tired', 'angry'];

    const words = text.toLowerCase();
    const positiveCount = positiveWords.filter(word => words.includes(word)).length;
    const negativeCount = negativeWords.filter(word => words.includes(word)).length;

    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  private inferUrgency(text: string): 'low' | 'medium' | 'high' {
    const urgentWords = ['help', 'crisis', 'emergency', 'urgent', 'now', 'immediately'];
    const words = text.toLowerCase();

    if (urgentWords.some(word => words.includes(word))) return 'high';
    if (words.includes('stressed') || words.includes('anxious')) return 'medium';
    return 'low';
  }

  private assessUrgency(summary: BehavioralSummary24h): 'low' | 'medium' | 'high' {
    if (summary.overallWellbeing <= 2) return 'high';
    if (summary.overallWellbeing <= 4 && summary.socialInteraction === 'isolated') return 'medium';
    return 'low';
  }

  private identifyStressIndicators(
    activity: ActivityData,
    audio: AudioData,
    calls: CallData
  ): string[] {
    const indicators: string[] = [];

    if (activity.act_still_ep_0 > 600) indicators.push('prolonged_inactivity');
    if (calls.call_in_num_ep_0 + calls.call_out_num_ep_0 > 30) indicators.push('excessive_phone_use');
    if (audio.audio_convo_duration_ep_0 === 0) indicators.push('no_social_interaction');

    return indicators;
  }

  private getBehavioralSummary(date: string): BehavioralSummary24h | null {
    return this.behavioralSummaries.get(date) || null;
  }

  private getYesterday(date: string): string {
    const yesterday = new Date(date.slice(0, 4) + '-' + date.slice(4, 6) + '-' + date.slice(6, 8));
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toISOString().slice(0, 10).replace(/-/g, '');
  }

  /**
   * Format personalized context for LLM prompts
   */
  async formatPersonalizedContextForLLM(ragResponse: RAGContextResponse): Promise<string> {
    const contextParts: string[] = [];

    // Personal profile context
    if (ragResponse.userProfile) {
      const profile = ragResponse.userProfile;
      contextParts.push('PERSONAL PROFILE:');

      if (profile.name) {
        contextParts.push(`Name: ${profile.name}${profile.preferredName && profile.preferredName !== profile.name ? ` (prefers ${profile.preferredName})` : ''}`);
      }

      if (profile.university) {
        contextParts.push(`University: ${profile.university}`);
      }

      if (profile.major) {
        contextParts.push(`Major: ${profile.major}`);
      }

      if (profile.year) {
        contextParts.push(`Academic Year: ${profile.year}`);
      }

      if (profile.goals && profile.goals.length > 0) {
        contextParts.push(`Mental Health Goals: ${profile.goals.join(', ')}`);
      }

      if (profile.communicationStyle) {
        contextParts.push(`Communication Style: ${profile.communicationStyle}`);
      }

      if (profile.recentStressors && profile.recentStressors.length > 0) {
        contextParts.push(`Known Stressors: ${profile.recentStressors.join(', ')}`);
      }

      if (profile.copingStrategies && profile.copingStrategies.length > 0) {
        contextParts.push(`Established Coping Strategies: ${profile.copingStrategies.join(', ')}`);
      }

      contextParts.push(''); // Empty line
    }

    // Behavioral data context
    if (ragResponse.behavioralSummary) {
      const summary = ragResponse.behavioralSummary;
      contextParts.push('TODAY\'S BEHAVIORAL DATA:');
      contextParts.push(`Activity Level: ${summary.activityLevel.replace('_', ' ')}`);
      contextParts.push(`Social Interaction: ${summary.socialInteraction}`);
      contextParts.push(`Overall Wellbeing: ${summary.overallWellbeing}/10`);

      if (summary.keyInsights.length > 0) {
        contextParts.push(`Key Insights: ${summary.keyInsights.join(', ')}`);
      }

      contextParts.push(''); // Empty line
    }

    // Recent contextual data
    if (ragResponse.personalContext.length > 0) {
      contextParts.push('RECENT PERSONAL DATA:');
      ragResponse.personalContext.forEach((context, index) => {
        const date = new Date(context.timestamp).toLocaleDateString();
        contextParts.push(`${index + 1}. [${context.type}] ${date}: ${context.content}`);
      });
      contextParts.push(''); // Empty line
    }

    // Insights and recommendations
    if (ragResponse.contextualInsights.length > 0) {
      contextParts.push('CONTEXTUAL INSIGHTS:');
      ragResponse.contextualInsights.forEach(insight => {
        contextParts.push(`- ${insight}`);
      });
      contextParts.push(''); // Empty line
    }

    // Risk factors (for internal awareness)
    if (ragResponse.riskFactors.length > 0) {
      contextParts.push('RISK FACTORS TO MONITOR:');
      ragResponse.riskFactors.forEach(risk => {
        contextParts.push(`- ${risk.replace('_', ' ')}`);
      });
      contextParts.push(''); // Empty line
    }

    // Supportive elements to reinforce
    if (ragResponse.supportiveElements.length > 0) {
      contextParts.push('SUPPORTIVE ELEMENTS TO REINFORCE:');
      ragResponse.supportiveElements.forEach(element => {
        contextParts.push(`- ${element.replace('_', ' ')}`);
      });
      contextParts.push(''); // Empty line
    }

    // Recommended focus areas
    if (ragResponse.recommendedFocus.length > 0) {
      contextParts.push('RECOMMENDED FOCUS AREAS:');
      ragResponse.recommendedFocus.forEach(focus => {
        contextParts.push(`- ${focus.replace('_', ' ')}`);
      });
      contextParts.push(''); // Empty line
    }

    return contextParts.join('\n');
  }

  // Public API methods
  async addJournalEntry(entry: string): Promise<void> {
    await this.addUserContext(entry, 'journal');
  }

  async addMoodEntry(moodText: string, moodScore?: number): Promise<void> {
    await this.addUserContext(moodText, 'mood_entry', {
      urgency: moodScore && moodScore <= 3 ? 'high' : 'low'
    });
  }

  async addChatHistory(userMessage: string, aiResponse: string): Promise<void> {
    await this.addUserContext(`User: ${userMessage}`, 'chat_history');
    await this.addUserContext(`AI: ${aiResponse}`, 'chat_history');
  }

  async clearAllData(): Promise<void> {
    this.contextualData = [];
    this.behavioralSummaries.clear();

    try {
      await AsyncStorage.multiRemove([
        'trivana_enhanced_rag_context',
        'trivana_behavioral_summaries'
      ]);
      console.log('🗑️ Cleared all Enhanced RAG data');
    } catch (error) {
      console.error('❌ Failed to clear Enhanced RAG data:', error);
    }
  }

  getStats() {
    const vocabStats = UniversalEmbeddingService.getVocabularyStats();

    return {
      contextualDataCount: this.contextualData.length,
      behavioralSummariesCount: this.behavioralSummaries.size,
      dataByType: this.contextualData.reduce((acc, c) => {
        acc[c.type] = (acc[c.type] || 0) + 1;
        return acc;
      }, {} as { [key: string]: number }),
      universalVocabularySize: vocabStats.totalWords,
      documentsProcessed: vocabStats.totalDocuments,
      averageEmbeddingConfidence: this.contextualData.length > 0 ?
        this.contextualData.reduce((sum, c) => sum + c.embedding.confidence, 0) / this.contextualData.length : 0,
      averageWellbeing: Array.from(this.behavioralSummaries.values())
        .reduce((sum, s) => sum + s.overallWellbeing, 0) / this.behavioralSummaries.size || 0,
      embeddingMethods: this.contextualData.reduce((acc, c) => {
        acc[c.embedding.method] = (acc[c.embedding.method] || 0) + 1;
        return acc;
      }, {} as { [key: string]: number })
    };
  }
}

export default EnhancedLocalRAGService.getInstance();
export {
  EnhancedLocalRAGService,
  ContextualData,
  BehavioralSummary24h,
  RAGContextResponse
};