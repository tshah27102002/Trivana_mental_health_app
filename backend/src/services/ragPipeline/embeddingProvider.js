/**
 * Embedding provider abstraction.
 *
 * This repo currently does not ship a server-side embedding model. We keep the
 * contract pluggable so you can swap in:
 * - OpenAI / Azure OpenAI embeddings
 * - Cohere embeddings
 * - Ollama embeddings
 * - MongoDB Atlas Vector Search pipeline
 *
 * Until configured, we index via MongoDB text search and store `embeddingProvider=none`.
 */

export class EmbeddingProvider {
  name() {
    return 'none';
  }

  /**
   * @param {string} _text
   * @returns {Promise<number[] | null>}
   */
  // eslint-disable-next-line class-methods-use-this
  async embed(_text) {
    return null;
  }
}

export const defaultEmbeddingProvider = new EmbeddingProvider();

