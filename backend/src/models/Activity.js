import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // Activity Details
  type: {
    type: String,
    required: true,
    enum: ['mood', 'exercise', 'sleep', 'study', 'social', 'mindfulness', 'breathing', 'journal', 'chat'],
    index: true
  },
  
  title: {
    type: String,
    required: true,
    trim: true
  },
  
  description: {
    type: String,
    trim: true
  },
  
  // Completion Status
  completed: {
    type: Boolean,
    default: false,
    index: true
  },
  
  completedAt: {
    type: Date,
    index: true
  },
  
  // Gamification
  points: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Time Tracking
  estimatedDuration: {
    type: Number, // in minutes
    min: 1
  },
  
  actualDuration: {
    type: Number, // in minutes
    min: 0
  },
  
  // Activity Data
  data: {
    // For mood activities
    moodValue: {
      type: Number,
      min: 1,
      max: 10
    },
    moodNotes: String,
    
    // For exercise activities
    exerciseType: String,
    intensity: {
      type: String,
      enum: ['low', 'moderate', 'high']
    },
    
    // For study activities
    subject: String,
    focusLevel: {
      type: Number,
      min: 1,
      max: 10
    },
    
    // For mindfulness activities
    technique: String,
    
    // For social activities
    socialContext: String,
    participants: Number,
    
    // For journal activities
    wordCount: Number,
    sentiment: {
      type: String,
      enum: ['positive', 'neutral', 'negative']
    },
    
    // Custom data
    customFields: mongoose.Schema.Types.Mixed
  },
  
  // Scheduling
  scheduledFor: {
    type: Date,
    index: true
  },
  
  recurringPattern: {
    enabled: {
      type: Boolean,
      default: false
    },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly']
    },
    daysOfWeek: [Number], // 0-6 (Sunday-Saturday)
    endDate: Date
  },
  
  // Context
  location: String,
  weather: String,
  mood_before: Number,
  mood_after: Number,
  
  // Analytics
  engagement: {
    timeToComplete: Number, // seconds
    interruptions: {
      type: Number,
      default: 0
    },
    completionQuality: {
      type: Number,
      min: 1,
      max: 5
    }
  },
  
  // Metadata
  source: {
    type: String,
    enum: ['system_generated', 'user_created', 'ai_recommended'],
    default: 'system_generated'
  },
  
  category: {
    type: String,
    enum: ['wellness', 'academic', 'social', 'emergency'],
    default: 'wellness'
  },
  
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  
  tags: [String],
  
  // Version for optimistic updates
  version: {
    type: Number,
    default: 1
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
activitySchema.index({ user: 1, type: 1, createdAt: -1 });
activitySchema.index({ user: 1, completed: 1, scheduledFor: 1 });
activitySchema.index({ user: 1, completedAt: -1 });
activitySchema.index({ type: 1, createdAt: -1 });

// Virtuals
activitySchema.virtual('isOverdue').get(function() {
  if (!this.scheduledFor || this.completed) return false;
  return new Date() > this.scheduledFor;
});

activitySchema.virtual('completionRate').get(function() {
  if (!this.estimatedDuration || !this.actualDuration) return null;
  return Math.min(this.actualDuration / this.estimatedDuration, 2); // Cap at 200%
});

// Methods
activitySchema.methods.markCompleted = async function(completionData = {}) {
  this.completed = true;
  this.completedAt = new Date();
  
  if (completionData.actualDuration) {
    this.actualDuration = completionData.actualDuration;
  }
  
  if (completionData.data) {
    this.data = { ...this.data, ...completionData.data };
  }
  
  if (completionData.engagement) {
    this.engagement = { ...this.engagement, ...completionData.engagement };
  }
  
  this.version += 1;
  return await this.save();
};

activitySchema.methods.updateProgress = async function(progressData) {
  if (progressData.data) {
    this.data = { ...this.data, ...progressData.data };
  }
  
  this.version += 1;
  return await this.save();
};

// Statics
activitySchema.statics.getDailyActivities = function(userId, date = new Date()) {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  
  return this.find({
    user: userId,
    $or: [
      { scheduledFor: { $gte: startOfDay, $lte: endOfDay } },
      { createdAt: { $gte: startOfDay, $lte: endOfDay } }
    ]
  }).sort({ scheduledFor: 1, priority: -1 });
};

activitySchema.statics.getWeeklyStats = function(userId, startDate = new Date()) {
  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay()); // Start of week
  
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  
  return this.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(userId),
        completedAt: { $gte: start, $lt: end }
      }
    },
    {
      $group: {
        _id: {
          type: '$type',
          day: { $dayOfWeek: '$completedAt' }
        },
        count: { $sum: 1 },
        totalPoints: { $sum: '$points' },
        avgMood: { $avg: '$mood_after' },
        avgDuration: { $avg: '$actualDuration' }
      }
    },
    {
      $group: {
        _id: '$_id.type',
        dailyBreakdown: {
          $push: {
            day: '$_id.day',
            count: '$count',
            totalPoints: '$totalPoints',
            avgMood: '$avgMood',
            avgDuration: '$avgDuration'
          }
        },
        totalCount: { $sum: '$count' },
        totalPoints: { $sum: '$totalPoints' }
      }
    }
  ]);
};

activitySchema.statics.getCompletionStreak = async function(userId) {
  const activities = await this.find({
    user: userId,
    completed: true
  }).sort({ completedAt: -1 }).limit(100);
  
  let streak = 0;
  const currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);
  
  const dailyCompletions = new Map();
  
  // Group activities by day
  activities.forEach(activity => {
    const day = new Date(activity.completedAt);
    day.setHours(0, 0, 0, 0);
    const dayKey = day.getTime();
    
    if (!dailyCompletions.has(dayKey)) {
      dailyCompletions.set(dayKey, 0);
    }
    dailyCompletions.set(dayKey, dailyCompletions.get(dayKey) + 1);
  });
  
  // Calculate streak
  while (currentDate >= new Date(Date.now() - 100 * 24 * 60 * 60 * 1000)) {
    const dayKey = currentDate.getTime();
    if (dailyCompletions.has(dayKey) && dailyCompletions.get(dayKey) > 0) {
      streak++;
    } else if (streak > 0) {
      break;
    }
    currentDate.setDate(currentDate.getDate() - 1);
  }
  
  return streak;
};

activitySchema.statics.generateDailyActivities = async function(userId) {
  const user = await mongoose.model('User').findById(userId);
  if (!user) throw new Error('User not found');
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  // Check if activities already generated for today
  const existingActivities = await this.find({
    user: userId,
    scheduledFor: { $gte: today }
  });
  
  if (existingActivities.length > 0) {
    return existingActivities;
  }
  
  // Generate personalized activities based on user profile and history
  const baseActivities = [
    {
      type: 'mood',
      title: 'Daily Check-in',
      description: 'Share how you\'re feeling today',
      points: 50,
      estimatedDuration: 2,
      priority: 'high'
    },
    {
      type: 'mindfulness',
      title: 'Mindful Breathing',
      description: 'Take 5 minutes to center yourself',
      points: 75,
      estimatedDuration: 5,
      priority: 'medium'
    },
    {
      type: 'exercise',
      title: 'Get Moving',
      description: 'Take a walk or do light exercise',
      points: 100,
      estimatedDuration: 15,
      priority: 'medium'
    },
    {
      type: 'study',
      title: 'Focus Session',
      description: 'Complete a focused study block',
      points: 125,
      estimatedDuration: 25,
      priority: 'medium'
    }
  ];
  
  // Customize based on user's primary concerns
  if (user.primaryConcerns && user.primaryConcerns.includes('stress')) {
    baseActivities.push({
      type: 'mindfulness',
      title: 'Stress Relief Exercise',
      description: 'Practice progressive muscle relaxation',
      points: 100,
      estimatedDuration: 10,
      priority: 'high'
    });
  }
  
  if (user.primaryConcerns && user.primaryConcerns.includes('sleep')) {
    baseActivities.push({
      type: 'mindfulness',
      title: 'Evening Wind-down',
      description: 'Prepare your mind for better sleep',
      points: 75,
      estimatedDuration: 8,
      priority: 'medium'
    });
  }
  
  // Create activities
  const activities = await Promise.all(
    baseActivities.map(activity => 
      this.create({
        ...activity,
        user: userId,
        scheduledFor: new Date(),
        source: 'system_generated'
      })
    )
  );
  
  return activities;
};

export default mongoose.model('Activity', activitySchema);