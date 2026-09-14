import mongoose from 'mongoose';

const ragDocumentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    docId: {
      type: String,
      required: true,
      index: true,
    },
    docType: {
      type: String,
      required: true,
      enum: [
        'daily_features',
        'daily_scores',
        'forecast',
        'trend_7d',
        'trend_14d',
        'wellness_context',
      ],
      index: true,
    },
    day: {
      type: String,
      required: true,
      index: true, // YYYYMMDD
    },
    text: {
      type: String,
      required: true,
    },
    json: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    tags: {
      type: Map,
      of: String,
      default: {},
    },
    embeddingProvider: {
      type: String,
      default: 'none',
    },
    embedding: {
      type: [Number],
      default: undefined,
    },
  },
  { timestamps: true }
);

// One doc per user/docType/day
ragDocumentSchema.index({ user: 1, docType: 1, day: 1 }, { unique: true });

// Fallback retrieval: Mongo text search (until a true vector DB is configured)
ragDocumentSchema.index({ text: 'text' });

export default mongoose.model('RAGDocument', ragDocumentSchema);

