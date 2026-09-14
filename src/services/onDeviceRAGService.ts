/**
 * On-Device RAG Service
 * Implements Retrieval-Augmented Generation with local embeddings and vector search
 * Features: MiniLM embeddings, vector similarity search, context retrieval
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { nanoid } from 'nanoid/non-secure';
import { SemanticEmbeddingService } from './semanticEmbeddingService';
import UnifiedDatabaseService from './UnifiedDatabaseService';

// Types
interface EmbeddingVector {
  id: string;
  content: string;
  embedding: number[];
  userId?: string;
  metadata: {
    type: 'journal' | 'journal_entry' | 'therapy_session' | 'activity' | 'mood' | 'sleep' | 'phone' | 'social' | 'meditation' | 'health_data' | 'context';
    timestamp: number;
    source: string;
    tags?: string[];
  };
}

interface VectorSearchResult {
  chunk: EmbeddingVector;
  similarity: number;
}

interface RAGResponse {
  query: string;
  retrievedChunks: VectorSearchResult[];
  contextSummary: string;
  confidenceScore: number;
  processingTime: number;
}

interface RAGStats {
  totalChunks: number;
  embeddingDimension: number;
  lastIndexed: number;
  averageQueryTime: number;
  qualityScore: number;
  dataDistribution: Record<string, number>;
}

// Cosine similarity for vector search
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  return denominator === 0 ? 0 : dotProduct / denominator;
}

class OnDeviceRAGService {
  private static instance: OnDeviceRAGService;
  private vectorStore: EmbeddingVector[] = [];
  private isInitialized = false;
  private readonly STORAGE_KEY = 'rag_vector_store';
  private readonly STATS_KEY = 'rag_statistics';
  private dirtyIds: Set<string> = new Set();

  static getInstance(): OnDeviceRAGService {
    if (!OnDeviceRAGService.instance) {
      OnDeviceRAGService.instance = new OnDeviceRAGService();
    }
    return OnDeviceRAGService.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log('🚀 Initializing On-Device RAG Service...');

      // Load existing vector store
      await this.loadVectorStore();

      this.isInitialized = true;
      console.log(`✅ RAG Service initialized with ${this.vectorStore.length} vectors`);

    } catch (error) {
      console.error('❌ Failed to initialize RAG Service:', error);
      throw error;
    }
  }

  private async loadVectorStore(): Promise<void> {
    try {
      await UnifiedDatabaseService.initialize().catch(() => undefined);

      // Try SQLite first (new storage)
      const db = UnifiedDatabaseService.getDB();
      if (db) {
        try {
          await db.executeSql(
            `CREATE TABLE IF NOT EXISTS rag_vectors (
              id TEXT PRIMARY KEY,
              content TEXT NOT NULL,
              embedding_json TEXT NOT NULL,
              type TEXT NOT NULL,
              timestamp INTEGER NOT NULL,
              source TEXT NOT NULL,
              tags_json TEXT,
              user_id TEXT DEFAULT ''
            )`
          );
          // Migrate existing table — ignore error if column already exists
          try {
            await db.executeSql(`ALTER TABLE rag_vectors ADD COLUMN user_id TEXT DEFAULT ''`);
          } catch (_) { /* column already present */ }

          const [result] = await db.executeSql('SELECT * FROM rag_vectors');
          if (result.rows.length > 0) {
            this.vectorStore = [];
            for (let i = 0; i < result.rows.length; i++) {
              const row = result.rows.item(i);
              this.vectorStore.push({
                id: row.id,
                content: row.content,
                embedding: JSON.parse(row.embedding_json),
                userId: row.user_id ?? '',
                metadata: {
                  type: row.type,
                  timestamp: row.timestamp,
                  source: row.source,
                  tags: row.tags_json ? JSON.parse(row.tags_json) : [],
                },
              });
            }
            console.log(`[RAG] Loaded ${this.vectorStore.length} vectors from SQLite`);
            return;
          }
        } catch (sqlError) {
          console.warn('[RAG] SQLite load failed, trying AsyncStorage fallback:', sqlError);
        }
      }

      // Fallback: try AsyncStorage (legacy migration)
      const stored = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.vectorStore = JSON.parse(stored);
        console.log(`[RAG] Loaded ${this.vectorStore.length} vectors from AsyncStorage (migrating)`);
        await this.saveVectorStore();
        await AsyncStorage.removeItem(this.STORAGE_KEY);
      }
    } catch (error) {
      console.error('[RAG] Failed to load vector store:', error);
      this.vectorStore = [];
    }
  }

  /**
   * Persist dirty vectors to SQLite using INSERT OR REPLACE.
   * Only writes vectors that have been added/modified since the last save.
   * Atomic: either all dirty vectors are saved or none (crash-safe).
   */
  private async saveVectorStore(): Promise<void> {
    try {
      await UnifiedDatabaseService.initialize().catch(() => undefined);
      const db = UnifiedDatabaseService.getDB();
      if (db) {
        const vectorsToSave = this.dirtyIds.size > 0
          ? this.vectorStore.filter(v => this.dirtyIds.has(v.id))
          : this.vectorStore; // If no dirty tracking, save all (legacy/migration path)

        if (vectorsToSave.length === 0) {
          console.log('[RAG] No dirty vectors to save');
          return;
        }

        await db.transaction((tx: any) => {
          for (const vec of vectorsToSave) {
            tx.executeSql(
              `INSERT OR REPLACE INTO rag_vectors (id, content, embedding_json, type, timestamp, source, tags_json, user_id)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                vec.id, vec.content, JSON.stringify(vec.embedding),
                vec.metadata.type, vec.metadata.timestamp, vec.metadata.source,
                vec.metadata.tags ? JSON.stringify(vec.metadata.tags) : null,
                vec.userId ?? '',
              ]
            );
          }
        });
        this.dirtyIds.clear();
        console.log(`[RAG] Saved ${vectorsToSave.length} vectors to SQLite (upsert)`);
      } else {
        await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.vectorStore));
        this.dirtyIds.clear();
        console.log(`[RAG] Saved ${this.vectorStore.length} vectors to AsyncStorage (fallback)`);
      }
    } catch (error) {
      console.error('[RAG] Failed to save vector store:', error);
    }
  }

  /**
   * Add a single document. Does NOT persist to disk — call saveVectorStore() after.
   * For individual adds (e.g., mood entry), pass persist=true to save immediately.
   * Large documents are automatically chunked to preserve semantic density.
   */
  async addDocument(
    content: string,
    type: EmbeddingVector['metadata']['type'],
    source: string = 'user_data',
    tags: string[] = [],
    persist: boolean = false,
    userId: string = ''
  ): Promise<string> {
    if (!this.isInitialized) await this.initialize();

    try {
      if (!content.trim()) return '';

      // Split content into chunks of roughly 150 words to ensure semantic density
      // and stay well within MiniLM 256/512 token limits
      const words = content.trim().split(/\s+/);
      const CHUNK_SIZE = 150;
      const chunks: string[] = [];

      if (words.length <= CHUNK_SIZE) {
        chunks.push(content.trim());
      } else {
        for (let i = 0; i < words.length; i += CHUNK_SIZE) {
          chunks.push(words.slice(i, i + CHUNK_SIZE).join(' '));
        }
      }

      let firstId = '';

      for (let i = 0; i < chunks.length; i++) {
        const chunkText = chunks[i];
        const embedding = await SemanticEmbeddingService.getInstance().generateEmbedding(chunkText);

        const chunkTags = [...tags];
        if (chunks.length > 1) {
          chunkTags.push(`chunk_${i + 1}_of_${chunks.length}`);
        }

        const vectorDoc: EmbeddingVector = {
          id: nanoid(),
          content: chunkText,
          embedding,
          userId,
          metadata: {
            type,
            timestamp: Date.now(),
            source,
            tags: chunkTags
          }
        };

        if (i === 0) firstId = vectorDoc.id;
        this.vectorStore.push(vectorDoc);
        this.dirtyIds.add(vectorDoc.id);
      }

      // Only persist if explicitly requested (individual adds outside of bulk rebuild)
      if (persist) {
        await this.saveVectorStore();
      }

      return firstId;

    } catch (error) {
      console.error('[RAG] Failed to add document:', error);
      return '';
    }
  }

  /**
   * Add multiple documents and persist once at the end.
   * O(N) SQL writes instead of O(N²).
   */
  async addBulkDocuments(
    documents: Array<{
      content: string;
      type: EmbeddingVector['metadata']['type'];
      source?: string;
      tags?: string[];
    }>,
    userId: string = ''
  ): Promise<string[]> {
    if (!this.isInitialized) await this.initialize();

    const addedIds: string[] = [];

    try {
      console.log(`[RAG] Adding ${documents.length} documents in bulk...`);

      for (const doc of documents) {
        if (doc.content.trim()) {
          const id = await this.addDocument(
            doc.content,
            doc.type,
            doc.source || 'bulk_import',
            doc.tags || [],
            false, // Don't persist per-document
            userId
          );
          if (id) addedIds.push(id);
        }
      }

      // Persist once after all documents are added
      await this.saveVectorStore();

      console.log(`[RAG] Bulk add complete`);
      return addedIds;

    } catch (error) {
      console.error('[RAG] Failed to add bulk documents:', error);
      return addedIds;
    }
  }

  async vectorSearch(
    query: string,
    topK: number = 5,
    minSimilarity: number = 0.1, // Filter out low-relevance results
    filterTypes?: EmbeddingVector['metadata']['type'][],
    maxAgeDays?: number, // Temporal filtering - only search vectors within last N days
    userId?: string // User scoping — only return vectors for this user
  ): Promise<VectorSearchResult[]> {
    if (!this.isInitialized) await this.initialize();

    try {
      const startTime = Date.now();

      if (__DEV__) {
        console.log(`[VectorSearch] q="${query.substring(0, 60)}" vectors=${this.vectorStore.length} topK=${topK}`);
      }

      // Generate query embedding (forIndexing=false so TF-IDF vocab stays stable)
      const queryEmbedding = await SemanticEmbeddingService.getInstance().generateEmbedding(query, false);

      // Filter vectors by user_id if explicitly specified.
      // `userId === ''` means global chunks only.
      let searchVectors = this.vectorStore;
      if (userId !== undefined) {
        searchVectors = searchVectors.filter(vec => (vec.userId ?? '') === userId);
      }

      // Filter vectors by type if specified
      if (filterTypes && filterTypes.length > 0) {
        searchVectors = searchVectors.filter(vec =>
          filterTypes.includes(vec.metadata.type)
        );
      }

      // Filter vectors by age if specified (7-day sliding window)
      if (maxAgeDays !== undefined && maxAgeDays > 0) {
        const cutoffTime = Date.now() - (maxAgeDays * 24 * 60 * 60 * 1000);
        searchVectors = searchVectors.filter(vec => vec.metadata.timestamp >= cutoffTime);
      }

      // Calculate similarities
      const similarities: VectorSearchResult[] = searchVectors.map(chunk => ({
        chunk,
        similarity: cosineSimilarity(queryEmbedding, chunk.embedding)
      }));

      // Verbose per-vector logging only in dev
      if (__DEV__) {
        similarities.forEach((result, index) => {
          console.log(`    ${index + 1}. [${result.chunk.metadata.type}] Sim: ${result.similarity.toFixed(4)} - "${result.chunk.content.substring(0, 60)}..."`);
        });
      }

      // Filter by minimum similarity and sort by descending similarity
      const results = similarities
        .filter(result => result.similarity >= minSimilarity)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, topK);

      if (__DEV__) {
        const processingTime = Date.now() - startTime;
        console.log(`[VectorSearch] ${results.length} hits (>=${minSimilarity}) in ${processingTime}ms`);
      }

      return results;

    } catch (error) {
      console.error('❌ Vector search failed:', error);
      return [];
    }
  }

  async generateRAGResponse(
    query: string,
    options: {
      topK?: number;
      minSimilarity?: number;
      filterTypes?: EmbeddingVector['metadata']['type'][];
      includeContext?: boolean;
      maxAgeDays?: number; // NEW: Temporal filtering
    } = {}
  ): Promise<RAGResponse> {
    const startTime = Date.now();

    try {
      const {
        topK = 5,
        minSimilarity = -0.5, // Cosine similarity ranges from -1 to 1
        filterTypes,
        includeContext = true,
        maxAgeDays = 7 // Default to 7-day window
      } = options;

      // Perform vector search with temporal filtering
      const retrievedChunks = await this.vectorSearch(query, topK, minSimilarity, filterTypes, maxAgeDays);

      // Generate context summary
      let contextSummary = '';
      if (includeContext && retrievedChunks.length > 0) {
        contextSummary = this.generateContextSummary(retrievedChunks);
      }

      // Calculate confidence score
      const confidenceScore = this.calculateConfidenceScore(retrievedChunks, query);

      const response: RAGResponse = {
        query,
        retrievedChunks,
        contextSummary,
        confidenceScore,
        processingTime: Date.now() - startTime
      };

      console.log(`🎯 RAG response generated: ${retrievedChunks.length} chunks, confidence: ${confidenceScore.toFixed(3)}`);
      return response;

    } catch (error) {
      console.error('❌ Failed to generate RAG response:', error);
      return {
        query,
        retrievedChunks: [],
        contextSummary: '',
        confidenceScore: 0,
        processingTime: Date.now() - startTime
      };
    }
  }

  private generateContextSummary(results: VectorSearchResult[]): string {
    if (results.length === 0) return '';

    // Group results by type
    const byType: Record<string, VectorSearchResult[]> = {};
    results.forEach(result => {
      const type = result.chunk.metadata.type;
      if (!byType[type]) byType[type] = [];
      byType[type].push(result);
    });

    // Create summary by type
    const summaryParts: string[] = [];

    Object.entries(byType).forEach(([type, chunks]) => {
      const topChunk = chunks[0]; // Highest similarity
      const content = topChunk.chunk.content;
      const similarity = topChunk.similarity;

      // Truncate long content
      const truncatedContent = content.length > 150
        ? content.substring(0, 150) + '...'
        : content;

      summaryParts.push(`${type}: ${truncatedContent} (similarity: ${similarity.toFixed(2)})`);
    });

    return summaryParts.join('\n\n');
  }

  private calculateConfidenceScore(results: VectorSearchResult[], query: string): number {
    if (results.length === 0) return 0;

    // Base confidence on average similarity
    const avgSimilarity = results.reduce((sum, r) => sum + r.similarity, 0) / results.length;

    // Bonus for having multiple relevant results
    const countBonus = Math.min(results.length / 5, 0.2); // Up to 20% bonus

    // Bonus for recent data
    const now = Date.now();
    const recentBonus = results.reduce((bonus, r) => {
      const age = now - r.chunk.metadata.timestamp;
      const dayAge = age / (24 * 60 * 60 * 1000);
      return bonus + Math.max(0, (30 - dayAge) / 30 * 0.1); // Up to 10% bonus for recent data
    }, 0) / results.length;

    // Penalty for short query
    const queryPenalty = query.trim().split(' ').length < 3 ? 0.1 : 0;

    const confidence = Math.min(0.95, Math.max(0.1, avgSimilarity + countBonus + recentBonus - queryPenalty));
    return confidence;
  }

  async getStats(): Promise<RAGStats> {
    if (!this.isInitialized) await this.initialize();

    try {
      // Calculate data distribution
      const dataDistribution: Record<string, number> = {};
      this.vectorStore.forEach(vec => {
        const type = vec.metadata.type;
        dataDistribution[type] = (dataDistribution[type] || 0) + 1;
      });

      // Load previous stats for averages
      const prevStats = await this.loadStats();

      const stats: RAGStats = {
        totalChunks: this.vectorStore.length,
        embeddingDimension: 384,
        lastIndexed: Date.now(),
        averageQueryTime: prevStats?.averageQueryTime || 50, // Mock value
        qualityScore: prevStats?.qualityScore || 0.8, // Mock value
        dataDistribution
      };

      await this.saveStats(stats);
      return stats;

    } catch (error) {
      console.error('❌ Failed to get stats:', error);
      return {
        totalChunks: 0,
        embeddingDimension: 384,
        lastIndexed: 0,
        averageQueryTime: 0,
        qualityScore: 0,
        dataDistribution: {}
      };
    }
  }

  private async loadStats(): Promise<RAGStats | null> {
    try {
      const stored = await AsyncStorage.getItem(this.STATS_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('❌ Failed to load stats:', error);
      return null;
    }
  }

  private async saveStats(stats: RAGStats): Promise<void> {
    try {
      await AsyncStorage.setItem(this.STATS_KEY, JSON.stringify(stats));
    } catch (error) {
      console.error('❌ Failed to save stats:', error);
    }
  }

  async searchByType(
    type: EmbeddingVector['metadata']['type'],
    limit: number = 10
  ): Promise<EmbeddingVector[]> {
    if (!this.isInitialized) await this.initialize();

    return this.vectorStore
      .filter(vec => vec.metadata.type === type)
      .sort((a, b) => b.metadata.timestamp - a.metadata.timestamp)
      .slice(0, limit);
  }

  async searchByTimeRange(
    startTime: number,
    endTime: number,
    type?: EmbeddingVector['metadata']['type']
  ): Promise<EmbeddingVector[]> {
    if (!this.isInitialized) await this.initialize();

    let results = this.vectorStore.filter(vec =>
      vec.metadata.timestamp >= startTime && vec.metadata.timestamp <= endTime
    );

    if (type) {
      results = results.filter(vec => vec.metadata.type === type);
    }

    return results.sort((a, b) => b.metadata.timestamp - a.metadata.timestamp);
  }

  async deleteDocument(id: string): Promise<boolean> {
    if (!this.isInitialized) await this.initialize();

    try {
      const index = this.vectorStore.findIndex(vec => vec.id === id);
      if (index === -1) return false;

      this.vectorStore.splice(index, 1);

      // Targeted SQL delete instead of full saveVectorStore()
      const db = UnifiedDatabaseService.getDB();
      if (db) {
        try {
          await db.executeSql('DELETE FROM rag_vectors WHERE id = ?', [id]);
        } catch { /* table may not exist */ }
      }
      // Also remove from dirty set if present
      this.dirtyIds.delete(id);

      console.log(`🗑️ Deleted document: ${id}`);
      return true;

    } catch (error) {
      console.error('❌ Failed to delete document:', error);
      return false;
    }
  }

  async clearAllData(userId?: string): Promise<void> {
    try {
      if (userId) {
        // Scoped clear: remove only this user's vectors from memory and SQLite
        this.vectorStore = this.vectorStore.filter(v => v.userId !== userId);
        const db = UnifiedDatabaseService.getDB();
        if (db) {
          try { await db.executeSql('DELETE FROM rag_vectors WHERE user_id = ?', [userId]); } catch { /* ignore */ }
        }
        console.log(`🗑️ Cleared RAG data for user ${userId}`);
        return;
      }
      this.vectorStore = [];
      // Clear from SQLite
      const db = UnifiedDatabaseService.getDB();
      if (db) {
        try { await db.executeSql('DELETE FROM rag_vectors'); } catch { /* table may not exist */ }
      }
      // Also clear legacy AsyncStorage
      await AsyncStorage.removeItem(this.STORAGE_KEY);
      await AsyncStorage.removeItem(this.STATS_KEY);
      console.log('🗑️ Cleared all RAG data');

    } catch (error) {
      console.error('❌ Failed to clear RAG data:', error);
    }
  }

  async rebuildIndex(): Promise<void> {
    console.log('🔄 Rebuilding RAG index (re-embedding all documents)...');

    for (const vec of this.vectorStore) {
      try {
        vec.embedding = await SemanticEmbeddingService.getInstance().generateEmbedding(vec.content);
      } catch (error) {
        console.warn(`⚠️ Failed to re-embed document ${vec.id}:`, error);
      }
    }

    await this.saveVectorStore();
    console.log(`✅ RAG index rebuilt: ${this.vectorStore.length} documents re-embedded`);
  }

  /**
   * Clean up old vectors beyond the specified age limit
   * This prevents indefinite vector store growth and maintains performance
   */
  async cleanupOldVectors(maxAgeDays: number = 30): Promise<number> {
    if (!this.isInitialized) await this.initialize();

    try {
      const cutoffTime = Date.now() - (maxAgeDays * 24 * 60 * 60 * 1000);
      const originalCount = this.vectorStore.length;

      console.log(`🧹 Cleaning up vectors older than ${maxAgeDays} days...`);
      console.log(`  Original vector count: ${originalCount}`);

      // Filter out vectors older than cutoff
      this.vectorStore = this.vectorStore.filter(vec =>
        vec.metadata.timestamp >= cutoffTime
      );

      const removedCount = originalCount - this.vectorStore.length;

      // Save updated vector store
      if (removedCount > 0) {
        await this.saveVectorStore();
        console.log(`  ✅ Removed ${removedCount} old vectors`);
        console.log(`  📊 Remaining vectors: ${this.vectorStore.length}`);
      } else {
        console.log(`  ℹ️ No vectors to remove`);
      }

      return removedCount;

    } catch (error) {
      console.error('❌ Failed to cleanup old vectors:', error);
      return 0;
    }
  }

  /**
   * Get vector distribution by age buckets
   * Useful for understanding data freshness
   */
  async getVectorAgeDistribution(): Promise<Record<string, number>> {
    if (!this.isInitialized) await this.initialize();

    const now = Date.now();
    const distribution: Record<string, number> = {
      '0-1 days': 0,
      '1-3 days': 0,
      '3-7 days': 0,
      '7-14 days': 0,
      '14-30 days': 0,
      '30+ days': 0
    };

    this.vectorStore.forEach(vec => {
      const ageDays = (now - vec.metadata.timestamp) / (24 * 60 * 60 * 1000);

      if (ageDays < 1) distribution['0-1 days']++;
      else if (ageDays < 3) distribution['1-3 days']++;
      else if (ageDays < 7) distribution['3-7 days']++;
      else if (ageDays < 14) distribution['7-14 days']++;
      else if (ageDays < 30) distribution['14-30 days']++;
      else distribution['30+ days']++;
    });

    console.log('📊 Vector Age Distribution:', distribution);
    return distribution;
  }

  // Helper method to format context for LLM prompts
  formatContextForLLM(ragResponse: RAGResponse): string {
    if (ragResponse.retrievedChunks.length === 0) {
      return '';
    }

    const contextParts = ['Relevant user data:'];

    ragResponse.retrievedChunks.forEach((result, index) => {
      const chunk = result.chunk;
      const date = new Date(chunk.metadata.timestamp).toLocaleDateString();
      contextParts.push(
        `${index + 1}. [${chunk.metadata.type}] ${date}: ${chunk.content}`
      );
    });

    contextParts.push(''); // Empty line for separation
    return contextParts.join('\n');
  }
}

export default OnDeviceRAGService.getInstance();
export { OnDeviceRAGService };
export type { EmbeddingVector, VectorSearchResult, RAGResponse, RAGStats };
