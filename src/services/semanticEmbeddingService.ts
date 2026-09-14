/**
 * Semantic Embedding Service
 * Primary: @xenova/transformers neural embeddings (MiniLM-L6-v2, 384d)
 * Fallback: Lightweight TF-IDF hash embeddings (384d) for React Native
 *           where WebAssembly/ONNX is not available.
 */

import crypto from 'crypto-js';
import { Platform } from 'react-native';

export interface EmbeddingConfig {
  model: string;
  dimension: number;
  pooling: 'mean' | 'cls';
  normalize: boolean;
}

type EmbeddingMode = 'executorch' | 'neural' | 'tfidf_fallback';

class SemanticEmbeddingService {
  private static instance: SemanticEmbeddingService;
  private isInitialized = false;
  private initializationPromise: Promise<void> | null = null;
  private embedder: any = null;
  private nativeEmbedder: ((text: string) => Promise<number[]>) | null = null;
  private mode: EmbeddingMode = 'tfidf_fallback';

  private static readonly DEFAULT_CONFIG: EmbeddingConfig = {
    model: 'Xenova/all-MiniLM-L6-v2',
    dimension: 384,
    pooling: 'mean',
    normalize: true,
  };

  private config: EmbeddingConfig;

  // LRU Cache for embeddings
  private embeddingCache: Map<string, number[]> = new Map();
  private readonly MAX_CACHE_SIZE = 1000;

  // TF-IDF vocabulary built from seen documents
  private vocabulary: Map<string, number> = new Map();
  private documentFrequency: Map<string, number> = new Map();
  private documentCount = 0;

  // Mental health domain keywords with boosted weights
  private static readonly DOMAIN_KEYWORDS: Record<string, number> = {
    // Emotions
    happy: 1.5, sad: 1.5, anxious: 1.5, angry: 1.5, calm: 1.5,
    stressed: 1.5, depressed: 1.5, worried: 1.5, relaxed: 1.5,
    overwhelmed: 1.5, grateful: 1.5, lonely: 1.5, hopeful: 1.5,
    frustrated: 1.5, peaceful: 1.5, nervous: 1.5, content: 1.3,
    // Mental health
    therapy: 1.4, meditation: 1.4, mindfulness: 1.4, breathing: 1.4,
    sleep: 1.3, exercise: 1.3, journal: 1.3, mood: 1.3,
    anxiety: 1.5, depression: 1.5, panic: 1.5, insomnia: 1.4,
    // Activities
    walk: 1.2, run: 1.2, yoga: 1.3, music: 1.2, reading: 1.2,
    cooking: 1.2, friends: 1.2, family: 1.2, work: 1.1, school: 1.1,
  };

  /**
   * Synonym groups for TF-IDF expansion.
   * Since TF-IDF can only match exact words, this lets "feeling down"
   * match documents containing "sad" or "depressed".
   */
  private static readonly SYNONYM_GROUPS: string[][] = [
    ['sad', 'down', 'unhappy', 'depressed', 'low', 'blue', 'miserable'],
    ['anxious', 'anxiety', 'worried', 'nervous', 'uneasy', 'panic', 'panicking'],
    ['stressed', 'stress', 'overwhelmed', 'pressure', 'burnout', 'overloaded'],
    ['happy', 'glad', 'joyful', 'cheerful', 'upbeat', 'positive', 'great'],
    ['angry', 'mad', 'irritated', 'frustrated', 'annoyed', 'furious'],
    ['calm', 'relaxed', 'peaceful', 'serene', 'tranquil', 'chill'],
    ['tired', 'exhausted', 'fatigued', 'drained', 'sleepy', 'weary'],
    ['sleep', 'insomnia', 'rest', 'nap', 'bedtime', 'slept'],
    ['exercise', 'workout', 'activity', 'fitness', 'active', 'steps', 'walk', 'run'],
    ['mood', 'feeling', 'emotion', 'vibe', 'sentiment'],
    ['therapy', 'therapeutic', 'counseling', 'cbt', 'coping'],
    ['breathing', 'breathe', 'breath', 'inhale', 'exhale'],
    ['meditation', 'meditate', 'mindfulness', 'mindful'],
    ['journal', 'journaling', 'diary', 'writing', 'entries', 'entry'],
    ['lonely', 'alone', 'isolated', 'solitary', 'loneliness'],
    ['grateful', 'gratitude', 'thankful', 'appreciation', 'blessed'],
  ];

  private constructor(config?: Partial<EmbeddingConfig>) {
    this.config = { ...SemanticEmbeddingService.DEFAULT_CONFIG, ...config };
  }

  static getInstance(config?: Partial<EmbeddingConfig>): SemanticEmbeddingService {
    if (!SemanticEmbeddingService.instance) {
      SemanticEmbeddingService.instance = new SemanticEmbeddingService(config);
    }
    return SemanticEmbeddingService.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = this._performInitialization();
    return this.initializationPromise;
  }

  private async _performInitialization(): Promise<void> {
    try {
      console.log(`🚀 Initializing SemanticEmbeddingService...`);
      const startTime = Date.now();

      // @xenova/transformers requires WebAssembly + ONNX Runtime which are not
      // available in React Native's Hermes engine on iOS or Android. Attempting
      // to initialise it downloads a 22 MB ONNX model AND tries to spin up the
      // ONNX Runtime — both are no-ops that throw, but the combined memory spike
      // (neural init + LLM initLlama) can OOM-kill the Android process before
      // either error is caught. Skip the neural path entirely on-device and use
      // TF-IDF directly. ExecuTorch native embeddings can still be registered
      // later via registerNativeEmbedder() without this restriction.
      if (Platform.OS === 'android' || Platform.OS === 'ios') {
        this.mode = 'tfidf_fallback';
        this.isInitialized = true;
        this.initializationPromise = null;
        const duration = Date.now() - startTime;
        console.log(`✅ TF-IDF embeddings ready in ${duration}ms (React Native — WASM not available)`);
        return;
      }

      // Web / Node.js: try Xenova neural embeddings
      try {
        const { pipeline, env } = await import('@xenova/transformers');
        env.allowLocalModels = false;
        env.useBrowserCache = false;

        this.embedder = await pipeline(
          'feature-extraction',
          this.config.model,
          { quantized: true }
        );

        this.mode = 'neural';
        const duration = Date.now() - startTime;
        this.isInitialized = true;
        this.initializationPromise = null;
        console.log(`✅ Neural embeddings initialized in ${duration}ms (${this.config.model})`);
        return;
      } catch (neuralError: any) {
        console.warn(`⚠️ Neural embeddings unavailable: ${neuralError.message}`);
        console.log(`🔄 Falling back to TF-IDF hash embeddings (384d)...`);
      }

      // Fallback: TF-IDF hash embeddings
      this.mode = 'tfidf_fallback';
      this.isInitialized = true;
      this.initializationPromise = null;

      const duration = Date.now() - startTime;
      console.log(`✅ TF-IDF fallback embeddings initialized in ${duration}ms`);
      console.log(`📊 Dimension: ${this.config.dimension} | Mode: ${this.mode}`);
    } catch (error: any) {
      this.initializationPromise = null;
      console.error('❌ Failed to initialize SemanticEmbeddingService:', error);
      throw new Error(`Embedding service initialization failed: ${error.message}`);
    }
  }

  async generateEmbedding(text: string, forIndexing: boolean = true): Promise<number[]> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (!text || text.trim().length === 0) {
      throw new Error('Cannot generate embedding for empty text');
    }

    try {
      const cacheKey = `${forIndexing ? '1' : '0'}:${this.simpleHash(text)}`;

      if (this.embeddingCache.has(cacheKey)) {
        return this.embeddingCache.get(cacheKey)!;
      }

      let embedding: number[];

      if (this.nativeEmbedder) {
        // ExecuTorch native path (best quality)
        embedding = await this.nativeEmbedder(text);
      } else if (this.mode === 'neural' && this.embedder) {
        // Neural path
        const output = await this.embedder(text, {
          pooling: this.config.pooling,
          normalize: this.config.normalize
        });
        embedding = Array.from(output.data) as number[];
      } else {
        // TF-IDF fallback path — pass forIndexing so queries don't mutate vocab
        embedding = this.generateTFIDFEmbedding(text, forIndexing);
      }

      this.cacheEmbedding(cacheKey, embedding);
      return embedding;
    } catch (error: any) {
      console.error('❌ Error generating embedding:', error);
      throw new Error(`Embedding generation failed: ${error.message}`);
    }
  }

  /**
   * Register a native embedding function (e.g., from ExecuTorch).
   * Upgrades the service from TF-IDF fallback to neural embeddings.
   */
  registerNativeEmbedder(fn: (text: string) => Promise<number[]>): void {
    this.nativeEmbedder = fn;
    this.mode = 'executorch';
    this.isInitialized = true;
    // Clear cache so future requests use neural embeddings
    this.embeddingCache.clear();
    console.log('✅ Neural embeddings registered via ExecuTorch (MiniLM-L6-v2, 384d)');
    console.log(`📊 Mode upgraded: tfidf_fallback → executorch`);
  }

  /**
   * Generate a 384-dimensional embedding using TF-IDF-inspired hashing.
   *
   * How it works:
   * 1. Tokenize text into unigrams and bigrams
   * 2. For each token, hash it to multiple positions in the 384-dim vector
   * 3. Weight by term frequency, domain keyword boost, and position decay
   * 4. L2-normalize the final vector
   *
   * This produces consistent, deterministic embeddings that capture
   * word overlap and basic semantics via domain-aware weighting.
   */
  private generateTFIDFEmbedding(text: string, forIndexing: boolean = true): number[] {
    const dimension = this.config.dimension;
    const embedding = new Float64Array(dimension);

    const cleanText = text.toLowerCase().replace(/[^\w\s]/g, ' ');
    const words = cleanText.split(/\s+/).filter(w => w.length > 1);

    if (words.length === 0) {
      return Array.from(new Float64Array(dimension));
    }

    // Only update vocabulary when indexing — never when processing a query
    if (forIndexing) {
      this.documentCount++;
    }
    const seenTokens = new Set<string>();

    // Build unigrams + bigrams, with synonym expansion for better recall
    const expandedWords = this.expandWithSynonyms(words);
    const tokens: string[] = [...expandedWords];
    for (let i = 0; i < expandedWords.length - 1; i++) {
      tokens.push(`${expandedWords[i]}_${expandedWords[i + 1]}`);
    }

    // Count term frequencies
    const termFreqs = new Map<string, number>();
    for (const token of tokens) {
      termFreqs.set(token, (termFreqs.get(token) || 0) + 1);

      if (forIndexing && !seenTokens.has(token)) {
        seenTokens.add(token);
        this.documentFrequency.set(token, (this.documentFrequency.get(token) || 0) + 1);
      }

      if (forIndexing && !this.vocabulary.has(token)) {
        this.vocabulary.set(token, this.vocabulary.size);
      }
    }

    // Generate embedding via feature hashing
    for (const [token, tf] of termFreqs.entries()) {
      // TF component (log-scaled)
      const tfWeight = 1 + Math.log(tf);

      // IDF component
      const df = this.documentFrequency.get(token) || 1;
      const idfWeight = Math.log(1 + this.documentCount / df);

      // Domain keyword boost
      const word = token.split('_')[0]; // For bigrams, check first word
      const domainBoost = SemanticEmbeddingService.DOMAIN_KEYWORDS[word] || 1.0;

      const weight = tfWeight * idfWeight * domainBoost;

      // Hash to multiple positions (3 hash functions for better distribution)
      for (let h = 0; h < 3; h++) {
        const hashInput = `${token}_h${h}`;
        const hash = this.simpleHash(hashInput);
        const position = Math.abs(hash) % dimension;
        // Alternate sign based on a second hash for variance
        const sign = (this.simpleHash(`${hashInput}_sign`) % 2 === 0) ? 1 : -1;
        embedding[position] += sign * weight;
      }
    }

    // Add positional encoding (early words matter more)
    for (let i = 0; i < Math.min(words.length, 20); i++) {
      const posWeight = 1.0 / (1.0 + i * 0.1); // Decay factor
      const word = words[i];
      const posHash = this.simpleHash(`pos_${word}_${i}`);
      const posIdx = Math.abs(posHash) % dimension;
      embedding[posIdx] += posWeight * 0.3;
    }

    // L2 normalize
    let norm = 0;
    for (let i = 0; i < dimension; i++) {
      norm += embedding[i] * embedding[i];
    }
    norm = Math.sqrt(norm);

    if (norm > 0) {
      for (let i = 0; i < dimension; i++) {
        embedding[i] /= norm;
      }
    }

    return Array.from(embedding);
  }

  /**
   * Expand words with synonyms for better TF-IDF recall.
   * Adds related words at reduced frequency (appended once) so the
   * hashing picks up semantic neighbours without drowning originals.
   */
  private expandWithSynonyms(words: string[]): string[] {
    const expandedSet = new Set<string>(words);
    for (const word of words) {
      for (const group of SemanticEmbeddingService.SYNONYM_GROUPS) {
        if (group.includes(word)) {
          for (const syn of group) {
            expandedSet.add(syn);
          }
          break; // Each word matches at most one group
        }
      }
    }
    return Array.from(expandedSet);
  }

  /**
   * Fast deterministic hash function (FNV-1a inspired)
   */
  private simpleHash(str: string): number {
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash * 16777619) | 0;
    }
    return hash;
  }

  async batchGenerateEmbeddings(texts: string[]): Promise<number[][]> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (texts.length === 0) return [];

    console.log(`🔄 Generating ${texts.length} embeddings (${this.mode})...`);
    const startTime = Date.now();

    try {
      const embeddings: number[][] = [];
      const batchSize = 5;

      for (let i = 0; i < texts.length; i += batchSize) {
        const batch = texts.slice(i, Math.min(i + batchSize, texts.length));

        const batchEmbeddings = await Promise.all(
          batch.map(text => this.generateEmbedding(text))
        );

        embeddings.push(...batchEmbeddings);

        if (texts.length > 20) {
          const progress = (((i + batch.length) / texts.length) * 100).toFixed(1);
          console.log(`  Progress: ${progress}%`);
        }
      }

      const duration = Date.now() - startTime;
      console.log(`✅ Generated ${texts.length} embeddings in ${duration}ms (avg: ${(duration / texts.length).toFixed(1)}ms)`);

      return embeddings;
    } catch (error) {
      console.error('❌ Error in batch embedding generation:', error);
      throw error;
    }
  }

  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error(`Embedding dimensions must match: ${a.length} vs ${b.length}`);
    }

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

  batchCosineSimilarity(query: number[], candidates: number[][]): number[] {
    return candidates.map(candidate => this.cosineSimilarity(query, candidate));
  }

  private cacheEmbedding(key: string, embedding: number[]): void {
    if (this.embeddingCache.size >= this.MAX_CACHE_SIZE) {
      const firstKey = this.embeddingCache.keys().next().value;
      if (firstKey) this.embeddingCache.delete(firstKey);
    }
    this.embeddingCache.set(key, embedding);
  }

  clearCache(): void {
    this.embeddingCache.clear();
    console.log('🗑️ Embedding cache cleared');
  }

  /**
   * Reset TF-IDF vocabulary and document frequency counters.
   * Call this before a full RAG rebuild so IDF scores stay meaningful
   * and don't drift as old documents are purged but counts persist.
   */
  resetVocabulary(): void {
    this.vocabulary.clear();
    this.documentFrequency.clear();
    this.documentCount = 0;
    this.embeddingCache.clear();
    console.log('🗑️ TF-IDF vocabulary reset (vocab + DF + cache cleared)');
  }

  getCacheStats(): { size: number; maxSize: number } {
    return {
      size: this.embeddingCache.size,
      maxSize: this.MAX_CACHE_SIZE,
    };
  }

  getStatus(): {
    initialized: boolean;
    model: string;
    dimension: number;
    cacheSize: number;
    mode: EmbeddingMode;
    vocabularySize: number;
  } {
    return {
      initialized: this.isInitialized,
      model: this.mode === 'executorch' ? 'ONNX MiniLM-L6-v2 (384d)'
        : this.mode === 'neural' ? this.config.model
          : 'TF-IDF Hash (384d)',
      dimension: this.config.dimension,
      cacheSize: this.embeddingCache.size,
      mode: this.mode,
      vocabularySize: this.vocabulary.size,
    };
  }

  getMode(): EmbeddingMode {
    return this.mode;
  }
}

export default SemanticEmbeddingService.getInstance();
export { SemanticEmbeddingService };
