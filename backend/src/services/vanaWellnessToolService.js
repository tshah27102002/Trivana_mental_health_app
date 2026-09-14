import RAGPipelineService from './ragPipeline/RAGPipelineService.js';
import WellnessContextService from './wellnessContextService.js';

/**
 * Tool service: fetch structured wellness context + supporting citations.
 * This is designed to be called by a chat orchestrator (Vana) without
 * performing heavy work at request time.
 */
export default class VanaWellnessToolService {
  constructor() {
    this.rag = new RAGPipelineService();
    this.ctx = new WellnessContextService();
  }

  /**
   * @param {string} userId
   * @param {{ intent?: string, query?: string, startDay?: string, endDay?: string }} args
   */
  async getWellnessContext(userId, args = {}) {
    const { intent, query, startDay, endDay } = args;

    // Fast path: return stored context if present; otherwise generate.
    let latest = await this.ctx.getLatest(userId);
    if (!latest) {
      await this.ctx.generateAndStore(userId, { windowDays: 7 });
      latest = await this.ctx.getLatest(userId);
    }
    if (!latest) return null;

    // Optional retrieval for grounding/citations.
    const q = query || intent || '';
    const citations = q
      ? await this.rag.search(userId, q, {
          docTypes: ['daily_features', 'forecast', 'trend_7d', 'trend_14d'],
          startDay,
          endDay,
          limit: 4,
        })
      : [];

    const context = latest.context;
    context.provenance = context.provenance || {};
    context.provenance.docIds = citations.map(c => c.docId);

    return {
      context,
      citations,
    };
  }
}

