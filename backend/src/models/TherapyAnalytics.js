import mongoose from 'mongoose';

const therapyAnalyticsSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
    index: true
  },
  
  // Overall therapy engagement metrics
  totalSessions: {
    type: Number,
    default: 0
  },
  totalTimeSpent: {
    type: Number,
    default: 0 // in seconds
  },
  currentStreak: {
    type: Number,
    default: 0
  },
  longestStreak: {
    type: Number,
    default: 0
  },
  lastSessionDate: {
    type: String // YYYY-MM-DD format
  },
  
  // Category engagement
  categoryStats: {
    emotion_processing: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      totalTimeSpent: { type: Number, default: 0 }
    },
    anxiety_depression: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      totalTimeSpent: { type: Number, default: 0 }
    },
    mindfulness_gratitude: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      totalTimeSpent: { type: Number, default: 0 }
    },
    cbt_therapy: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      totalTimeSpent: { type: Number, default: 0 }
    },
    trauma_healing: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      totalTimeSpent: { type: Number, default: 0 }
    },
    relationship_dynamics: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      totalTimeSpent: { type: Number, default: 0 }
    }
  },
  
  // Therapy goal progress
  therapyGoalProgress: {
    stress_management: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    emotion_regulation: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    sleep_improvement: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    relationship_skills: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    academic_performance: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    self_esteem: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    anxiety_reduction: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    depression_support: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    mindfulness_practice: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    },
    trauma_processing: {
      sessions: { type: Number, default: 0 },
      averageProgress: { type: Number, default: 0 },
      trend: { type: String, enum: ['improving', 'stable', 'declining', 'insufficient_data'], default: 'insufficient_data' }
    }
  },
  
  // Emotional patterns summary
  emotionalPatterns: {
    mostFrequent: {
      emotion: String,
      frequency: { type: Number, default: 0 }
    },
    moodTrends: {
      averageBefore: { type: Number, default: 0 },
      averageAfter: { type: Number, default: 0 },
      improvement: { type: Number, default: 0 } // percentage improvement
    }
  },
  
  // Wellness milestones
  milestones: [{
    type: {
      type: String,
      enum: ['first_session', 'week_streak', 'month_streak', 'category_completion', 'mood_improvement', 'goal_achievement']
    },
    achievedAt: Date,
    data: mongoose.Schema.Types.Mixed
  }],
  
  // Last calculated date for incremental updates
  lastCalculated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for total therapy hours
therapyAnalyticsSchema.virtual('totalHours').get(function() {
  return Math.round((this.totalTimeSpent / 3600) * 10) / 10;
});

// Virtual for average session time
therapyAnalyticsSchema.virtual('averageSessionTime').get(function() {
  return this.totalSessions > 0 ? Math.round(this.totalTimeSpent / this.totalSessions) : 0;
});

// Static method to update analytics for a user
therapyAnalyticsSchema.statics.updateUserAnalytics = async function(userId) {
  const TherapeuticJournal = mongoose.model('TherapeuticJournal');
  
  // Get all entries for user
  const entries = await TherapeuticJournal.find({ userId }).sort({ createdAt: 1 });
  
  if (entries.length === 0) {
    return await this.findOneAndUpdate(
      { userId },
      { userId, lastCalculated: new Date() },
      { upsert: true, new: true }
    );
  }
  
  // Calculate basic metrics
  const totalSessions = entries.length;
  const totalTimeSpent = entries.reduce((sum, entry) => sum + (entry.timeSpent || 0), 0);
  const lastSessionDate = entries[entries.length - 1].sessionDate;
  
  // Calculate streaks
  const currentStreak = await TherapeuticJournal.calculateStreak(userId);
  const longestStreak = await TherapeuticJournal.getLongestStreak(userId);
  
  // Calculate category stats
  const categoryStats = {};
  const categories = ['emotion_processing', 'anxiety_depression', 'mindfulness_gratitude', 'cbt_therapy', 'trauma_healing', 'relationship_dynamics'];
  
  categories.forEach(category => {
    const categoryEntries = entries.filter(e => e.category === category);
    const progressRatings = categoryEntries.filter(e => e.progressRating).map(e => e.progressRating);
    
    categoryStats[category] = {
      sessions: categoryEntries.length,
      averageProgress: progressRatings.length > 0 
        ? progressRatings.reduce((sum, rating) => sum + rating, 0) / progressRatings.length 
        : 0,
      totalTimeSpent: categoryEntries.reduce((sum, entry) => sum + (entry.timeSpent || 0), 0)
    };
  });
  
  // Calculate therapy goal progress
  const therapyGoalProgress = {};
  const goals = ['stress_management', 'emotion_regulation', 'sleep_improvement', 'relationship_skills', 'academic_performance', 'self_esteem', 'anxiety_reduction', 'depression_support', 'mindfulness_practice', 'trauma_processing'];
  
  goals.forEach(goal => {
    const goalEntries = entries.filter(e => e.therapyGoals && e.therapyGoals.includes(goal));
    const progressRatings = goalEntries.filter(e => e.progressRating).map(e => e.progressRating);
    
    therapyGoalProgress[goal] = {
      sessions: goalEntries.length,
      averageProgress: progressRatings.length > 0 
        ? progressRatings.reduce((sum, rating) => sum + rating, 0) / progressRatings.length 
        : 0,
      trend: this.calculateTrend(goalEntries)
    };
  });
  
  // Calculate emotional patterns
  const allEmotionalTags = entries.flatMap(e => e.emotionalTags || []);
  const emotionalFreq = allEmotionalTags.reduce((acc, tag) => {
    acc[tag] = (acc[tag] || 0) + 1;
    return acc;
  }, {});
  
  const mostFrequent = Object.entries(emotionalFreq).length > 0 
    ? Object.entries(emotionalFreq).reduce((a, b) => a[1] > b[1] ? a : b)
    : ['', 0];
  
  // Calculate mood trends
  const moodEntries = entries.filter(e => e.moodBefore && e.moodAfter);
  const averageBefore = moodEntries.length > 0 
    ? moodEntries.reduce((sum, e) => sum + e.moodBefore, 0) / moodEntries.length 
    : 0;
  const averageAfter = moodEntries.length > 0 
    ? moodEntries.reduce((sum, e) => sum + e.moodAfter, 0) / moodEntries.length 
    : 0;
  const improvement = averageBefore > 0 ? ((averageAfter - averageBefore) / averageBefore) * 100 : 0;
  
  // Check for new milestones
  const existingAnalytics = await this.findOne({ userId });
  const milestones = existingAnalytics ? [...existingAnalytics.milestones] : [];
  
  // Add milestone for first session
  if (!milestones.find(m => m.type === 'first_session') && totalSessions >= 1) {
    milestones.push({
      type: 'first_session',
      achievedAt: entries[0].createdAt,
      data: { sessionDate: entries[0].sessionDate }
    });
  }
  
  // Add milestone for week streak
  if (!milestones.find(m => m.type === 'week_streak') && currentStreak >= 7) {
    milestones.push({
      type: 'week_streak',
      achievedAt: new Date(),
      data: { streak: currentStreak }
    });
  }
  
  // Update analytics
  return await this.findOneAndUpdate(
    { userId },
    {
      userId,
      totalSessions,
      totalTimeSpent,
      currentStreak,
      longestStreak,
      lastSessionDate,
      categoryStats,
      therapyGoalProgress,
      emotionalPatterns: {
        mostFrequent: {
          emotion: mostFrequent[0],
          frequency: mostFrequent[1]
        },
        moodTrends: {
          averageBefore: Math.round(averageBefore * 10) / 10,
          averageAfter: Math.round(averageAfter * 10) / 10,
          improvement: Math.round(improvement * 10) / 10
        }
      },
      milestones,
      lastCalculated: new Date()
    },
    { upsert: true, new: true }
  );
};

// Helper method to calculate trend
therapyAnalyticsSchema.statics.calculateTrend = function(entries) {
  if (entries.length < 3) return 'insufficient_data';
  
  const sortedEntries = entries.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const progressRatings = sortedEntries.filter(e => e.progressRating).map(e => e.progressRating);
  
  if (progressRatings.length < 3) return 'insufficient_data';
  
  const firstHalf = progressRatings.slice(0, Math.floor(progressRatings.length / 2));
  const secondHalf = progressRatings.slice(Math.floor(progressRatings.length / 2));
  
  const firstAvg = firstHalf.reduce((sum, rating) => sum + rating, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((sum, rating) => sum + rating, 0) / secondHalf.length;
  
  if (secondAvg > firstAvg + 0.5) return 'improving';
  if (secondAvg < firstAvg - 0.5) return 'declining';
  return 'stable';
};

export default mongoose.model('TherapyAnalytics', therapyAnalyticsSchema);