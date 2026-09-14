/**
 * @deprecated DEAD CODE — Not imported by RAGChatScreen. Superseded by
 * DataContextBuilder which builds personalized context directly.
 * Also contains a bug: getServiceStatus() calls hybridChatService.getServiceStatus()
 * which doesn't exist.
 * Safe to delete once confirmed no other module imports it.
 *
 * Original description:
 * Personalized Chat Service
 * Enhances chat responses with user's Phase 1 behavioral data
 */

import HybridChatService from './hybridChatService';
import AsyncStorage from '@react-native-async-storage/async-storage';

// User interface from AuthContext
interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  birthDate?: string;
  gender?: string;
  age?: number;
  institutionType?: string;
  institutionName?: string;
  major?: string;
  currentYear?: string;
  primaryConcerns?: string[];
  address?: {
    city?: string;
    state?: string;
    country?: string;
  };
  stressAssessment?: any;
}

interface PersonalizedChatOptions {
  includePersonalization?: boolean;
  maxTokens?: number;
  temperature?: number;
  enableStreaming?: boolean;
  onToken?: (token: { token: string; text: string }) => void;
}

interface PersonalizedChatMessage {
  id: string;
  content: string;
  sender: 'user' | 'vana';
  timestamp: Date;
  type: 'text' | 'suggestion';
  source: string;
  personalizationUsed?: boolean;
  personalizedInsights?: string[];
}

class PersonalizedChatService {
  private static instance: PersonalizedChatService;
  private hybridChatService = HybridChatService;
  private currentUserId: string | null = null;
  private currentUserProfile: User | null = null;
  
  // Debug flag - set to true to show prompts and responses for professor demo
  private static DEBUG_SHOW_PROMPTS = false;
  
  // Token optimization settings
  private static MAX_CONTEXT_TOKENS = 800; // Limit context to 800 tokens
  private static ENABLE_SMART_CACHING = true;
  private smartCache = new Map<string, { response: string; timestamp: number; contextHash: string }>();

  static getInstance(): PersonalizedChatService {
    if (!PersonalizedChatService.instance) {
      PersonalizedChatService.instance = new PersonalizedChatService();
    }
    return PersonalizedChatService.instance;
  }

  // Enable/disable prompt logging for professor demonstration
  static enablePromptLogging(enabled: boolean = true): void {
    PersonalizedChatService.DEBUG_SHOW_PROMPTS = enabled;
    console.log(`🎓 Prompt logging ${enabled ? 'ENABLED' : 'DISABLED'} for professor demonstration`);
  }

  /**
   * Set current user for personalization
   */
  async setCurrentUser(userId: string, userProfile?: User): Promise<void> {
    this.currentUserId = userId;
    this.currentUserProfile = userProfile;
    console.log('🎯 Set current user for personalization:', userId, userProfile?.firstName || 'Unknown');
    
    // If no user profile provided, try to load from AsyncStorage
    if (!userProfile) {
      try {
        const storedUser = await AsyncStorage.getItem('user');
        if (storedUser) {
          this.currentUserProfile = JSON.parse(storedUser);
          console.log('💾 Loaded user profile from storage:', this.currentUserProfile?.firstName);
        }
      } catch (error) {
        console.warn('Failed to load user profile from storage:', error);
      }
    }
  }

  /**
   * Generate personalized response using Phase 1 data
   */
  async generatePersonalizedResponse(
    userMessage: string, 
    options: PersonalizedChatOptions = {}
  ): Promise<PersonalizedChatMessage> {
    const {
      includePersonalization = true,
      maxTokens = 512,
      temperature = 0.7,
      enableStreaming = false,
      onToken = null
    } = options;

    try {
      let personalizedPrompt = userMessage;
      let personalizedInsights: string[] = [];

      // Add basic personalization context if user is available
      if (includePersonalization && this.currentUserProfile) {
        const userName = this.currentUserProfile.firstName || 'there';
        personalizedPrompt = `
Context: You are Vana, a compassionate AI mental health companion for ${userName}, a college student.
Respond with empathy and provide helpful, supportive guidance.

User: "${userMessage}"

Vana's response:`;

        personalizedInsights = [`Personalized response for ${userName}`];
        console.log('🎯 Using personalized context for', userName);
      } else {
        personalizedPrompt = `
Context: You are Vana, a compassionate AI mental health companion for college students.
Respond with empathy and provide helpful, supportive guidance.

User: "${userMessage}"

Vana's response:`;
        
        personalizedInsights = ['Standard response - no personalization data'];
      }

      // Log the full personalized prompt being sent to the model (for professor demo)
      if (PersonalizedChatService.DEBUG_SHOW_PROMPTS) {
        console.log('🎯 FULL PERSONALIZED PROMPT SENT TO MODEL:');
        console.log('================================================');
        console.log(personalizedPrompt);
        console.log('================================================');
      }

      // Generate response using hybrid chat service with streaming support
      const response = await this.hybridChatService.generateResponse(personalizedPrompt, {
        maxTokens,
        temperature,
        enableStreaming,
        onToken,
        preferLocalModel: true, // Prefer but don't force local model
      });

      // Log the full response received from the model (for professor demo)
      if (PersonalizedChatService.DEBUG_SHOW_PROMPTS) {
        console.log('🤖 FULL MODEL RESPONSE RECEIVED:');
        console.log('================================================');
        console.log('Response object:', JSON.stringify(response, null, 2));
        console.log('Response content:', response.content || response.text || response);
        console.log('Response source:', response.source);
        console.log('Response type:', response.type);
        console.log('================================================');
      }

      // Create personalized message
      const personalizedMessage: PersonalizedChatMessage = {
        id: response.id || `msg_${Date.now()}`,
        content: response.content || response.text || response,
        sender: 'vana',
        timestamp: response.timestamp || new Date(),
        type: response.type || 'text',
        source: response.source + '_personalized',
        personalizationUsed: !!this.currentUserProfile,
        personalizedInsights
      };

      console.log('✅ Personalized response generated using model-based approach');

      return personalizedMessage;

    } catch (error) {
      console.error('❌ Error generating personalized response:', error);
      
      // Fallback to standard response
      const fallbackResponse = await this.hybridChatService.generateResponse(userMessage, {
        maxTokens,
        temperature,
        preferLocalModel: false, // Use pattern-based for fallback
      });

      return {
        id: fallbackResponse.id || `fallback_${Date.now()}`,
        content: fallbackResponse.content || fallbackResponse.text || fallbackResponse,
        sender: 'vana',
        timestamp: fallbackResponse.timestamp || new Date(),
        type: fallbackResponse.type || 'text',
        source: 'fallback_personalized',
        personalizationUsed: false,
        personalizedInsights: ['Error: Used fallback response']
      };
    }
  }

  /**
   * Generate response with streaming support
   */
  async generateStreamingResponse(
    userMessage: string,
    onToken: (token: { token: string; text: string }) => void,
    options: PersonalizedChatOptions = {}
  ): Promise<PersonalizedChatMessage> {
    return this.generatePersonalizedResponse(userMessage, {
      ...options,
      enableStreaming: true,
      onToken
    });
  }

  /**
   * Get service status with personalization info
   */
  async getServiceStatus() {
    const baseStatus = await this.hybridChatService.getServiceStatus();
    
    return {
      ...baseStatus,
      personalization: {
        userId: this.currentUserId,
        userProfile: !!this.currentUserProfile,
        userName: this.currentUserProfile?.firstName || null,
        smartCacheSize: this.smartCache.size,
        optimizationEnabled: PersonalizedChatService.ENABLE_SMART_CACHING
      }
    };
  }

  /**
   * Enable/disable token optimizations
   */
  static enableTokenOptimization(enabled: boolean = true): void {
    PersonalizedChatService.ENABLE_SMART_CACHING = enabled;
    console.log(`⚡ Token optimization ${enabled ? 'ENABLED' : 'DISABLED'}`);
  }
  
  /**
   * Clear all caches for testing
   */
  clearAllCaches(): void {
    this.smartCache.clear();
    console.log('🧹 All caches cleared');
  }
}

export default PersonalizedChatService.getInstance();
export { PersonalizedChatService, PersonalizedChatMessage, PersonalizedChatOptions };