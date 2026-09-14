/**
 * Local RAG Service for HIPAA-compliant personalized responses
 * All data stays on device, uses local vector embeddings
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Phase1DataService from './phase1DataService';

// Vector embedding interface (simplified for local use)
interface LocalEmbedding {
  id: string;
  text: string;
  embedding: number[]; // Simple word frequency vectors
  type: 'user_profile' | 'activity' | 'mood' | 'journal' | 'chat_history';
  timestamp: number;
  relevanceScore?: number;
}

// User context summary (compressed)
interface UserContextSummary {
  age?: number;
  concerns: string[];
  recentMood: 'low' | 'okay' | 'good' | 'great';
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active';
  sleepPattern: 'good' | 'poor' | 'irregular';
  stressLevel: 'low' | 'medium' | 'high';
  lastUpdate: number;
}

// Local RAG query response
interface RAGResponse {
  relevantContext: string[];
  userSummary: UserContextSummary;
  confidenceScore: number;
  tokensUsed: number;
}

class LocalRAGService {
  private static instance: LocalRAGService;
  private embeddings: LocalEmbedding[] = [];
  private userSummary: UserContextSummary | null = null;
  private initialized = false;

  // Simple vocabulary for text vectorization (keep it small)
  private vocabulary = [
    'anxious', 'stressed', 'tired', 'happy', 'sad', 'angry', 'calm', 'worried',
    'sleep', 'exercise', 'study', 'social', 'walking', 'running', 'sitting',
    'good', 'bad', 'better', 'worse', 'help', 'support', 'therapy', 'cope',
    'meditation', 'journal', 'mood', 'feeling', 'emotion', 'mental', 'health'
  ];

  static getInstance(): LocalRAGService {
    if (!LocalRAGService.instance) {
      LocalRAGService.instance = new LocalRAGService();
    }
    return LocalRAGService.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await this.loadStoredEmbeddings();
      await this.loadUserSummary();
      this.initialized = true;
      console.log('🧠 LocalRAGService initialized with', this.embeddings.length, 'embeddings');
    } catch (error) {
      console.error('❌ Failed to initialize LocalRAGService:', error);
      this.initialized = true; // Continue without stored data
    }
  }

  // Create simple word frequency embeddings (no external API needed)
  private createEmbedding(text: string): number[] {
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2);

    const embedding = new Array(this.vocabulary.length).fill(0);

    words.forEach(word => {
      const index = this.vocabulary.indexOf(word);
      if (index >= 0) {
        embedding[index] += 1;
      }
    });

    // Normalize the vector
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      return embedding.map(val => val / magnitude);
    }

    return embedding;
  }

  // Calculate cosine similarity between embeddings
  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;

    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));

    if (magnitudeA === 0 || magnitudeB === 0) return 0;
    return dotProduct / (magnitudeA * magnitudeB);
  }

  // Add user data to local embeddings
  async addUserData(text: string, type: LocalEmbedding['type']): Promise<void> {
    if (!this.initialized) await this.initialize();

    const embedding: LocalEmbedding = {
      id: `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      text: text.substring(0, 500), // Limit text size
      embedding: this.createEmbedding(text),
      type,
      timestamp: Date.now()
    };

    this.embeddings.push(embedding);

    // Keep only recent embeddings (last 50 per type)
    this.pruneEmbeddings();

    // Save to storage
    await this.saveEmbeddings();
    console.log('📝 Added', type, 'embedding:', text.substring(0, 50) + '...');
  }

  // Update user summary from various data sources
  async updateUserSummary(): Promise<void> {
    if (!this.initialized) await this.initialize();

    try {
      // Initialize Phase1DataService if not already initialized
      if (!Phase1DataService.isInitialized()) {
        await Phase1DataService.initialize();
      }

      // Get recent activity data
      const activityData = await Phase1DataService.getCurrentActivityDurations();

      // Get recent mood data (from journal/chat)
      const recentMoodEmbeddings = this.embeddings
        .filter(e => e.type === 'mood' && Date.now() - e.timestamp < 7 * 24 * 60 * 60 * 1000)
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 5);

      // Calculate activity level
      const totalActivity = activityData.act_walking_ep_0 + activityData.act_running_ep_0 + activityData.act_on_bike_ep_0;
      let activityLevel: UserContextSummary['activityLevel'] = 'sedentary';
      if (totalActivity > 120) activityLevel = 'active';
      else if (totalActivity > 60) activityLevel = 'moderate';
      else if (totalActivity > 30) activityLevel = 'light';

      // Estimate mood from recent embeddings
      let recentMood: UserContextSummary['recentMood'] = 'okay';
      if (recentMoodEmbeddings.length > 0) {
        const moodWords = recentMoodEmbeddings.map(e => e.text.toLowerCase());
        const positiveWords = ['good', 'happy', 'great', 'better', 'calm'];
        const negativeWords = ['bad', 'sad', 'anxious', 'stressed', 'worried', 'tired'];

        const positiveCount = moodWords.reduce((count, text) =>
          count + positiveWords.filter(word => text.includes(word)).length, 0);
        const negativeCount = moodWords.reduce((count, text) =>
          count + negativeWords.filter(word => text.includes(word)).length, 0);

        if (positiveCount > negativeCount * 1.5) recentMood = 'good';
        else if (negativeCount > positiveCount * 1.5) recentMood = 'low';
      }

      this.userSummary = {
        concerns: this.extractTopConcerns(),
        recentMood,
        activityLevel,
        sleepPattern: 'good', // Default - would need sleep tracking
        stressLevel: recentMood === 'low' ? 'high' : recentMood === 'good' ? 'low' : 'medium',
        lastUpdate: Date.now()
      };

      await this.saveUserSummary();
      console.log('📊 Updated user summary:', this.userSummary);
    } catch (error) {
      console.error('❌ Failed to update user summary:', error);
    }
  }

  // Extract top concerns from user data
  private extractTopConcerns(): string[] {
    const concerns: { [key: string]: number } = {};
    const concernKeywords = {
      'anxiety': ['anxious', 'anxiety', 'worried', 'panic', 'nervous'],
      'depression': ['sad', 'depressed', 'down', 'hopeless', 'empty'],
      'stress': ['stressed', 'pressure', 'overwhelmed', 'tense'],
      'sleep': ['tired', 'exhausted', 'insomnia', 'sleep'],
      'social': ['lonely', 'isolated', 'social', 'friends']
    };

    this.embeddings.forEach(embedding => {
      const text = embedding.text.toLowerCase();
      Object.entries(concernKeywords).forEach(([concern, keywords]) => {
        const matches = keywords.filter(keyword => text.includes(keyword)).length;
        if (matches > 0) {
          concerns[concern] = (concerns[concern] || 0) + matches;
        }
      });
    });

    return Object.entries(concerns)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([concern]) => concern);
  }

  // Query RAG for relevant context
  async queryRAG(userMessage: string, maxTokens: number = 200): Promise<RAGResponse> {
    if (!this.initialized) await this.initialize();

    const queryEmbedding = this.createEmbedding(userMessage);

    // Find most relevant embeddings
    const relevantEmbeddings = this.embeddings
      .map(embedding => ({
        ...embedding,
        relevanceScore: this.cosineSimilarity(queryEmbedding, embedding.embedding)
      }))
      .filter(e => e.relevanceScore > 0.1) // Only include somewhat relevant
      .sort((a, b) => b.relevanceScore! - a.relevanceScore!)
      .slice(0, 5); // Top 5 most relevant

    // Build context within token limit
    const relevantContext: string[] = [];
    let tokenCount = 0;

    for (const embedding of relevantEmbeddings) {
      const contextText = `${embedding.type}: ${embedding.text}`;
      const contextTokens = Math.ceil(contextText.length / 4); // Rough token estimation

      if (tokenCount + contextTokens <= maxTokens) {
        relevantContext.push(contextText);
        tokenCount += contextTokens;
      } else {
        break;
      }
    }

    // Update user summary if needed (every hour)
    if (!this.userSummary || Date.now() - this.userSummary.lastUpdate > 60 * 60 * 1000) {
      await this.updateUserSummary();
    }

    return {
      relevantContext,
      userSummary: this.userSummary || this.getDefaultSummary(),
      confidenceScore: relevantEmbeddings.length > 0 ?
        relevantEmbeddings.reduce((sum, e) => sum + e.relevanceScore!, 0) / relevantEmbeddings.length : 0,
      tokensUsed: tokenCount
    };
  }

  // Get default user summary
  private getDefaultSummary(): UserContextSummary {
    return {
      concerns: ['general wellness'],
      recentMood: 'okay',
      activityLevel: 'light',
      sleepPattern: 'good',
      stressLevel: 'medium',
      lastUpdate: Date.now()
    };
  }

  // Prune old embeddings to keep storage manageable
  private pruneEmbeddings(): void {
    const maxPerType = 50;
    const typeGroups = new Map<string, LocalEmbedding[]>();

    // Group by type
    this.embeddings.forEach(embedding => {
      const group = typeGroups.get(embedding.type) || [];
      group.push(embedding);
      typeGroups.set(embedding.type, group);
    });

    // Keep only recent ones per type
    this.embeddings = [];
    typeGroups.forEach((group, type) => {
      const recent = group
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, maxPerType);
      this.embeddings.push(...recent);
    });

    console.log('🧹 Pruned embeddings, kept', this.embeddings.length, 'total');
  }

  // Storage operations
  private async saveEmbeddings(): Promise<void> {
    try {
      await AsyncStorage.setItem('trivana_rag_embeddings', JSON.stringify(this.embeddings));
    } catch (error) {
      console.error('❌ Failed to save embeddings:', error);
    }
  }

  private async loadStoredEmbeddings(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('trivana_rag_embeddings');
      if (stored) {
        this.embeddings = JSON.parse(stored);
      }
    } catch (error) {
      console.error('❌ Failed to load embeddings:', error);
      this.embeddings = [];
    }
  }

  private async saveUserSummary(): Promise<void> {
    try {
      if (this.userSummary) {
        await AsyncStorage.setItem('trivana_user_summary', JSON.stringify(this.userSummary));
      }
    } catch (error) {
      console.error('❌ Failed to save user summary:', error);
    }
  }

  private async loadUserSummary(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('trivana_user_summary');
      if (stored) {
        this.userSummary = JSON.parse(stored);
      }
    } catch (error) {
      console.error('❌ Failed to load user summary:', error);
    }
  }

  // Add journal entry to RAG
  async addJournalEntry(entry: string): Promise<void> {
    await this.addUserData(entry, 'journal');
  }

  // Add mood data to RAG
  async addMoodData(moodText: string): Promise<void> {
    await this.addUserData(moodText, 'mood');
  }

  // Add chat history to RAG
  async addChatHistory(userMessage: string, aiResponse: string): Promise<void> {
    await this.addUserData(`User: ${userMessage}`, 'chat_history');
    await this.addUserData(`AI: ${aiResponse}`, 'chat_history');
  }

  // Clear all RAG data (for privacy)
  async clearAllData(): Promise<void> {
    this.embeddings = [];
    this.userSummary = null;

    try {
      await AsyncStorage.multiRemove(['trivana_rag_embeddings', 'trivana_user_summary']);
      console.log('🗑️ Cleared all RAG data');
    } catch (error) {
      console.error('❌ Failed to clear RAG data:', error);
    }
  }

  // Get statistics for debugging
  getStats() {
    return {
      embeddingsCount: this.embeddings.length,
      embeddingsByType: this.embeddings.reduce((acc, e) => {
        acc[e.type] = (acc[e.type] || 0) + 1;
        return acc;
      }, {} as { [key: string]: number }),
      userSummary: this.userSummary,
      vocabularySize: this.vocabulary.length
    };
  }
}

export default LocalRAGService.getInstance();
export { LocalEmbedding, UserContextSummary, RAGResponse };