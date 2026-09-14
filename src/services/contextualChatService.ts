/**
 * @deprecated DEAD CODE — Not imported by RAGChatScreen. Superseded by
 * DataContextBuilder + HybridChatService pipeline. Also contains bugs:
 * - Calls personalizedChatService.generateResponse() which doesn't exist
 * - Depends on enhancedLocalRAGService (also dead code)
 * Safe to delete once confirmed no other module imports it.
 *
 * Original description:
 * Contextual Chat Service
 * Integrates Enhanced RAG with existing chat services for HIPAA-compliant personalized responses
 * Optimized for small models with intelligent context compression
 */

import EnhancedLocalRAGService, { RAGContextResponse } from './enhancedLocalRAGService';
import personalizedChatService from './personalizedChatService';
import HybridChatService from './hybridChatService';
import {
  ActivityData,
  AudioData,
  CallData,
  LocationDurationData,
  BasicData
} from './mentalHealthDataCollector';

interface ContextualChatOptions {
  useRAG?: boolean;
  maxContextTokens?: number;
  temperature?: number;
  enableStreaming?: boolean;
  prioritizeRecent?: boolean;
  onToken?: (token: { token: string; text: string }) => void;
  onContextUpdate?: (context: RAGContextResponse) => void;
}

interface ContextualChatResponse {
  message: string;
  source: 'hybrid' | 'personalized' | 'rag-enhanced';
  contextUsed: boolean;
  contextSummary?: {
    behavioralInsights: string[];
    personalizedElements: string[];
    riskFactors: string[];
    supportiveFactors: string[];
    confidenceScore: number;
  };
  recommendations?: string[];
  urgencyLevel?: 'low' | 'medium' | 'high';
}

class ContextualChatService {
  private static instance: ContextualChatService;
  private ragService = EnhancedLocalRAGService;
  private isInitialized = false;

  // Context compression settings for small models
  private static readonly DEFAULT_MAX_CONTEXT_TOKENS = 300;
  private static readonly CONTEXT_PRIORITY_WEIGHTS = {
    recent: 1.5,        // Recent data is more important
    high_urgency: 2.0,  // Urgent items get priority
    mood_entries: 1.3,  // Mood data is valuable
    behavioral: 1.2     // Behavioral patterns matter
  };

  static getInstance(): ContextualChatService {
    if (!ContextualChatService.instance) {
      ContextualChatService.instance = new ContextualChatService();
    }
    return ContextualChatService.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      await this.ragService.initialize();
      this.isInitialized = true;
      console.log('🤖 Contextual Chat Service initialized with RAG support');
    } catch (error) {
      console.error('❌ Failed to initialize Contextual Chat Service:', error);
      this.isInitialized = false;
    }
  }

  /**
   * Main chat method with contextual awareness
   */
  async generateResponse(
    userMessage: string,
    options: ContextualChatOptions = {}
  ): Promise<ContextualChatResponse> {
    if (!this.isInitialized) await this.initialize();

    const {
      useRAG = true,
      maxContextTokens = ContextualChatService.DEFAULT_MAX_CONTEXT_TOKENS,
      temperature = 0.7,
      enableStreaming = false,
      prioritizeRecent = true,
      onToken,
      onContextUpdate
    } = options;

    try {
      let contextualResponse: ContextualChatResponse;

      if (useRAG && this.isInitialized) {
        // Get relevant context from RAG
        const ragContext = await this.ragService.getRelevantContext(userMessage, maxContextTokens);

        // Notify about context if callback provided
        if (onContextUpdate) {
          onContextUpdate(ragContext);
        }

        // Build context-aware prompt
        const contextualPrompt = this.buildContextualPrompt(userMessage, ragContext);

        // Use appropriate chat service based on context complexity
        let responseText: string;

        if (ragContext.confidenceScore > 0.5 && ragContext.personalContext.length > 0) {
          // High confidence context - use personalized service
          console.log('🎯 Using personalized chat with RAG context');
          responseText = await personalizedChatService.generateResponse(
            contextualPrompt,
            {
              includePersonalization: true,
              maxTokens: 200,
              temperature,
              enableStreaming,
              onToken
            }
          );
        } else {
          // Lower confidence - use hybrid service
          console.log('🔄 Using hybrid chat service');
          responseText = await HybridChatService.generateResponse(
            contextualPrompt,
            {
              maxTokens: 200,
              temperature,
              enableStreaming,
              onToken
            }
          );
        }

        // Process and enhance response
        contextualResponse = this.createContextualResponse(
          responseText,
          ragContext,
          'rag-enhanced'
        );

      } else {
        // Fallback to non-contextual response
        console.log('💬 Using standard chat (RAG disabled or unavailable)');
        const responseText = await HybridChatService.generateResponse(
          userMessage,
          { maxTokens: 150, temperature, enableStreaming, onToken }
        );

        contextualResponse = {
          message: responseText,
          source: 'hybrid',
          contextUsed: false,
          urgencyLevel: 'low'
        };
      }

      // Store chat interaction in RAG for future context
      if (this.isInitialized) {
        await this.ragService.addChatHistory(userMessage, contextualResponse.message);
      }

      return contextualResponse;

    } catch (error) {
      console.error('❌ Error in contextual chat generation:', error);

      // Fallback to basic chat
      const fallbackResponse = await HybridChatService.generateResponse(
        userMessage,
        { maxTokens: 150, temperature: 0.7 }
      );

      return {
        message: fallbackResponse,
        source: 'hybrid',
        contextUsed: false,
        urgencyLevel: 'low'
      };
    }
  }

  /**
   * Process new behavioral data and update RAG context
   */
  async updateBehavioralContext(
    basicData: BasicData,
    activityData: ActivityData,
    audioData: AudioData,
    callData: CallData,
    locationData: LocationDurationData
  ): Promise<void> {
    if (!this.isInitialized) await this.initialize();

    try {
      await this.ragService.processBehavioralData(
        basicData,
        activityData,
        audioData,
        callData,
        locationData
      );

      console.log('📊 Updated behavioral context for date:', basicData.day);
    } catch (error) {
      console.error('❌ Failed to update behavioral context:', error);
    }
  }

  /**
   * Add mood or journal entry to context
   */
  async addPersonalContext(
    content: string,
    type: 'mood' | 'journal',
    metadata?: { moodScore?: number; urgency?: 'low' | 'medium' | 'high' }
  ): Promise<void> {
    if (!this.isInitialized) await this.initialize();

    try {
      if (type === 'mood') {
        await this.ragService.addMoodEntry(content, metadata?.moodScore);
      } else {
        await this.ragService.addJournalEntry(content);
      }

      console.log('📝 Added', type, 'context to RAG');
    } catch (error) {
      console.error('❌ Failed to add personal context:', error);
    }
  }

  /**
   * Build context-aware prompt for the model
   */
  private buildContextualPrompt(
    userMessage: string,
    ragContext: RAGContextResponse
  ): string {
    const { personalContext, behavioralSummary, contextualInsights, riskFactors, supportiveElements } = ragContext;

    let prompt = '';

    // Add behavioral summary if available
    if (behavioralSummary) {
      prompt += `Recent behavioral context: User's activity level has been ${behavioralSummary.activityLevel.replace('_', ' ')}, `;
      prompt += `with ${behavioralSummary.socialInteraction} social interaction and overall wellbeing of ${behavioralSummary.overallWellbeing}/10. `;

      if (behavioralSummary.keyInsights.length > 0) {
        prompt += `Key insights: ${behavioralSummary.keyInsights.slice(0, 2).join(', ')}. `;
      }
    }

    // Add most relevant personal context (compressed)
    if (personalContext.length > 0) {
      const contextSummary = personalContext
        .slice(0, 3) // Limit to top 3 most relevant
        .map(c => `${c.type}: ${c.content.substring(0, 100)}`)
        .join('; ');
      prompt += `Relevant user context: ${contextSummary}. `;
    }

    // Add insights
    if (contextualInsights.length > 0) {
      prompt += `Contextual insights: ${contextualInsights.slice(0, 2).join(', ')}. `;
    }

    // Add risk factors (important for safety)
    if (riskFactors.length > 0) {
      prompt += `Important considerations: ${riskFactors.join(', ')}. `;
    }

    // Add supportive elements
    if (supportiveElements.length > 0) {
      prompt += `Positive factors to acknowledge: ${supportiveElements.join(', ')}. `;
    }

    // Add the user's actual message
    prompt += `\n\nUser message: ${userMessage}\n\n`;

    // Add guidance for the AI
    prompt += `Respond as Vana, a compassionate mental health support assistant. `;
    prompt += `Use the provided context to give a personalized, empathetic response. `;
    prompt += `Focus on being supportive and understanding. Keep response under 150 words.`;

    // Log prompt for debugging (only in development)
    if (__DEV__) {
      console.log('🔍 Contextual prompt length:', prompt.length, 'characters');
    }

    return prompt;
  }

  /**
   * Create enhanced response object with context analysis
   */
  private createContextualResponse(
    responseText: string,
    ragContext: RAGContextResponse,
    source: ContextualChatResponse['source']
  ): ContextualChatResponse {
    const { behavioralSummary, contextualInsights, riskFactors, supportiveElements, confidenceScore } = ragContext;

    // Determine urgency level
    let urgencyLevel: 'low' | 'medium' | 'high' = 'low';
    if (riskFactors.some(risk => risk.includes('crisis'))) {
      urgencyLevel = 'high';
    } else if (riskFactors.length > 0 || (behavioralSummary?.overallWellbeing || 5) < 4) {
      urgencyLevel = 'medium';
    }

    // Generate recommendations based on context
    const recommendations = this.generateRecommendations(ragContext);

    return {
      message: responseText,
      source,
      contextUsed: true,
      contextSummary: {
        behavioralInsights: contextualInsights,
        personalizedElements: ragContext.personalContext.map(c => c.type),
        riskFactors,
        supportiveFactors: supportiveElements,
        confidenceScore
      },
      recommendations,
      urgencyLevel
    };
  }

  /**
   * Generate personalized recommendations based on context
   */
  private generateRecommendations(ragContext: RAGContextResponse): string[] {
    const recommendations: string[] = [];
    const { behavioralSummary, riskFactors, supportiveElements } = ragContext;

    // Activity-based recommendations
    if (behavioralSummary) {
      if (behavioralSummary.activityLevel === 'very_low') {
        recommendations.push('Consider taking a short walk or doing light stretching');
      }

      if (behavioralSummary.socialInteraction === 'isolated') {
        recommendations.push('Reaching out to a friend or family member might help');
      }

      if (behavioralSummary.overallWellbeing < 5) {
        recommendations.push('Consider practicing mindfulness or journaling');
      }
    }

    // Risk-based recommendations
    if (riskFactors.includes('persistent_negative_mood')) {
      recommendations.push('Consider speaking with a mental health professional');
    }

    // Supportive reinforcement
    if (supportiveElements.includes('maintaining_good_activity_levels')) {
      recommendations.push('Keep up the great work with staying active!');
    }

    return recommendations.slice(0, 2); // Limit to top 2 recommendations
  }

  /**
   * Get current RAG statistics and health
   */
  async getRAGStats(): Promise<any> {
    if (!this.isInitialized) return null;
    return this.ragService.getStats();
  }

  /**
   * Clear all contextual data (for privacy)
   */
  async clearAllContextualData(): Promise<void> {
    if (!this.isInitialized) return;
    await this.ragService.clearAllData();
    console.log('🗑️ Cleared all contextual chat data');
  }

  /**
   * Check if crisis intervention is needed based on context
   */
  async assessCrisisRisk(userMessage: string): Promise<{
    riskLevel: 'low' | 'medium' | 'high' | 'crisis';
    factors: string[];
    recommendedAction: string;
  }> {
    if (!this.isInitialized) {
      return {
        riskLevel: 'low',
        factors: [],
        recommendedAction: 'Continue normal conversation'
      };
    }

    try {
      const ragContext = await this.ragService.getRelevantContext(userMessage, 100);
      const crisisWords = ['hurt', 'harm', 'suicide', 'kill', 'end it all', 'die', 'death'];

      const messageHasCrisisWords = crisisWords.some(word =>
        userMessage.toLowerCase().includes(word)
      );

      let riskLevel: 'low' | 'medium' | 'high' | 'crisis' = 'low';
      const factors: string[] = [];

      // Check message content
      if (messageHasCrisisWords) {
        riskLevel = 'crisis';
        factors.push('crisis_language_detected');
      }

      // Check RAG context
      if (ragContext.riskFactors.length > 0) {
        factors.push(...ragContext.riskFactors);

        if (ragContext.riskFactors.includes('crisis_language_detected')) {
          riskLevel = 'crisis';
        } else if (ragContext.riskFactors.length > 2) {
          riskLevel = 'high';
        } else if (ragContext.riskFactors.length > 0) {
          riskLevel = 'medium';
        }
      }

      // Check behavioral context
      if (ragContext.behavioralSummary?.overallWellbeing && ragContext.behavioralSummary.overallWellbeing <= 2) {
        if (riskLevel === 'low') riskLevel = 'medium';
        factors.push('very_low_wellbeing');
      }

      // Determine recommended action
      let recommendedAction = 'Continue normal conversation';
      if (riskLevel === 'crisis') {
        recommendedAction = 'Immediate crisis intervention - provide emergency contacts';
      } else if (riskLevel === 'high') {
        recommendedAction = 'Suggest professional support and provide resources';
      } else if (riskLevel === 'medium') {
        recommendedAction = 'Provide enhanced support and monitor closely';
      }

      return { riskLevel, factors, recommendedAction };

    } catch (error) {
      console.error('❌ Error assessing crisis risk:', error);
      return {
        riskLevel: 'low',
        factors: ['assessment_error'],
        recommendedAction: 'Continue normal conversation with caution'
      };
    }
  }
}

export default ContextualChatService.getInstance();
export { ContextualChatService, ContextualChatOptions, ContextualChatResponse };