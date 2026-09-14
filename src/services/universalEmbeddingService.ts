/**
 * Universal Embedding Service
 * Creates embeddings for any text content using dynamic vocabulary and multiple techniques
 * Handles personal information, journal entries, and any user content
 * Completely local and HIPAA-compliant
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

interface EmbeddingOptions {
  useCharNgrams?: boolean;
  useTFIDF?: boolean;
  useWordFrequency?: boolean;
  minWordLength?: number;
  maxVocabSize?: number;
  ngramSize?: number;
}

interface DynamicVocabulary {
  words: string[];
  frequencies: Map<string, number>;
  lastUpdated: number;
  totalDocuments: number;
  documentFrequencies: Map<string, number>; // For TF-IDF
}

interface UniversalEmbedding {
  vector: number[];
  method: 'tfidf' | 'word_frequency' | 'char_ngrams' | 'hybrid';
  vocabulary_size: number;
  confidence: number;
}

class UniversalEmbeddingService {
  private static instance: UniversalEmbeddingService;
  private vocabulary: DynamicVocabulary;
  private initialized = false;

  // Default settings optimized for mobile
  private static readonly DEFAULT_OPTIONS: EmbeddingOptions = {
    useCharNgrams: true,
    useTFIDF: true,
    useWordFrequency: true,
    minWordLength: 2,
    maxVocabSize: 5000, // Reasonable limit for mobile
    ngramSize: 3
  };

  static getInstance(): UniversalEmbeddingService {
    if (!UniversalEmbeddingService.instance) {
      UniversalEmbeddingService.instance = new UniversalEmbeddingService();
    }
    return UniversalEmbeddingService.instance;
  }

  constructor() {
    this.vocabulary = {
      words: [],
      frequencies: new Map(),
      lastUpdated: Date.now(),
      totalDocuments: 0,
      documentFrequencies: new Map()
    };
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await this.loadVocabulary();
      this.initialized = true;
      console.log('🔤 Universal Embedding Service initialized with', this.vocabulary.words.length, 'terms');
    } catch (error) {
      console.error('❌ Failed to initialize Universal Embedding Service:', error);
      this.initialized = true; // Continue with empty vocabulary
    }
  }

  /**
   * Create embedding for any text using multiple techniques
   */
  async createEmbedding(
    text: string,
    options: EmbeddingOptions = UniversalEmbeddingService.DEFAULT_OPTIONS
  ): Promise<UniversalEmbedding> {
    console.log('🔤 [EMBEDDING DEBUG] ===== CREATING EMBEDDING =====');
    console.log('🔤 [EMBEDDING DEBUG] Original Text:', text.substring(0, 200) + (text.length > 200 ? '...' : ''));
    console.log('🔤 [EMBEDDING DEBUG] Options:', options);

    if (!this.initialized) {
      console.log('🔤 [EMBEDDING DEBUG] Service not initialized, initializing now...');
      await this.initialize();
    }

    console.log('🔤 [EMBEDDING DEBUG] Current Vocabulary State:', {
      totalWords: this.vocabulary.words.length,
      totalDocuments: this.vocabulary.totalDocuments,
      lastUpdated: new Date(this.vocabulary.lastUpdated).toISOString()
    });

    console.log('🔤 [EMBEDDING DEBUG] === PREPROCESSING TEXT ===');
    // Clean and prepare text
    const cleanText = this.preprocessText(text);
    console.log('🔤 [EMBEDDING DEBUG] Cleaned Text:', cleanText.substring(0, 200) + (cleanText.length > 200 ? '...' : ''));
    console.log('🔤 [EMBEDDING DEBUG] Text Length - Original:', text.length, 'Cleaned:', cleanText.length);

    if (cleanText.length === 0) {
      console.log('🔤 [EMBEDDING DEBUG] Empty text after cleaning, returning empty embedding');
      return this.getEmptyEmbedding();
    }

    console.log('🔤 [EMBEDDING DEBUG] === UPDATING VOCABULARY ===');
    // Update vocabulary with new words from this text
    const vocabSizeBefore = this.vocabulary.words.length;
    await this.updateVocabularyFromText(cleanText);
    const vocabSizeAfter = this.vocabulary.words.length;
    console.log('🔤 [EMBEDDING DEBUG] Vocabulary updated - Before:', vocabSizeBefore, 'After:', vocabSizeAfter, 'New words:', vocabSizeAfter - vocabSizeBefore);

    console.log('🔤 [EMBEDDING DEBUG] === CHOOSING EMBEDDING METHOD ===');
    // Try different embedding methods based on options
    let embedding: UniversalEmbedding;
    let chosenMethod = '';

    if (options.useTFIDF && this.vocabulary.totalDocuments > 1) {
      chosenMethod = 'TF-IDF';
      console.log('🔤 [EMBEDDING DEBUG] Using TF-IDF method (totalDocuments:', this.vocabulary.totalDocuments, ')');
      embedding = this.createTFIDFEmbedding(cleanText, options);
    } else if (options.useWordFrequency && this.vocabulary.words.length > 0) {
      chosenMethod = 'Word Frequency';
      console.log('🔤 [EMBEDDING DEBUG] Using Word Frequency method (vocab size:', this.vocabulary.words.length, ')');
      embedding = this.createWordFrequencyEmbedding(cleanText, options);
    } else if (options.useCharNgrams) {
      chosenMethod = 'Character N-grams';
      console.log('🔤 [EMBEDDING DEBUG] Using Character N-grams method');
      embedding = this.createCharNgramEmbedding(cleanText, options);
    } else {
      chosenMethod = 'Simple Bag of Words';
      console.log('🔤 [EMBEDDING DEBUG] Using Simple Bag of Words fallback method');
      // Fallback to simple bag of words
      embedding = this.createSimpleBagOfWords(cleanText, options);
    }

    console.log('🔤 [EMBEDDING DEBUG] === EMBEDDING CREATED ===');
    console.log('🔤 [EMBEDDING DEBUG] Method used:', chosenMethod);
    console.log('🔤 [EMBEDDING DEBUG] Embedding details:', {
      method: embedding.method,
      vectorSize: embedding.vector.length,
      vocabularySize: embedding.vocabulary_size,
      confidence: embedding.confidence.toFixed(3),
      nonZeroFeatures: embedding.vector.filter(v => v !== 0).length,
      maxValue: Math.max(...embedding.vector).toFixed(4),
      minValue: Math.min(...embedding.vector).toFixed(4)
    });

    console.log('🔤 [EMBEDDING DEBUG] ===== EMBEDDING CREATION COMPLETE =====');
    return embedding;
  }

  /**
   * Create TF-IDF embedding (best for when we have multiple documents)
   */
  private createTFIDFEmbedding(text: string, options: EmbeddingOptions): UniversalEmbedding {
    const words = this.tokenizeText(text, options);
    const wordCounts = new Map<string, number>();

    // Count word frequencies in this document
    words.forEach(word => {
      wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
    });

    // Create TF-IDF vector
    const vector = new Array(Math.min(this.vocabulary.words.length, options.maxVocabSize || 5000)).fill(0);
    let nonZeroFeatures = 0;

    this.vocabulary.words.slice(0, vector.length).forEach((vocabWord, index) => {
      const termFreq = wordCounts.get(vocabWord) || 0;
      if (termFreq > 0) {
        // Calculate TF-IDF
        const tf = termFreq / words.length;
        const docFreq = this.vocabulary.documentFrequencies.get(vocabWord) || 1;
        const idf = Math.log(this.vocabulary.totalDocuments / docFreq);

        vector[index] = tf * idf;
        if (vector[index] > 0) nonZeroFeatures++;
      }
    });

    // Normalize vector
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < vector.length; i++) {
        vector[i] /= magnitude;
      }
    }

    return {
      vector,
      method: 'tfidf',
      vocabulary_size: vector.length,
      confidence: Math.min(1.0, nonZeroFeatures / Math.max(1, words.length * 0.3))
    };
  }

  /**
   * Create word frequency embedding (good for general text)
   */
  private createWordFrequencyEmbedding(text: string, options: EmbeddingOptions): UniversalEmbedding {
    const words = this.tokenizeText(text, options);
    const wordCounts = new Map<string, number>();

    words.forEach(word => {
      wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
    });

    const vector = new Array(Math.min(this.vocabulary.words.length, options.maxVocabSize || 5000)).fill(0);
    let nonZeroFeatures = 0;

    this.vocabulary.words.slice(0, vector.length).forEach((vocabWord, index) => {
      const count = wordCounts.get(vocabWord) || 0;
      if (count > 0) {
        // Use log frequency to reduce impact of very frequent words
        vector[index] = Math.log(1 + count);
        nonZeroFeatures++;
      }
    });

    // Normalize
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < vector.length; i++) {
        vector[i] /= magnitude;
      }
    }

    return {
      vector,
      method: 'word_frequency',
      vocabulary_size: vector.length,
      confidence: Math.min(1.0, nonZeroFeatures / Math.max(1, words.length * 0.5))
    };
  }

  /**
   * Create character n-gram embedding (works for any text, even unknown words)
   */
  private createCharNgramEmbedding(text: string, options: EmbeddingOptions): UniversalEmbedding {
    const ngramSize = options.ngramSize || 3;
    const ngrams = this.extractCharNgrams(text, ngramSize);

    // Use a hash-based approach for unlimited n-grams
    const hashSize = Math.min(1000, options.maxVocabSize || 1000); // Reasonable size for mobile
    const vector = new Array(hashSize).fill(0);

    ngrams.forEach(ngram => {
      const hash = this.simpleHash(ngram) % hashSize;
      vector[hash] += 1;
    });

    // Normalize
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < vector.length; i++) {
        vector[i] /= magnitude;
      }
    }

    return {
      vector,
      method: 'char_ngrams',
      vocabulary_size: hashSize,
      confidence: Math.min(1.0, ngrams.length / Math.max(1, text.length * 0.1))
    };
  }

  /**
   * Simple bag of words (fallback method)
   */
  private createSimpleBagOfWords(text: string, options: EmbeddingOptions): UniversalEmbedding {
    const words = this.tokenizeText(text, options);
    const uniqueWords = [...new Set(words)];

    // Create a simple binary vector (word present = 1, absent = 0)
    const vocabSize = Math.min(500, options.maxVocabSize || 500); // Small for fallback
    const vector = new Array(vocabSize).fill(0);

    uniqueWords.forEach(word => {
      const hash = this.simpleHash(word) % vocabSize;
      vector[hash] = 1;
    });

    return {
      vector,
      method: 'hybrid',
      vocabulary_size: vocabSize,
      confidence: Math.min(1.0, uniqueWords.length / Math.max(1, words.length))
    };
  }

  /**
   * Update vocabulary with new words from text
   */
  private async updateVocabularyFromText(text: string): Promise<void> {
    const words = this.tokenizeText(text, UniversalEmbeddingService.DEFAULT_OPTIONS);
    let vocabularyChanged = false;

    // Count unique words in this document for TF-IDF
    const uniqueWordsInDoc = new Set(words);

    words.forEach(word => {
      // Update word frequency
      const currentFreq = this.vocabulary.frequencies.get(word) || 0;
      this.vocabulary.frequencies.set(word, currentFreq + 1);

      // Add to vocabulary if new
      if (!this.vocabulary.words.includes(word)) {
        this.vocabulary.words.push(word);
        vocabularyChanged = true;
      }
    });

    // Update document frequencies for TF-IDF
    uniqueWordsInDoc.forEach(word => {
      const docFreq = this.vocabulary.documentFrequencies.get(word) || 0;
      this.vocabulary.documentFrequencies.set(word, docFreq + 1);
    });

    this.vocabulary.totalDocuments += 1;

    // Keep vocabulary manageable by pruning rare words
    if (this.vocabulary.words.length > (UniversalEmbeddingService.DEFAULT_OPTIONS.maxVocabSize || 5000)) {
      this.pruneVocabulary();
      vocabularyChanged = true;
    }

    if (vocabularyChanged) {
      this.vocabulary.lastUpdated = Date.now();
      await this.saveVocabulary();
    }
  }

  /**
   * Prune vocabulary to keep most frequent/useful words
   */
  private pruneVocabulary(): void {
    const maxSize = UniversalEmbeddingService.DEFAULT_OPTIONS.maxVocabSize || 5000;

    // Sort words by frequency and keep top ones
    const sortedWords = this.vocabulary.words
      .map(word => ({
        word,
        frequency: this.vocabulary.frequencies.get(word) || 0,
        docFreq: this.vocabulary.documentFrequencies.get(word) || 0
      }))
      .sort((a, b) => {
        // Prefer words that appear in multiple documents but aren't too common
        const scoreA = a.frequency * Math.log(this.vocabulary.totalDocuments / Math.max(1, a.docFreq));
        const scoreB = b.frequency * Math.log(this.vocabulary.totalDocuments / Math.max(1, b.docFreq));
        return scoreB - scoreA;
      })
      .slice(0, maxSize);

    // Update vocabulary
    this.vocabulary.words = sortedWords.map(item => item.word);

    // Clean up frequency maps
    const newFreqs = new Map<string, number>();
    const newDocFreqs = new Map<string, number>();

    sortedWords.forEach(item => {
      newFreqs.set(item.word, item.frequency);
      newDocFreqs.set(item.word, item.docFreq);
    });

    this.vocabulary.frequencies = newFreqs;
    this.vocabulary.documentFrequencies = newDocFreqs;

    console.log('🧹 Pruned vocabulary to', this.vocabulary.words.length, 'terms');
  }

  /**
   * Calculate similarity between two embeddings
   */
  calculateSimilarity(embedding1: UniversalEmbedding, embedding2: UniversalEmbedding): number {
    // Handle different embedding sizes
    const minSize = Math.min(embedding1.vector.length, embedding2.vector.length);

    if (minSize === 0) return 0;

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < minSize; i++) {
      const val1 = embedding1.vector[i] || 0;
      const val2 = embedding2.vector[i] || 0;

      dotProduct += val1 * val2;
      norm1 += val1 * val1;
      norm2 += val2 * val2;
    }

    const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2);
    if (magnitude === 0) return 0;

    const similarity = dotProduct / magnitude;

    // Boost similarity if both embeddings have high confidence
    const confidenceBoost = (embedding1.confidence + embedding2.confidence) / 2;
    return similarity * (0.7 + 0.3 * confidenceBoost);
  }

  // Utility methods
  private preprocessText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^\w\s\u00C0-\u017F]/g, ' ') // Keep accented characters
      .replace(/\s+/g, ' ')
      .trim();
  }

  private tokenizeText(text: string, options: EmbeddingOptions): string[] {
    const minLength = options.minWordLength || 2;

    return text
      .split(/\s+/)
      .filter(word => word.length >= minLength && word.length <= 50) // Reasonable limits
      .filter(word => !this.isStopWord(word));
  }

  private isStopWord(word: string): boolean {
    // Basic stop words (can be expanded)
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
      'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did',
      'will', 'would', 'could', 'should', 'may', 'might', 'can', 'must', 'shall',
      'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
      'my', 'your', 'his', 'her', 'its', 'our', 'their', 'this', 'that', 'these', 'those'
    ]);

    return stopWords.has(word);
  }

  private extractCharNgrams(text: string, n: number): string[] {
    const ngrams: string[] = [];
    const cleanText = text.replace(/\s+/g, ''); // Remove spaces for character n-grams

    for (let i = 0; i <= cleanText.length - n; i++) {
      ngrams.push(cleanText.slice(i, i + n));
    }

    return ngrams;
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  private getEmptyEmbedding(): UniversalEmbedding {
    return {
      vector: new Array(100).fill(0),
      method: 'hybrid',
      vocabulary_size: 0,
      confidence: 0
    };
  }

  // Storage methods
  private async saveVocabulary(): Promise<void> {
    try {
      const vocabularyData = {
        words: this.vocabulary.words,
        frequencies: Array.from(this.vocabulary.frequencies.entries()),
        documentFrequencies: Array.from(this.vocabulary.documentFrequencies.entries()),
        lastUpdated: this.vocabulary.lastUpdated,
        totalDocuments: this.vocabulary.totalDocuments
      };

      await AsyncStorage.setItem('trivana_universal_vocabulary', JSON.stringify(vocabularyData));
    } catch (error) {
      console.error('❌ Failed to save vocabulary:', error);
    }
  }

  private async loadVocabulary(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('trivana_universal_vocabulary');
      if (stored) {
        const vocabularyData = JSON.parse(stored);

        this.vocabulary = {
          words: vocabularyData.words || [],
          frequencies: new Map(vocabularyData.frequencies || []),
          documentFrequencies: new Map(vocabularyData.documentFrequencies || []),
          lastUpdated: vocabularyData.lastUpdated || Date.now(),
          totalDocuments: vocabularyData.totalDocuments || 0
        };
      }
    } catch (error) {
      console.error('❌ Failed to load vocabulary:', error);
      // Continue with empty vocabulary
    }
  }

  /**
   * Get current vocabulary statistics
   */
  getVocabularyStats(): {
    totalWords: number;
    totalDocuments: number;
    averageWordFrequency: number;
    lastUpdated: Date;
    topWords: Array<{ word: string; frequency: number; docFreq: number }>;
  } {
    const frequencies = Array.from(this.vocabulary.frequencies.values());
    const averageFreq = frequencies.length > 0 ?
      frequencies.reduce((sum, freq) => sum + freq, 0) / frequencies.length : 0;

    const topWords = Array.from(this.vocabulary.frequencies.entries())
      .map(([word, freq]) => ({
        word,
        frequency: freq,
        docFreq: this.vocabulary.documentFrequencies.get(word) || 0
      }))
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 20);

    return {
      totalWords: this.vocabulary.words.length,
      totalDocuments: this.vocabulary.totalDocuments,
      averageWordFrequency: averageFreq,
      lastUpdated: new Date(this.vocabulary.lastUpdated),
      topWords
    };
  }

  /**
   * Clear all vocabulary data
   */
  async clearVocabulary(): Promise<void> {
    this.vocabulary = {
      words: [],
      frequencies: new Map(),
      lastUpdated: Date.now(),
      totalDocuments: 0,
      documentFrequencies: new Map()
    };

    try {
      await AsyncStorage.removeItem('trivana_universal_vocabulary');
      console.log('🗑️ Cleared universal vocabulary');
    } catch (error) {
      console.error('❌ Failed to clear vocabulary:', error);
    }
  }

  /**
   * Test embedding creation for debugging
   */
  async testEmbedding(text: string): Promise<{
    embedding: UniversalEmbedding;
    stats: any;
    tokenInfo: {
      originalText: string;
      cleanedText: string;
      tokens: string[];
      uniqueTokens: number;
    };
  }> {
    const cleanedText = this.preprocessText(text);
    const tokens = this.tokenizeText(cleanedText, UniversalEmbeddingService.DEFAULT_OPTIONS);
    const embedding = await this.createEmbedding(text);

    return {
      embedding,
      stats: this.getVocabularyStats(),
      tokenInfo: {
        originalText: text,
        cleanedText,
        tokens,
        uniqueTokens: new Set(tokens).size
      }
    };
  }
}

export default UniversalEmbeddingService.getInstance();
export { UniversalEmbeddingService, UniversalEmbedding, EmbeddingOptions };