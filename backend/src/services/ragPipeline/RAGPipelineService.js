import MLFeatureData from '../../models/MLFeatureData.js';
import RAGDocument from '../../models/RAGDocument.js';
import { buildDailyFeaturesDoc, buildForecastDoc } from './docBuilders.js';
import { defaultEmbeddingProvider } from './embeddingProvider.js';

export default class RAGPipelineService {
  /**
   * @param {{ embeddingProvider?: import('./embeddingProvider.js').EmbeddingProvider }} opts
   */
  constructor(opts = {}) {
    this.embeddingProvider = opts.embeddingProvider || defaultEmbeddingProvider;
  }

  /**
   * Normalize + validate a feature row minimally (server-side).
   * We rely primarily on Mongoose schema + existing validators; this step
   * ensures required fields exist before doc generation.
   */
  // eslint-disable-next-line class-methods-use-this
  normalizeRow(row) {
    if (!row?.day) return null;
    return row;
  }

  async upsertDocsForDay(userId, day) {
    const row = await MLFeatureData.findOne({ user: userId, day }).lean();
    if (!row) return { created: 0, updated: 0, skipped: 1 };

    const normalized = this.normalizeRow(row);
    if (!normalized) return { created: 0, updated: 0, skipped: 1 };

    const docs = [];
    docs.push(buildDailyFeaturesDoc({ userId, row: normalized }));
    const forecast = buildForecastDoc({ userId, row: normalized });
    if (forecast) docs.push(forecast);

    let created = 0;
    let updated = 0;
    for (const d of docs) {
      const embedding = await this.embeddingProvider.embed(d.text);
      const write = {
        user: userId,
        docId: d.docId,
        docType: d.docType,
        day: d.day,
        text: d.text,
        json: d.json,
        tags: d.tags,
        embeddingProvider: this.embeddingProvider.name(),
        ...(embedding ? { embedding } : {}),
      };

      const existing = await RAGDocument.findOne({ user: userId, docType: d.docType, day: d.day });
      if (existing) {
        Object.assign(existing, write);
        await existing.save();
        updated += 1;
      } else {
        await RAGDocument.create(write);
        created += 1;
      }
    }

    return { created, updated, skipped: 0 };
  }

  async backfillDocs(userId, { days = 30 } = {}) {
    const rows = await MLFeatureData.find({ user: userId })
      .sort({ day: -1 })
      .limit(days)
      .select('day')
      .lean();

    const stats = { created: 0, updated: 0, skipped: 0 };
    for (const r of rows) {
      // eslint-disable-next-line no-await-in-loop
      const res = await this.upsertDocsForDay(userId, r.day);
      stats.created += res.created;
      stats.updated += res.updated;
      stats.skipped += res.skipped;
    }
    return stats;
  }

  /**
   * Retrieval (temporary): MongoDB text search + metadata filters.
   * A true VectorDB can replace this without changing callers.
   */
  // eslint-disable-next-line class-methods-use-this
  async search(userId, query, { docTypes, startDay, endDay, limit = 6 } = {}) {
    const mongoQuery = { user: userId };
    if (docTypes?.length) mongoQuery.docType = { $in: docTypes };
    if (startDay && endDay) mongoQuery.day = { $gte: startDay, $lte: endDay };

    const rows = await RAGDocument.find(
      { ...mongoQuery, ...(query ? { $text: { $search: query } } : {}) },
      query ? { score: { $meta: 'textScore' } } : undefined
    )
      .sort(query ? { score: { $meta: 'textScore' }, day: -1 } : { day: -1 })
      .limit(limit)
      .lean();

    return rows.map(r => ({
      docId: r.docId,
      docType: r.docType,
      day: r.day,
      text: r.text,
      json: r.json,
      tags: Object.fromEntries(r.tags || []),
    }));
  }
}

