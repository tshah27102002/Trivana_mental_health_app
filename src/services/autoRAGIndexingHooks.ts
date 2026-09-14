/**
 * Auto RAG Indexing Hooks
 * Automatically re-indexes data to RAG when user data changes
 * Triggered by: Profile updates, assessment completion, new data collection
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import RAGIndexManager from './RAGIndexManager';

interface IndexingQueue {
  pendingIndexes: string[];
  lastProcessed: number;
  isProcessing: boolean;
}

class AutoRAGIndexingHooks {
  private static instance: AutoRAGIndexingHooks;
  private isInitialized = false;
  private queue: IndexingQueue = {
    pendingIndexes: [],
    lastProcessed: 0,
    isProcessing: false
  };
  private userId: string | null = null;
  private processingTimer: NodeJS.Timeout | null = null;

  // Debounce timer (wait 5 seconds before indexing to batch multiple updates)
  private readonly DEBOUNCE_MS = 5000;

  static getInstance(): AutoRAGIndexingHooks {
    if (!AutoRAGIndexingHooks.instance) {
      AutoRAGIndexingHooks.instance = new AutoRAGIndexingHooks();
    }
    return AutoRAGIndexingHooks.instance;
  }

  async initialize(userId: string): Promise<void> {
    if (this.isInitialized) return;

    this.userId = userId;
    this.isInitialized = true;

    console.log('🔗 Auto RAG Indexing Hooks initialized');
  }

  /**
   * Trigger when user profile is updated
   */
  async onProfileUpdated(): Promise<void> {
    console.log('👤 Profile updated - queuing profile re-index');
    this.queueReindex('profile');
  }

  /**
   * Trigger when lifestyle assessment is completed
   */
  async onLifestyleAssessmentCompleted(): Promise<void> {
    console.log('🏃 Lifestyle assessment completed - queuing lifestyle re-index');
    this.queueReindex('lifestyle');
  }

  /**
   * Trigger when stress assessment is completed
   */
  async onStressAssessmentCompleted(): Promise<void> {
    console.log('😰 Stress assessment completed - queuing stress re-index');
    this.queueReindex('stress');
  }

  /**
   * Trigger when new journal entry is created
   */
  async onJournalEntryCreated(): Promise<void> {
    console.log('📔 Journal entry created - queuing RAG rebuild');
    RAGIndexManager.queueRebuild();
  }

  /**
   * Trigger when new mood entry is created
   */
  async onMoodEntryCreated(): Promise<void> {
    console.log('😊 Mood entry created - queuing RAG rebuild');
    RAGIndexManager.queueRebuild();
  }

  /**
   * Trigger when new breathing session is completed
   */
  async onBreathingSessionCompleted(): Promise<void> {
    console.log('🧘 Breathing session completed - queuing RAG rebuild');
    RAGIndexManager.queueRebuild();
  }

  /**
   * Trigger when ML data collection runs (every 15 minutes)
   */
  async onMLDataCollected(): Promise<void> {
    console.log('🧠 ML data collected - queuing ML re-index');
    // Only re-index ML data once per hour (not every 15 minutes)
    const lastMLIndex = await AsyncStorage.getItem('rag_last_ml_index');
    const now = Date.now();

    if (!lastMLIndex || now - parseInt(lastMLIndex) > 60 * 60 * 1000) {
      this.queueReindex('ml');
      await AsyncStorage.setItem('rag_last_ml_index', now.toString());
    }
  }

  /**
   * Queue a re-index operation (debounced)
   */
  private queueReindex(dataType: string): void {
    if (!this.queue.pendingIndexes.includes(dataType)) {
      this.queue.pendingIndexes.push(dataType);
    }

    // Clear existing timer
    if (this.processingTimer) {
      clearTimeout(this.processingTimer);
    }

    // Set new timer (debounce)
    this.processingTimer = setTimeout(() => {
      this.processQueue();
    }, this.DEBOUNCE_MS);

    console.log(`📝 Queued ${dataType} for re-indexing (will process in ${this.DEBOUNCE_MS / 1000}s)`);
  }

  /**
   * Process the indexing queue
   */
  private async processQueue(): Promise<void> {
    if (this.queue.isProcessing || this.queue.pendingIndexes.length === 0) {
      return;
    }

    if (!this.userId) {
      console.warn('⚠️ Cannot process queue - no userId set');
      return;
    }

    this.queue.isProcessing = true;

    console.log('\n🔄 ═══════════════════════════════════════════════════════');
    console.log('🔄 PROCESSING AUTO-INDEX QUEUE');
    console.log(`🔄 Pending: ${this.queue.pendingIndexes.join(', ')}`);
    console.log('🔄 ═══════════════════════════════════════════════════════\n');

    try {
      console.log(`📊 Queuing full RAG rebuild for: ${this.queue.pendingIndexes.join(', ')}`);
      // Full rebuild via RAGIndexManager covers all data types via DataSummarizationService
      // (avoids ComprehensiveRAGIndexer which reads stale AsyncStorage and adds unscoped vectors)
      RAGIndexManager.queueRebuild();

      // Clear queue
      this.queue.pendingIndexes = [];
      this.queue.lastProcessed = Date.now();

      console.log('✅ AUTO-INDEX: queued full RAG rebuild');

    } catch (error) {
      console.error('❌ Error processing index queue:', error);
    } finally {
      this.queue.isProcessing = false;
    }
  }

  /**
   * Force immediate processing of queue (skip debounce)
   */
  async processImmediately(): Promise<void> {
    if (this.processingTimer) {
      clearTimeout(this.processingTimer);
      this.processingTimer = null;
    }
    await this.processQueue();
  }

  /**
   * Get queue status
   */
  getQueueStatus(): IndexingQueue {
    return { ...this.queue };
  }

  /**
   * Clear queue without processing
   */
  clearQueue(): void {
    this.queue.pendingIndexes = [];
    if (this.processingTimer) {
      clearTimeout(this.processingTimer);
      this.processingTimer = null;
    }
    console.log('🗑️ Auto-index queue cleared');
  }
}

export default AutoRAGIndexingHooks.getInstance();
export { AutoRAGIndexingHooks };
