import mongoose from 'mongoose';

// Comprehensive therapy session tracking beyond just journal entries
const therapySessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // Session identification
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  sessionType: {
    type: String,
    required: true,
    enum: [
      'therapeutic_journal',
      'guided_meditation',
      'breathing_exercise',
      'mood_tracking',
      'crisis_intervention',
      'assessment_completion',
      'goal_setting',
      'progress_review',
      'educational_content',
      'peer_support'
    ]
  },
  
  // Timing and duration
  startTime: {
    type: Date,
    required: true,
    default: Date.now
  },
  endTime: {
    type: Date
  },
  duration: {
    type: Number // in seconds
  },
  
  // User state before and after
  preSessionState: {
    mood: {
      type: Number,
      min: 1,
      max: 10
    },
    anxiety: {
      type: Number,
      min: 1,
      max: 10
    },
    stress: {
      type: Number,
      min: 1,
      max: 10
    },
    energy: {
      type: Number,
      min: 1,
      max: 10
    },
    notes: String
  },
  
  postSessionState: {
    mood: {
      type: Number,
      min: 1,
      max: 10
    },
    anxiety: {
      type: Number,
      min: 1,
      max: 10
    },
    stress: {
      type: Number,
      min: 1,
      max: 10
    },
    energy: {
      type: Number,
      min: 1,
      max: 10
    },
    notes: String,
    helpfulness: {
      type: Number,
      min: 1,
      max: 10
    }
  },
  
  // Session content and activities
  activities: [{
    type: {
      type: String,
      enum: ['journaling', 'meditation', 'breathing', 'exercise', 'reading', 'listening', 'interactive']
    },
    name: String,
    duration: Number, // in seconds
    completed: {
      type: Boolean,
      default: false
    },
    rating: {
      type: Number,
      min: 1,
      max: 10
    },
    notes: String
  }],
  
  // Therapeutic techniques used
  techniques: [{
    type: String,
    enum: [
      'cognitive_restructuring',
      'mindfulness',
      'grounding',
      'progressive_relaxation',
      'breathing_exercises',
      'behavioral_activation',
      'exposure_therapy',
      'acceptance_commitment',
      'dialectical_behavior',
      'interpersonal_therapy'
    ]
  }],
  
  // Goals and objectives
  sessionGoals: [{
    goal: String,
    achieved: {
      type: Boolean,
      default: false
    },
    progress: {
      type: Number,
      min: 0,
      max: 100
    }
  }],
  
  // Insights and outcomes
  insights: [{
    content: {
      type: String,
      maxlength: 1000
    },
    category: {
      type: String,
      enum: ['emotional', 'behavioral', 'cognitive', 'relational', 'situational']
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Next steps and recommendations
  nextSteps: [{
    action: {
      type: String,
      maxlength: 500
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    dueDate: Date,
    completed: {
      type: Boolean,
      default: false
    }
  }],
  
  // Crisis and safety indicators
  crisisIndicators: {
    detected: {
      type: Boolean,
      default: false
    },
    level: {
      type: String,
      enum: ['none', 'low', 'medium', 'high', 'emergency'],
      default: 'none'
    },
    triggers: [String],
    interventions: [{
      type: String,
      timestamp: {
        type: Date,
        default: Date.now
      },
      effective: Boolean,
      notes: String
    }],
    followUpRequired: {
      type: Boolean,
      default: false
    }
  },
  
  // Resources provided or recommended
  resources: [{
    type: {
      type: String,
      enum: ['article', 'video', 'audio', 'exercise', 'contact', 'app', 'book']
    },
    title: String,
    url: String,
    description: String,
    viewed: {
      type: Boolean,
      default: false
    },
    helpful: {
      type: Number,
      min: 1,
      max: 10
    }
  }],
  
  // Session metadata
  metadata: {
    platform: {
      type: String,
      enum: ['mobile_app', 'web_app', 'chat_interface'],
      default: 'mobile_app'
    },
    appVersion: String,
    deviceType: String,
    location: {
      type: String,
      enum: ['home', 'school', 'work', 'public', 'other']
    },
    interruptions: {
      type: Number,
      default: 0
    },
    connectionQuality: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor']
    }
  },
  
  // Privacy and sharing preferences
  privacy: {
    isPrivate: {
      type: Boolean,
      default: false
    },
    shareWithCounselor: {
      type: Boolean,
      default: false
    },
    shareForResearch: {
      type: Boolean,
      default: false
    }
  },
  
  // Session completion status
  completed: {
    type: Boolean,
    default: false
  },
  completionReason: {
    type: String,
    enum: ['finished', 'interrupted', 'timeout', 'emergency', 'technical_issue']
  }
  
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for efficient queries
therapySessionSchema.index({ userId: 1, startTime: -1 });
therapySessionSchema.index({ sessionType: 1, startTime: -1 });
therapySessionSchema.index({ 'crisisIndicators.detected': 1, 'crisisIndicators.level': 1 });
therapySessionSchema.index({ completed: 1, startTime: -1 });
therapySessionSchema.index({ techniques: 1 });

// Virtual for session duration in minutes
therapySessionSchema.virtual('durationMinutes').get(function() {
  if (this.duration) {
    return Math.round(this.duration / 60);
  }
  if (this.endTime && this.startTime) {
    return Math.round((this.endTime - this.startTime) / (1000 * 60));
  }
  return null;
});

// Virtual for mood improvement
therapySessionSchema.virtual('moodImprovement').get(function() {
  if (this.preSessionState?.mood && this.postSessionState?.mood) {
    return this.postSessionState.mood - this.preSessionState.mood;
  }
  return null;
});

// Virtual for overall improvement
therapySessionSchema.virtual('overallImprovement').get(function() {
  const metrics = ['mood', 'anxiety', 'stress', 'energy'];
  let totalImprovement = 0;
  let validMetrics = 0;
  
  metrics.forEach(metric => {
    const pre = this.preSessionState?.[metric];
    const post = this.postSessionState?.[metric];
    
    if (pre && post) {
      // For anxiety and stress, lower is better, so we invert the calculation
      if (metric === 'anxiety' || metric === 'stress') {
        totalImprovement += (pre - post);
      } else {
        totalImprovement += (post - pre);
      }
      validMetrics++;
    }
  });
  
  return validMetrics > 0 ? Math.round((totalImprovement / validMetrics) * 10) / 10 : null;
});

// Pre-save middleware to calculate duration
therapySessionSchema.pre('save', function(next) {
  if (this.endTime && this.startTime && !this.duration) {
    this.duration = Math.round((this.endTime - this.startTime) / 1000);
  }
  next();
});

// Static method to get user analytics
therapySessionSchema.statics.getUserSessionAnalytics = async function(userId, timeframe = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - timeframe);
  
  const analytics = await this.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        startTime: { $gte: startDate },
        completed: true
      }
    },
    {
      $group: {
        _id: null,
        totalSessions: { $sum: 1 },
        totalDuration: { $sum: '$duration' },
        avgMoodImprovement: { 
          $avg: { 
            $subtract: ['$postSessionState.mood', '$preSessionState.mood'] 
          } 
        },
        avgHelpfulness: { $avg: '$postSessionState.helpfulness' },
        sessionTypes: { $push: '$sessionType' },
        techniques: { $push: '$techniques' },
        crisisCount: {
          $sum: { $cond: ['$crisisIndicators.detected', 1, 0] }
        }
      }
    }
  ]);
  
  return analytics[0] || {
    totalSessions: 0,
    totalDuration: 0,
    avgMoodImprovement: 0,
    avgHelpfulness: 0,
    sessionTypes: [],
    techniques: [],
    crisisCount: 0
  };
};

// Static method to track technique effectiveness
therapySessionSchema.statics.getTechniqueEffectiveness = async function(userId, technique, timeframe = 90) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - timeframe);
  
  return await this.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        techniques: technique,
        startTime: { $gte: startDate },
        completed: true
      }
    },
    {
      $group: {
        _id: null,
        sessionCount: { $sum: 1 },
        avgMoodImprovement: { 
          $avg: { 
            $subtract: ['$postSessionState.mood', '$preSessionState.mood'] 
          } 
        },
        avgHelpfulness: { $avg: '$postSessionState.helpfulness' },
        avgDuration: { $avg: '$duration' }
      }
    }
  ]);
};

export default mongoose.model('TherapySession', therapySessionSchema);