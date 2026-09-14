import mongoose from 'mongoose';

const therapeuticJournalSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  promptId: {
    type: String,
    required: true,
    index: true
  },
  promptTitle: {
    type: String,
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: [
      'emotion_processing',
      'anxiety_depression', 
      'mindfulness_gratitude',
      'cbt_therapy',
      'trauma_healing',
      'relationship_dynamics'
    ],
    index: true
  },
  responses: {
    type: Map,
    of: String,
    required: true,
    validate: {
      validator: function(v) {
        if (!v || v.size === 0) return false;
        
        // Validate each response in the map
        for (const [key, value] of v) {
          if (!value || typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 5000) {
            return false;
          }
        }
        return true;
      },
      message: 'Each response must be between 10 and 5000 characters and at least one response is required'
    }
  },
  questions: {
    type: Map,
    of: String,
    required: true,
    validate: {
      validator: function(v) {
        if (!v || v.size === 0) return false;
        
        // Validate each question in the map
        for (const [key, value] of v) {
          if (!value || typeof value !== 'string' || value.trim().length < 5 || value.trim().length > 1000) {
            return false;
          }
        }
        return true;
      },
      message: 'Each question must be between 5 and 1000 characters and at least one question is required'
    }
  },
  timeSpent: {
    type: Number,
    required: true,
    min: 0
  },
  moodBefore: {
    type: Number,
    min: 1,
    max: 5
  },
  moodAfter: {
    type: Number,
    min: 1,
    max: 5
  },
  insights: {
    type: String,
    maxlength: 2000
  },
  nextSteps: {
    type: String,
    maxlength: 1000
  },
  sessionDate: {
    type: String, // YYYY-MM-DD format for easy querying
    required: true,
    index: true
  },
  // Enhanced metadata for therapy analysis
  emotionalTags: [{
    type: String,
    enum: ['hopeful', 'anxious', 'grateful', 'frustrated', 'calm', 'stressed', 'confident', 'overwhelmed', 'peaceful', 'excited', 'sad', 'angry', 'content', 'worried', 'motivated']
  }],
  therapyGoals: [{
    type: String,
    enum: ['stress_management', 'emotion_regulation', 'sleep_improvement', 'relationship_skills', 'academic_performance', 'self_esteem', 'anxiety_reduction', 'depression_support', 'mindfulness_practice', 'trauma_processing']
  }],
  progressRating: {
    type: Number,
    min: 1,
    max: 10,
    default: 5
  },
  difficultyLevel: {
    type: Number,
    min: 1,
    max: 5,
    default: 3
  },
  isPrivate: {
    type: Boolean,
    default: false
  },
  flaggedForReview: {
    type: Boolean,
    default: false
  },
  reviewNotes: {
    type: String,
    maxlength: 500
  }
}, {
  timestamps: true,
  toJSON: { 
    virtuals: true,
    transform: function(doc, ret) {
      // Convert Map to Object for JSON response
      if (ret.responses && ret.responses instanceof Map) {
        ret.responses = Object.fromEntries(ret.responses);
      }
      if (ret.questions && ret.questions instanceof Map) {
        ret.questions = Object.fromEntries(ret.questions);
      }
      return ret;
    }
  },
  toObject: { virtuals: true }
});

// Compound indexes for efficient queries
therapeuticJournalSchema.index({ userId: 1, sessionDate: -1 });
therapeuticJournalSchema.index({ userId: 1, category: 1, createdAt: -1 });
therapeuticJournalSchema.index({ userId: 1, promptId: 1, sessionDate: 1 }, { unique: true });
therapeuticJournalSchema.index({ userId: 1, emotionalTags: 1 });
therapeuticJournalSchema.index({ userId: 1, therapyGoals: 1 });
therapeuticJournalSchema.index({ flaggedForReview: 1 });

// Virtual for formatted creation date
therapeuticJournalSchema.virtual('formattedDate').get(function() {
  return this.createdAt.toLocaleDateString();
});

// Static method to get user's streak
therapeuticJournalSchema.statics.calculateStreak = async function(userId) {
  const entries = await this.find({ userId })
    .distinct('sessionDate')
    .sort({ sessionDate: -1 });

  if (entries.length === 0) return 0;

  let streak = 0;
  const today = new Date();
  const currentDate = new Date(today);

  for (let i = 0; i < 365; i++) {
    const dateString = currentDate.toISOString().split('T')[0];
    
    if (entries.includes(dateString)) {
      streak++;
    } else if (i === 0) {
      // No entry today, check if yesterday exists
      currentDate.setDate(currentDate.getDate() - 1);
      const yesterdayString = currentDate.toISOString().split('T')[0];
      if (entries.includes(yesterdayString)) {
        streak = 1;
        currentDate.setDate(currentDate.getDate() - 1);
        continue;
      } else {
        break;
      }
    } else {
      break; // Gap found, streak ends
    }

    currentDate.setDate(currentDate.getDate() - 1);
  }

  return streak;
};

// Static method to get analytics
therapeuticJournalSchema.statics.getAnalytics = async function(userId, timeframe = 'month') {
  const startDate = new Date();
  
  switch (timeframe) {
    case 'week':
      startDate.setDate(startDate.getDate() - 7);
      break;
    case 'month':
      startDate.setDate(startDate.getDate() - 30);
      break;
    case 'all':
    default:
      startDate.setFullYear(2020); // Far enough back
      break;
  }

  const entries = await this.find({
    userId,
    createdAt: { $gte: startDate }
  }).sort({ createdAt: -1 });

  const totalEntries = entries.length;
  const totalTimeSpent = entries.reduce((sum, entry) => sum + entry.timeSpent, 0);
  const averageSessionTime = totalEntries > 0 ? Math.round(totalTimeSpent / totalEntries) : 0;

  // Category usage
  const categoriesUsed = {};
  entries.forEach(entry => {
    categoriesUsed[entry.category] = (categoriesUsed[entry.category] || 0) + 1;
  });

  // Weekly progress (last 7 days)
  const weeklyProgress = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const dateString = date.toISOString().split('T')[0];
    
    const dayEntries = entries.filter(entry => entry.sessionDate === dateString);
    weeklyProgress.push(dayEntries.length);
  }

  // Mood trends
  const moodBefore = entries.filter(e => e.moodBefore).map(e => e.moodBefore);
  const moodAfter = entries.filter(e => e.moodAfter).map(e => e.moodAfter);

  // Get current and longest streak
  const currentStreak = await this.calculateStreak(userId);
  const longestStreak = await this.getLongestStreak(userId);

  // Generate insights
  const insights = this.generateInsights(entries, categoriesUsed, currentStreak);

  return {
    totalEntries,
    totalTimeSpent,
    averageSessionTime,
    currentStreak,
    longestStreak,
    categoriesUsed,
    weeklyProgress,
    moodTrends: { before: moodBefore, after: moodAfter },
    recentEntries: entries.slice(0, 5),
    insights
  };
};

// Static method to get longest streak
therapeuticJournalSchema.statics.getLongestStreak = async function(userId) {
  const allDates = await this.find({ userId })
    .distinct('sessionDate')
    .sort();

  if (allDates.length === 0) return 0;

  let longestStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < allDates.length; i++) {
    const prevDate = new Date(allDates[i - 1]);
    const currDate = new Date(allDates[i]);
    
    // Check if dates are consecutive
    const dayDiff = Math.floor((currDate - prevDate) / (1000 * 60 * 60 * 24));
    
    if (dayDiff === 1) {
      currentStreak++;
      longestStreak = Math.max(longestStreak, currentStreak);
    } else {
      currentStreak = 1;
    }
  }

  return longestStreak;
};

// Static method to generate insights
therapeuticJournalSchema.statics.generateInsights = function(entries, categoriesUsed, streak) {
  const insights = [];

  // Streak insights
  if (streak >= 7) {
    insights.push(`🔥 Amazing! You've maintained a ${streak}-day therapeutic journaling streak. This consistency is building strong emotional awareness habits.`);
  } else if (streak >= 3) {
    insights.push(`🌱 Great start! Your ${streak}-day streak shows you're building a healthy journaling practice. Keep it up!`);
  }

  // Category insights
  const mostUsedCategory = Object.entries(categoriesUsed).reduce((a, b) => a[1] > b[1] ? a : b, ['', 0]);
  if (mostUsedCategory[1] > 0) {
    const categoryNames = {
      'emotion_processing': 'emotion processing',
      'anxiety_depression': 'anxiety & depression support',
      'mindfulness_gratitude': 'mindfulness & gratitude',
      'cbt_therapy': 'CBT therapy techniques',
      'trauma_healing': 'trauma healing work',
      'relationship_dynamics': 'relationship skills'
    };
    insights.push(`🎯 You've been focusing most on ${categoryNames[mostUsedCategory[0]] || mostUsedCategory[0]} prompts. This suggests you're actively working on this area of wellness.`);
  }

  // Mood improvement insights
  const moodEntries = entries.filter(e => e.moodBefore && e.moodAfter);
  if (moodEntries.length > 2) {
    const avgBefore = moodEntries.reduce((sum, e) => sum + e.moodBefore, 0) / moodEntries.length;
    const avgAfter = moodEntries.reduce((sum, e) => sum + e.moodAfter, 0) / moodEntries.length;
    
    if (avgAfter > avgBefore + 0.5) {
      insights.push(`📈 Your mood consistently improves after journaling sessions. This shows therapeutic journaling is having a positive impact on your emotional state.`);
    }
  }

  // Emotional pattern insights
  const allEmotionalTags = entries.flatMap(e => e.emotionalTags || []);
  if (allEmotionalTags.length > 0) {
    const emotionalFreq = allEmotionalTags.reduce((acc, tag) => {
      acc[tag] = (acc[tag] || 0) + 1;
      return acc;
    }, {});
    const mostFrequentEmotion = Object.entries(emotionalFreq).reduce((a, b) => a[1] > b[1] ? a : b);
    insights.push(`💭 Your most frequent emotional theme is '${mostFrequentEmotion[0]}'. Recognizing patterns helps build emotional intelligence.`);
  }

  // Progress trends
  const progressRatings = entries.filter(e => e.progressRating).map(e => e.progressRating);
  if (progressRatings.length >= 5) {
    const recentProgress = progressRatings.slice(-3).reduce((a, b) => a + b, 0) / 3;
    const earlierProgress = progressRatings.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
    
    if (recentProgress > earlierProgress + 1) {
      insights.push(`📊 Your self-reported progress has been trending upward. You're growing stronger through this therapeutic work.`);
    }
  }

  // Entry frequency insights
  if (entries.length >= 10) {
    insights.push(`📚 With ${entries.length} therapeutic journal entries, you're building a valuable record of your emotional journey and growth patterns.`);
  }

  // Time investment insights
  const totalHours = entries.reduce((sum, entry) => sum + (entry.timeSpent || 0), 0) / 3600;
  if (totalHours >= 2) {
    insights.push(`⏰ You've invested ${totalHours.toFixed(1)} hours in therapeutic journaling. This mindful self-reflection time is an investment in your mental health.`);
  }

  return insights;
};

// Advanced analytics for therapy goal tracking
therapeuticJournalSchema.statics.getTherapyGoalProgress = async function(userId, timeframe = 'month') {
  const startDate = new Date();
  if (timeframe === 'week') startDate.setDate(startDate.getDate() - 7);
  else if (timeframe === 'month') startDate.setDate(startDate.getDate() - 30);
  else startDate.setFullYear(2020);

  const entries = await this.find({
    userId,
    createdAt: { $gte: startDate }
  });

  const goalProgress = {};
  const allGoals = ['stress_management', 'emotion_regulation', 'sleep_improvement', 'relationship_skills', 'academic_performance', 'self_esteem', 'anxiety_reduction', 'depression_support', 'mindfulness_practice', 'trauma_processing'];

  allGoals.forEach(goal => {
    const goalEntries = entries.filter(e => e.therapyGoals && e.therapyGoals.includes(goal));
    const avgProgress = goalEntries.length > 0 
      ? goalEntries.reduce((sum, e) => sum + (e.progressRating || 5), 0) / goalEntries.length 
      : 0;
    
    goalProgress[goal] = {
      sessions: goalEntries.length,
      averageProgress: avgProgress,
      trend: this.calculateGoalTrend(goalEntries)
    };
  });

  return goalProgress;
};

// Calculate trend for specific therapy goal
therapeuticJournalSchema.statics.calculateGoalTrend = function(goalEntries) {
  if (goalEntries.length < 3) return 'insufficient_data';
  
  const sortedEntries = goalEntries.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const firstHalf = sortedEntries.slice(0, Math.floor(sortedEntries.length / 2));
  const secondHalf = sortedEntries.slice(Math.floor(sortedEntries.length / 2));
  
  const firstAvg = firstHalf.reduce((sum, e) => sum + (e.progressRating || 5), 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((sum, e) => sum + (e.progressRating || 5), 0) / secondHalf.length;
  
  if (secondAvg > firstAvg + 0.5) return 'improving';
  if (secondAvg < firstAvg - 0.5) return 'declining';
  return 'stable';
};

// Emotional pattern analysis
therapeuticJournalSchema.statics.getEmotionalPatterns = async function(userId, timeframe = 'month') {
  const startDate = new Date();
  if (timeframe === 'week') startDate.setDate(startDate.getDate() - 7);
  else if (timeframe === 'month') startDate.setDate(startDate.getDate() - 30);
  else startDate.setFullYear(2020);

  const entries = await this.find({
    userId,
    createdAt: { $gte: startDate },
    emotionalTags: { $exists: true, $ne: [] }
  });

  const emotionalFrequency = {};
  const emotionalCorrelations = {};

  entries.forEach(entry => {
    if (entry.emotionalTags) {
      entry.emotionalTags.forEach(tag => {
        emotionalFrequency[tag] = (emotionalFrequency[tag] || 0) + 1;
        
        // Track mood correlations
        if (entry.moodAfter) {
          if (!emotionalCorrelations[tag]) emotionalCorrelations[tag] = [];
          emotionalCorrelations[tag].push(entry.moodAfter);
        }
      });
    }
  });

  // Calculate average mood for each emotional tag
  Object.keys(emotionalCorrelations).forEach(tag => {
    const moods = emotionalCorrelations[tag];
    emotionalCorrelations[tag] = moods.reduce((sum, mood) => sum + mood, 0) / moods.length;
  });

  return {
    frequency: emotionalFrequency,
    moodCorrelations: emotionalCorrelations,
    totalEmotionalEntries: entries.length
  };
};

export default mongoose.model('TherapeuticJournal', therapeuticJournalSchema);