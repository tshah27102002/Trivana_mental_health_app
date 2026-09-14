import mongoose from 'mongoose';

const wellnessContextSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    startDay: { type: String, required: true, index: true }, // YYYYMMDD
    endDay: { type: String, required: true, index: true }, // YYYYMMDD
    context: { type: mongoose.Schema.Types.Mixed, required: true }, // tool-output JSON
    generatedAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// One stored summary per user per endDay window (latest wins)
wellnessContextSchema.index({ user: 1, endDay: -1 });
wellnessContextSchema.index({ user: 1, endDay: 1 }, { unique: true });

export default mongoose.model('WellnessContext', wellnessContextSchema);