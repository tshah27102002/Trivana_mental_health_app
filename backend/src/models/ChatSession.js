import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const messageSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true
  },
  text: {
    type: String,
    required: [true, 'Message text is required'],
    maxlength: [2000, 'Message cannot exceed 2000 characters']
  },
  sender: {
    type: String,
    required: true,
    enum: ['user', 'vana']
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  type: {
    type: String,
    enum: ['text', 'suggestion', 'activity', 'urgent'],
    default: 'text'
  },
  metadata: {
    category: {
      type: String,
      enum: ['breathing', 'sleep', 'anxiety', 'mood', 'general', 'crisis']
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high']
    },
    attachments: [{
      type: mongoose.Schema.Types.Mixed
    }]
  }
}, { _id: false });

const interventionSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['breathing', 'grounding', 'resources', 'professional_referral']
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  effective: {
    type: Boolean,
    default: null
  }
}, { _id: false });

const assessmentTriggerSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['phq9', 'gad7', 'stress', 'sleep']
  },
  reason: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  completed: {
    type: Boolean,
    default: false
  }
}, { _id: false });

const chatSessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  startTime: {
    type: Date,
    default: Date.now,
    index: true
  },
  endTime: {
    type: Date
  },
  messages: [messageSchema],
  mood: {
    initial: {
      type: Number,
      min: 1,
      max: 10
    },
    final: {
      type: Number,
      min: 1,
      max: 10
    },
    notes: String
  },
  topics: [{
    type: String,
    enum: [
      'academic_stress', 'relationship', 'sleep', 'anxiety', 
      'depression', 'substance', 'eating', 'self_harm', 'general'
    ]
  }],
  crisis: {
    detected: {
      type: Boolean,
      default: false
    },
    level: {
      type: String,
      enum: ['low', 'medium', 'high', 'emergency'],
      default: 'low'
    },
    interventions: [interventionSchema]
  },
  assessmentTriggers: [assessmentTriggerSchema],
  metadata: {
    platform: {
      type: String,
      enum: ['mobile', 'web'],
      default: 'mobile'
    },
    version: {
      type: String,
      default: '1.0.0'
    },
    duration: {
      type: Number, // in seconds
    },
    messageCount: {
      type: Number,
      default: 0
    },
    wordsPerMessage: {
      type: Number,
      default: 0
    },
    ipAddress: String,
    userAgent: String
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Add pagination plugin
chatSessionSchema.plugin(mongoosePaginate);

// Indexes for performance
chatSessionSchema.index({ userId: 1, startTime: -1 });
chatSessionSchema.index({ 'crisis.detected': 1, 'crisis.level': 1 });
chatSessionSchema.index({ topics: 1 });
chatSessionSchema.index({ isActive: 1, startTime: -1 });

// Virtual for session duration in minutes
chatSessionSchema.virtual('durationMinutes').get(function() {
  if (this.endTime && this.startTime) {
    return Math.round((this.endTime - this.startTime) / (1000 * 60));
  }
  return null;
});

// Virtual for crisis status
chatSessionSchema.virtual('hasCrisis').get(function() {
  return this.crisis.detected && ['high', 'emergency'].includes(this.crisis.level);
});

// Pre-save middleware to update metadata
chatSessionSchema.pre('save', function(next) {
  if (this.isModified('messages')) {
    this.metadata.messageCount = this.messages.filter(msg => msg.sender === 'user').length;
    
    // Calculate average words per message
    const userMessages = this.messages.filter(msg => msg.sender === 'user');
    if (userMessages.length > 0) {
      const totalWords = userMessages.reduce((total, msg) => {
        return total + (msg.text ? msg.text.split(' ').length : 0);
      }, 0);
      this.metadata.wordsPerMessage = Math.round(totalWords / userMessages.length);
    }
  }
  
  // Update duration if session ended
  if (this.endTime && this.startTime) {
    this.metadata.duration = Math.round((this.endTime - this.startTime) / 1000);
  }
  
  next();
});

// Instance method to add message
chatSessionSchema.methods.addMessage = function(messageData) {
  this.messages.push(messageData);
  
  // Auto-analyze for topics and crisis
  if (messageData.sender === 'user') {
    this.analyzeMessage(messageData.text);
  }
  
  return this.save();
};

// Instance method to analyze message for topics and crisis
chatSessionSchema.methods.analyzeMessage = function(text) {
  const lowercaseText = text.toLowerCase();
  
  // Topic detection
  const topicKeywords = {
    'academic_stress': ['exam', 'test', 'grade', 'study', 'homework', 'professor', 'class', 'assignment'],
    'relationship': ['friend', 'boyfriend', 'girlfriend', 'family', 'parents', 'roommate', 'breakup'],
    'sleep': ['sleep', 'tired', 'insomnia', 'nightmare', 'rest', 'dream', 'awake'],
    'anxiety': ['anxious', 'worried', 'panic', 'nervous', 'overwhelmed', 'stress'],
    'depression': ['sad', 'depressed', 'hopeless', 'empty', 'worthless', 'down'],
    'substance': ['drink', 'alcohol', 'drugs', 'smoking', 'weed', 'high'],
    'eating': ['eat', 'food', 'hungry', 'diet', 'weight', 'fat', 'skinny'],
    'self_harm': ['cut', 'hurt myself', 'self-harm', 'pain', 'cutting']
  };
  
  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (keywords.some(keyword => lowercaseText.includes(keyword))) {
      if (!this.topics.includes(topic)) {
        this.topics.push(topic);
      }
    }
  }
  
  // Crisis detection
  const crisisKeywords = {
    'emergency': ['suicide', 'kill myself', 'end my life', 'want to die', 'better off dead'],
    'high': ['self-harm', 'hurt myself', 'cut myself', 'hate myself', 'worthless'],
    'medium': ['hopeless', 'can\'t go on', 'give up', 'no point'],
    'low': ['feeling down', 'sad', 'overwhelmed']
  };
  
  for (const [level, keywords] of Object.entries(crisisKeywords)) {
    if (keywords.some(keyword => lowercaseText.includes(keyword))) {
      this.crisis.detected = true;
      if (['emergency', 'high'].includes(level)) {
        this.crisis.level = level;
      }
      break;
    }
  }
};

// Instance method to end session
chatSessionSchema.methods.endSession = function() {
  this.endTime = new Date();
  this.isActive = false;
  return this.save();
};

// Static method to get user's recent sessions
chatSessionSchema.statics.getUserRecentSessions = function(userId, limit = 10) {
  return this.find({ userId })
    .sort({ startTime: -1 })
    .limit(limit)
    .populate('userId', 'firstName lastName email');
};

// Static method to get crisis sessions
chatSessionSchema.statics.getCrisisSessions = function(timeframe = 24) {
  const since = new Date(Date.now() - timeframe * 60 * 60 * 1000);
  return this.find({
    'crisis.detected': true,
    'crisis.level': { $in: ['high', 'emergency'] },
    startTime: { $gte: since }
  }).populate('userId', 'firstName lastName email');
};

// Static method to get analytics for user
chatSessionSchema.statics.getUserAnalytics = function(userId, timeframe = 7) {
  const since = new Date(Date.now() - timeframe * 24 * 60 * 60 * 1000);
  
  return this.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        startTime: { $gte: since }
      }
    },
    {
      $group: {
        _id: null,
        totalSessions: { $sum: 1 },
        avgDuration: { $avg: '$metadata.duration' },
        avgMood: { $avg: '$mood.initial' },
        totalMessages: { $sum: '$metadata.messageCount' },
        crisisCount: {
          $sum: { $cond: ['$crisis.detected', 1, 0] }
        },
        topics: { $push: '$topics' },
        sessions: { $push: '$$ROOT' }
      }
    }
  ]);
};

export default mongoose.model('ChatSession', chatSessionSchema);