import mongoose from 'mongoose';
import crypto from 'crypto';

const journalSchema = new mongoose.Schema({
  // Basic Information
  title: {
    type: String,
    required: [true, 'Journal title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters'],
    index: true
  },
  content: {
    type: String,
    required: [true, 'Journal content is required'],
    maxlength: [50000, 'Content cannot exceed 50,000 characters']
  },
  
  // User Reference
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  
  // Mood and Emotional Data
  mood: {
    type: String,
    enum: ['very-sad', 'sad', 'neutral', 'happy', 'very-happy', 'anxious', 'stressed', 'calm', 'excited', 'grateful'],
    required: [true, 'Mood is required']
  },
  moodIntensity: {
    type: Number,
    min: [1, 'Mood intensity must be at least 1'],
    max: [10, 'Mood intensity cannot exceed 10'],
    required: [true, 'Mood intensity is required']
  },
  emotions: [{
    type: String,
    enum: [
      'joy', 'sadness', 'anger', 'fear', 'surprise', 'disgust',
      'love', 'gratitude', 'hope', 'anxiety', 'stress', 'calm',
      'excitement', 'disappointment', 'pride', 'shame', 'guilt',
      'relief', 'loneliness', 'confidence'
    ]
  }],
  
  // Wellness Tracking
  sleepQuality: {
    type: Number,
    min: [1, 'Sleep quality must be at least 1'],
    max: [10, 'Sleep quality cannot exceed 10']
  },
  energyLevel: {
    type: Number,
    min: [1, 'Energy level must be at least 1'],
    max: [10, 'Energy level cannot exceed 10']
  },
  stressLevel: {
    type: Number,
    min: [1, 'Stress level must be at least 1'],
    max: [10, 'Stress level cannot exceed 10']
  },
  
  // Categorization and Tags
  category: {
    type: String,
    enum: ['daily', 'reflection', 'gratitude', 'goal', 'challenge', 'achievement', 'dream', 'memory', 'therapy', 'other'],
    default: 'daily'
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true,
    maxlength: [30, 'Tag cannot exceed 30 characters']
  }],
  
  // Privacy and Sharing
  isPrivate: {
    type: Boolean,
    default: true
  },
  sharedWith: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  
  // Media Attachments
  attachments: [{
    type: {
      type: String,
      enum: ['image', 'audio', 'video'],
      required: true
    },
    filename: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      required: true
    },
    url: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      required: true
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Location Data (if enabled)
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number],
      index: '2dsphere'
    },
    address: {
      type: String,
      trim: true
    },
    city: {
      type: String,
      trim: true
    },
    country: {
      type: String,
      trim: true
    }
  },
  
  // Weather Context (if available)
  weather: {
    condition: {
      type: String,
      enum: ['sunny', 'cloudy', 'rainy', 'snowy', 'stormy', 'foggy', 'windy']
    },
    temperature: {
      type: Number
    },
    description: {
      type: String,
      trim: true
    }
  },
  
  // AI Analysis Results
  aiAnalysis: {
    sentimentScore: {
      type: Number,
      min: [-1, 'Sentiment score must be between -1 and 1'],
      max: [1, 'Sentiment score must be between -1 and 1']
    },
    keyThemes: [{
      theme: {
        type: String,
        trim: true
      },
      confidence: {
        type: Number,
        min: [0, 'Confidence must be between 0 and 1'],
        max: [1, 'Confidence must be between 0 and 1']
      }
    }],
    moodTrend: {
      type: String,
      enum: ['improving', 'stable', 'declining', 'mixed']
    },
    suggestedActions: [{
      type: String,
      trim: true
    }],
    riskFactors: [{
      factor: {
        type: String,
        enum: ['depression', 'anxiety', 'stress', 'burnout', 'isolation', 'sleep-issues']
      },
      severity: {
        type: String,
        enum: ['low', 'medium', 'high']
      }
    }],
    processedAt: {
      type: Date
    }
  },
  
  // Therapeutic Integration
  therapeuticGoals: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'TherapeuticGoal'
  }],
  promptUsed: {
    type: String,
    trim: true
  },
  
  // Reminders and Follow-ups
  reminderDate: {
    type: Date
  },
  followUpCompleted: {
    type: Boolean,
    default: false
  },
  
  // Engagement Metrics
  wordCount: {
    type: Number,
    default: 0
  },
  writingTime: {
    type: Number, // in seconds
    default: 0
  },
  editCount: {
    type: Number,
    default: 0
  },
  
  // Status and Flags
  isCompleted: {
    type: Boolean,
    default: true
  },
  isDraft: {
    type: Boolean,
    default: false
  },
  isFavorite: {
    type: Boolean,
    default: false
  },
  isArchived: {
    type: Boolean,
    default: false
  },
  
  // Encryption (for highly sensitive entries)
  isEncrypted: {
    type: Boolean,
    default: false
  },
  encryptionKeyHash: {
    type: String
  },
  
  // Version Control
  version: {
    type: Number,
    default: 1
  },
  previousVersions: [{
    content: String,
    editedAt: Date,
    reason: String
  }],
  
  // Metadata
  entryDate: {
    type: Date,
    default: Date.now,
    index: true
  },
  lastEditedAt: {
    type: Date
  }
}, {
  timestamps: true,
  toJSON: { 
    virtuals: true,
    transform: function(doc, ret) {
      // Don't expose sensitive data
      delete ret.encryptionKeyHash;
      return ret;
    }
  },
  toObject: { virtuals: true }
});

// Virtual for reading time estimate
journalSchema.virtual('estimatedReadingTime').get(function() {
  if (!this.content) return 0;
  const wordsPerMinute = 200;
  const words = this.content.split(/\s+/).length;
  return Math.ceil(words / wordsPerMinute);
});

// Virtual for entry age
journalSchema.virtual('entryAge').get(function() {
  const now = new Date();
  const entryDate = this.entryDate || this.createdAt;
  const diffInMs = now - entryDate;
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
  
  if (diffInDays === 0) return 'Today';
  if (diffInDays === 1) return 'Yesterday';
  if (diffInDays < 7) return `${diffInDays} days ago`;
  if (diffInDays < 30) return `${Math.floor(diffInDays / 7)} weeks ago`;
  if (diffInDays < 365) return `${Math.floor(diffInDays / 30)} months ago`;
  return `${Math.floor(diffInDays / 365)} years ago`;
});

// Virtual for mood description
journalSchema.virtual('moodDescription').get(function() {
  if (!this.mood || !this.moodIntensity) return 'Not specified';
  
  const intensityWords = {
    1: 'slightly', 2: 'mildly', 3: 'somewhat', 4: 'moderately',
    5: 'quite', 6: 'very', 7: 'strongly', 8: 'extremely',
    9: 'intensely', 10: 'overwhelmingly'
  };
  
  return `${intensityWords[this.moodIntensity]} ${this.mood.replace('-', ' ')}`;
});

// Indexes for performance
journalSchema.index({ userId: 1, entryDate: -1 });
journalSchema.index({ userId: 1, mood: 1 });
journalSchema.index({ userId: 1, category: 1 });
journalSchema.index({ userId: 1, tags: 1 });
journalSchema.index({ userId: 1, isFavorite: 1 });
journalSchema.index({ userId: 1, isArchived: 1 });
journalSchema.index({ 'aiAnalysis.sentimentScore': 1 });
journalSchema.index({ createdAt: -1 });

// Pre-save middleware
journalSchema.pre('save', function(next) {
  // Calculate word count
  if (this.content) {
    this.wordCount = this.content.split(/\s+/).filter(word => word.length > 0).length;
  }
  
  // Update last edited timestamp
  if (this.isModified('content') && !this.isNew) {
    this.lastEditedAt = new Date();
    this.editCount += 1;
  }
  
  // Ensure entryDate is set
  if (!this.entryDate) {
    this.entryDate = new Date();
  }
  
  next();
});

// Instance methods
journalSchema.methods.addTag = function(tag) {
  if (!this.tags.includes(tag.toLowerCase())) {
    this.tags.push(tag.toLowerCase());
  }
  return this.save();
};

journalSchema.methods.removeTag = function(tag) {
  this.tags = this.tags.filter(t => t !== tag.toLowerCase());
  return this.save();
};

journalSchema.methods.toggleFavorite = function() {
  this.isFavorite = !this.isFavorite;
  return this.save();
};

journalSchema.methods.archive = function() {
  this.isArchived = true;
  return this.save();
};

journalSchema.methods.unarchive = function() {
  this.isArchived = false;
  return this.save();
};

journalSchema.methods.createVersion = function(reason = 'Manual edit') {
  if (this.content && this.isModified('content')) {
    this.previousVersions.push({
      content: this.content,
      editedAt: new Date(),
      reason: reason
    });
    this.version += 1;
  }
  return this;
};

// Static methods
journalSchema.statics.findByMoodRange = function(userId, startDate, endDate, mood) {
  const query = {
    userId,
    entryDate: { $gte: startDate, $lte: endDate },
    isArchived: false
  };
  
  if (mood) {
    query.mood = mood;
  }
  
  return this.find(query).sort({ entryDate: -1 });
};

journalSchema.statics.getMoodTrends = function(userId, days = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  return this.aggregate([
    {
      $match: {
        userId: mongoose.Types.ObjectId(userId),
        entryDate: { $gte: startDate },
        isArchived: false
      }
    },
    {
      $group: {
        _id: {
          date: { $dateToString: { format: '%Y-%m-%d', date: '$entryDate' } },
          mood: '$mood'
        },
        count: { $sum: 1 },
        avgIntensity: { $avg: '$moodIntensity' }
      }
    },
    { $sort: { '_id.date': 1 } }
  ]);
};

journalSchema.statics.getPopularTags = function(userId, limit = 10) {
  return this.aggregate([
    { $match: { userId: mongoose.Types.ObjectId(userId), isArchived: false } },
    { $unwind: '$tags' },
    { $group: { _id: '$tags', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: limit }
  ]);
};

// Text search index
journalSchema.index({
  title: 'text',
  content: 'text',
  tags: 'text'
}, {
  weights: {
    title: 10,
    content: 5,
    tags: 2
  }
});

export default mongoose.model('Journal', journalSchema);