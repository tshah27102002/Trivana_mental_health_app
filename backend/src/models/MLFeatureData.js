import mongoose from 'mongoose';

const mlFeatureDataSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  // Meta
  day: {
    type: String,
    required: true,
    index: true // YYYYMMDD format
  },
  is_ios: { type: Number, required: true }, // 0/1
  receivedAt: { type: Date, default: Date.now, index: true },
  source: { type: String, enum: ['single', 'batch', 'unknown'], default: 'unknown' },
  appVersion: { type: String },
  platform: { type: String, enum: ['ios', 'android'] }, // redundant with is_ios but helpful for future
  timezoneOffsetMinutes: { type: Number },
  rawPayload: { type: mongoose.Schema.Types.Mixed }, // store original payload for forward-compat

  // Activity features (5)
  act_on_bike_ep_0: { type: Number, default: 0 },
  act_on_foot_ep_0: { type: Number, default: 0 },
  act_running_ep_0: { type: Number, default: 0 },
  act_still_ep_0: { type: Number, default: 0 },
  act_walking_ep_0: { type: Number, default: 0 },

  // Audio/Conversation features (13)
  audio_convo_duration_ep_0: { type: Number, default: 0 },
  loc_food_audio_voice: { type: Number, default: 0 },
  loc_home_audio_voice: { type: Number, default: 0 },
  loc_social_audio_voice: { type: Number, default: 0 },
  loc_other_dorm_audio_voice: { type: Number, default: 0 },
  loc_self_dorm_audio_voice: { type: Number, default: 0 },
  loc_study_audio_voice: { type: Number, default: 0 },
  loc_food_convo_duration: { type: Number, default: 0 },
  loc_home_convo_duration: { type: Number, default: 0 },
  loc_other_dorm_convo_duration: { type: Number, default: 0 },
  loc_social_convo_duration: { type: Number, default: 0 },
  loc_study_convo_duration: { type: Number, default: 0 },
  loc_self_dorm_convo_duration: { type: Number, default: 0 },

  // Call features (5)
  call_in_num_ep_0: { type: Number, default: 0 },
  call_out_num_ep_0: { type: Number, default: 0 },
  call_in_duration_ep_0: { type: Number, default: 0 },
  call_out_duration_ep_0: { type: Number, default: 0 },
  call_rate_ratio: { type: Number, default: 0 },

  // Location duration features (8)
  loc_home_dur: { type: Number, default: 0 },
  loc_leisure_dur: { type: Number, default: 0 },
  loc_other_dorm_dur: { type: Number, default: 0 },
  loc_self_dorm_dur: { type: Number, default: 0 },
  loc_social_dur: { type: Number, default: 0 },
  loc_study_dur: { type: Number, default: 0 },
  loc_workout_dur: { type: Number, default: 0 },
  loc_food_dur: { type: Number, default: 0 },

  // Location-specific unlock features (10)
  loc_home_unlock_num: { type: Number, default: 0 },
  loc_home_unlock_duration: { type: Number, default: 0 },
  loc_other_dorm_unlock_num: { type: Number, default: 0 },
  loc_other_dorm_unlock_duration: { type: Number, default: 0 },
  loc_self_dorm_unlock_num: { type: Number, default: 0 },
  loc_self_dorm_unlock_duration: { type: Number, default: 0 },
  loc_social_unlock_num: { type: Number, default: 0 },
  loc_social_unlock_duration: { type: Number, default: 0 },
  loc_study_unlock_num: { type: Number, default: 0 },
  loc_study_unlock_duration: { type: Number, default: 0 },

  // Sleep features (4)
  sleep_duration: { type: Number, default: 0 },
  sleep_end: { type: Number, default: 0 },
  sleep_start: { type: Number, default: 0 },
  sleep_range: { type: Number, default: 0 },
  sleep_heathkit_dur: { type: Number, default: 0 },

  // Global unlock features (2)
  unlock_num_ep_0: { type: Number, default: 0 },
  unlock_duration_ep_0: { type: Number, default: 0 },

  // Metadata
  collection_quality: {
    type: Number,
    min: 0,
    max: 1,
    default: 1
  },
  missing_features: [{
    type: String
  }],

  // PHQ-4 prediction (to be added by ML model)
  phq4_prediction: {
    score: {
      type: Number,
      min: 0,
      max: 12
    },
    category: {
      type: String,
      enum: ['normal', 'mild', 'moderate', 'severe']
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    predicted_at: Date
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for efficient querying
mlFeatureDataSchema.index({ user: 1, day: 1 }, { unique: true });
mlFeatureDataSchema.index({ user: 1, day: -1 });
mlFeatureDataSchema.index({ day: 1 });
mlFeatureDataSchema.index({ 'phq4_prediction.category': 1 });
mlFeatureDataSchema.index({ collection_quality: 1 });

// Virtual for total activity time
mlFeatureDataSchema.virtual('total_activity_minutes').get(function() {
  return this.act_on_bike_ep_0 + this.act_on_foot_ep_0 +
         this.act_running_ep_0 + this.act_walking_ep_0;
});

// Virtual for total location time
mlFeatureDataSchema.virtual('total_location_minutes').get(function() {
  return this.loc_home_dur + this.loc_leisure_dur + this.loc_other_dorm_dur +
         this.loc_self_dorm_dur + this.loc_social_dur + this.loc_study_dur +
         this.loc_workout_dur + this.loc_food_dur;
});

// Static method to get user's feature history
mlFeatureDataSchema.statics.getUserFeatures = async function(userId, days = 30) {
  return await this.find({ user: userId })
    .sort({ day: -1 })
    .limit(days)
    .lean();
};

// Static method to get features for ML training (all users)
mlFeatureDataSchema.statics.getAllFeaturesForTraining = async function(startDate, endDate) {
  const query = {};

  if (startDate && endDate) {
    query.day = { $gte: startDate, $lte: endDate };
  }

  return await this.find(query)
    .select('-_id -user -createdAt -updatedAt -__v') // Exclude MongoDB internal fields
    .lean();
};

// Static method to export to CSV for ML model
mlFeatureDataSchema.statics.exportToCSV = async function(startDate, endDate) {
  const data = await this.getAllFeaturesForTraining(startDate, endDate);

  if (data.length === 0) {
    return '';
  }

  // Get all feature keys
  const featureKeys = Object.keys(data[0]).filter(k =>
    !['missing_features', 'phq4_prediction', 'collection_quality'].includes(k)
  );

  // CSV header
  let csv = featureKeys.join(',') + '\n';

  // CSV rows
  for (const row of data) {
    const values = featureKeys.map(key => row[key] || 0);
    csv += values.join(',') + '\n';
  }

  return csv;
};

export default mongoose.model('MLFeatureData', mlFeatureDataSchema);
