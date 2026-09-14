/**
 * RAG INDEX MANAGER
 *
 * Manages RAG index lifecycle with REPLACE strategy:
 * 1. On app foreground (after catchUp): ALWAYS rebuild with latest data
 * 2. Every 2 hours while app active: rebuild if data changed
 * 3. After activity completion (mood, journal, breathing): debounced rebuild
 *
 * Uses real MiniLM-L6-v2 embeddings via SemanticEmbeddingService.
 * Max ~20 compact chunks (~900 tokens) fitting in Qwen2.5's 4096 context.
 */

import { AppState, AppStateStatus } from 'react-native';
import OnDeviceRAGService from './onDeviceRAGService';
import DataSummarizationService, { RAGChunk } from './DataSummarizationService';
import UnifiedDatabaseService from './UnifiedDatabaseService';
import { SemanticEmbeddingService } from './semanticEmbeddingService';

const PERIODIC_INTERVAL = 2 * 60 * 60 * 1000; // 2 hours
const DEBOUNCE_DELAY = 30 * 1000; // 30 seconds

class RAGIndexManager {
  private static instance: RAGIndexManager;
  private isRebuilding = false;
  private periodicTimer: any = null;
  private debounceTimer: any = null;
  private lastDataHash: string = '';
  private userId: string | null = null;

  private constructor() { }

  static getInstance(): RAGIndexManager {
    if (!RAGIndexManager.instance) {
      RAGIndexManager.instance = new RAGIndexManager();
    }
    return RAGIndexManager.instance;
  }

  /**
   * Rebuild the RAG index immediately with all latest data.
   * Called on every app foreground after catchUp completes.
   */
  async rebuildNow(userId?: string): Promise<void> {
    const uid = userId || this.userId;
    if (!uid) {
      console.warn('[RAGIndex] rebuildNow called without userId');
      return;
    }

    this.userId = uid;

    if (this.isRebuilding) {
      console.log('[RAGIndex] Already rebuilding, skipping');
      return;
    }

    this.isRebuilding = true;

    try {
      console.log('[RAGIndex] Starting full rebuild...');
      const startTime = Date.now();

      // 1. Generate all chunks from all data sources
      const chunks = await DataSummarizationService.generateAllChunks(uid);

      if (chunks.length === 0) {
        console.log('[RAGIndex] No data to index');
        this.isRebuilding = false;
        return;
      }

      // 2. Check if data actually changed (skip rebuild if identical)
      const newHash = this.computeHash(chunks);
      if (newHash === this.lastDataHash) {
        console.log('[RAGIndex] Data unchanged, skipping rebuild');
        this.isRebuilding = false;
        return;
      }

      // 3. CLEAR this user's vectors (scoped replace strategy)
      await OnDeviceRAGService.clearAllData(uid);

      // Reset TF-IDF vocabulary so IDF scores are computed from scratch
      // with only the current data set (prevents drift from old counts).
      SemanticEmbeddingService.getInstance().resetVocabulary();

      // 4. Add all chunks with real embeddings via bulk API (persists once at end)
      try {
        await OnDeviceRAGService.addBulkDocuments(
          chunks.map(chunk => ({
            content: chunk.content,
            type: chunk.type,
            source: chunk.source,
          })),
          uid
        );
      } catch (error) {
        console.warn('[RAGIndex] Bulk add failed, falling back to individual adds:', error);
        for (const chunk of chunks) {
          try {
            await OnDeviceRAGService.addDocument(
              chunk.content,
              chunk.type,
              chunk.source,
              [],
              false,
              uid
            );
          } catch (e) {
            console.warn(`[RAGIndex] Failed to index chunk (${chunk.source}):`, e);
          }
        }
      }

      // 5. Update metadata
      this.lastDataHash = newHash;
      await UnifiedDatabaseService.updateRAGMeta(Date.now(), chunks.length, newHash);

      const elapsed = Date.now() - startTime;
      console.log(`[RAGIndex] Rebuild complete: ${chunks.length} chunks in ${elapsed}ms`);
    } catch (error) {
      console.error('[RAGIndex] Rebuild error:', error);
    } finally {
      this.isRebuilding = false;
    }
  }

  /**
   * Start periodic refresh (every 2 hours while app is active).
   */
  startPeriodicRefresh(): void {
    if (this.periodicTimer) return;

    this.periodicTimer = setInterval(() => {
      if (AppState.currentState === 'active') {
        this.rebuildNow();
      }
    }, PERIODIC_INTERVAL);

    console.log('[RAGIndex] Periodic refresh started (every 2h)');
  }

  /**
   * Stop periodic refresh.
   */
  stopPeriodicRefresh(): void {
    if (this.periodicTimer) {
      clearInterval(this.periodicTimer);
      this.periodicTimer = null;
    }
  }

  /**
   * Queue a rebuild with debounce (30s).
   * Called after activity completion (mood log, journal save, breathing done).
   */
  queueRebuild(userId?: string): void {
    // Ensure userId is available for the debounced rebuild — on Android
    // chat init may skip rebuildNow(user.id), leaving this.userId null.
    if (userId) {
      this.userId = userId;
    }

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(() => {
      this.rebuildNow();
      this.debounceTimer = null;
    }, DEBOUNCE_DELAY);
  }

  // ==================== PRIVATE ====================

  private computeHash(chunks: RAGChunk[]): string {
    // Include actual content sample (not just lengths) for accurate change detection
    const content = chunks.map(c => `${c.type}:${c.content.substring(0, 100)}`).join('|');
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }
}

export default RAGIndexManager.getInstance();
export { RAGIndexManager };
