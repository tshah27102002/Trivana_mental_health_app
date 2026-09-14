import mongoose from 'mongoose';

const wellnessMetricSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  date: {
    type: Date,
    required: true,
    index: true
  },
  
  // Core Wellness Metrics
  metrics: {
    mood: {
      current: {
        type: Number,
        min: 1,
        max: 10
      },
      entries: [{
        value: Number,
        timestamp: Date,
        context: String
      }],
      average: Number,
      trend: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    },
    
    stress: {
      current: {
        type: Number,
        min: 1,
        max: 10
      },
      average: Number,
      trend: {
        type: String,
        enum: ['up', 'down', 'stable']
      },
      triggers: [String]
    },
    
    energy: {
      current: {
        type: Number,
        min: 1,
        max: 10
      },
      average: Number,
      trend: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    },
    
    focus: {
      current: {
        type: Number,
        min: 1,
        max: 10
      },
      average: Number,
      trend: {
        type: String,
        enum: ['up', 'down', 'stable']
      },
      sessionData: [{
        duration: Number, // minutes
        quality: Number, // 1-10
        subject: String,
        timestamp: Date
      }]
    },
    
    sleep: {
      hours: Number,
      quality: {
        type: Number,
        min: 1,
        max: 10
      },
      bedtime: Date,
      wakeTime: Date,
      pattern: String
    },
    
    social: {
      interactions: Number,
      quality: {
        type: Number,
        min: 1,
        max: 10
      },
      contexts: [String]
    },
    
    exercise: {
      duration: Number, // minutes
      intensity: {
        type: String,
        enum: ['low', 'moderate', 'high']
      },
      type: String,
      frequency: Number // times per week
    }
  },
  
  // Activity Summary
  activitySummary: {
    total: Number,
    completed: Number,
    completionRate: Number,
    pointsEarned: Number,
    streakCount: Number,
    categories: {
      wellness: Number,
      academic: Number,
      social: Number,
      mindfulness: Number
    }
  },
  
  // Behavioral Patterns
  patterns: {
    peakProductivityHours: [Number],
    mostActiveDay: String,
    preferredActivityTypes: [String],
    averageSessionDuration: Number,
    consistencyScore: Number // 0-100
  },
  
  // Insights & Recommendations
  insights: [{
    type: {
      type: String,
      enum: ['trend', 'achievement', 'concern', 'recommendation']
    },
    title: String,
    description: String,
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    actionable: Boolean,
    priority: {
      type: String,
      enum: ['low', 'medium', 'high']
    },
    generatedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Goals & Progress
  goals: [{
    type: String,
    target: Number,
    current: Number,
    deadline: Date,
    achieved: Boolean,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Wellness Score Calculation
  wellnessScore: {
    overall: {
      type: Number,
      min: 0,
      max: 100
    },
    breakdown: {
      mental: Number,
      physical: Number,
      social: Number,
      academic: Number
    },
    previousScore: Number,
    improvement: Number
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound indexes
wellnessMetricSchema.index({ user: 1, date: -1 });
wellnessMetricSchema.index({ user: 1, 'wellnessScore.overall': -1 });

// Virtuals
wellnessMetricSchema.virtual('improvementPercentage').get(function() {
  if (!this.wellnessScore.previousScore || this.wellnessScore.previousScore === 0) {
    return 0;
  }
  return ((this.wellnessScore.overall - this.wellnessScore.previousScore) / this.wellnessScore.previousScore) * 100;
});

wellnessMetricSchema.virtual('weeklyTrend').get(function() {
  const current = this.wellnessScore.overall;
  const previous = this.wellnessScore.previousScore;
  
  if (!previous) return 'stable';
  
  const change = current - previous;
  if (change > 5) return 'up';
  if (change < -5) return 'down';
  return 'stable';
});

// Methods
wellnessMetricSchema.methods.calculateWellnessScore = function() {
  const metrics = this.metrics;
  
  // Mental health score (mood, stress)
  const mentalScore = (
    (metrics.mood?.average || 5) * 0.6 +
    ((10 - (metrics.stress?.average || 5)) * 0.4)
  ) * 10;
  
  // Physical health score (exercise, sleep)
  const physicalScore = (
    (metrics.energy?.average || 5) * 0.4 +
    (metrics.sleep?.quality || 5) * 0.3 +
    ((metrics.exercise?.frequency || 2) / 7 * 10) * 0.3
  ) * 10;
  
  // Social score
  const socialScore = (metrics.social?.quality || 5) * 10;
  
  // Academic score (focus, productivity)
  const academicScore = (
    (metrics.focus?.average || 5) * 0.7 +
    (this.patterns?.consistencyScore || 50) / 10 * 0.3
  ) * 10;
  
  // Overall weighted score
  const overallScore = (
    mentalScore * 0.4 +
    physicalScore * 0.3 +
    socialScore * 0.15 +
    academicScore * 0.15
  );
  
  this.wellnessScore = {
    overall: Math.round(Math.min(Math.max(overallScore, 0), 100)),
    breakdown: {
      mental: Math.round(Math.min(Math.max(mentalScore, 0), 100)),
      physical: Math.round(Math.min(Math.max(physicalScore, 0), 100)),
      social: Math.round(Math.min(Math.max(socialScore, 0), 100)),
      academic: Math.round(Math.min(Math.max(academicScore, 0), 100))
    },
    previousScore: this.wellnessScore?.overall || 0,
    improvement: 0
  };
  
  // Calculate improvement
  if (this.wellnessScore.previousScore > 0) {
    this.wellnessScore.improvement = this.wellnessScore.overall - this.wellnessScore.previousScore;
  }
  
  return this.wellnessScore;
};

wellnessMetricSchema.methods.generateInsights = function() {
  const insights = [];
  const metrics = this.metrics;
  const score = this.wellnessScore;
  
  // Mood trend insights
  if (metrics.mood?.trend === 'up') {
    insights.push({
      type: 'trend',
      title: 'Mood Improvement',
      description: 'Your mood has been trending upward! Keep up the great work.',
      confidence: 0.8,
      actionable: false,
      priority: 'medium'
    });
  } else if (metrics.mood?.trend === 'down') {
    insights.push({
      type: 'concern',
      title: 'Mood Decline',
      description: 'Your mood has been declining. Consider reaching out for support or trying stress-relief activities.',
      confidence: 0.9,
      actionable: true,
      priority: 'high'
    });
  }
  
  // Stress insights
  if (metrics.stress?.average > 7) {
    insights.push({
      type: 'concern',
      title: 'High Stress Levels',
      description: 'Your stress levels are consistently high. Try incorporating more mindfulness activities.',
      confidence: 0.85,
      actionable: true,
      priority: 'high'
    });
  }
  
  // Exercise insights
  if (metrics.exercise?.frequency < 2) {
    insights.push({
      type: 'recommendation',
      title: 'Increase Physical Activity',
      description: 'Consider adding more exercise to your routine. Even 15 minutes of walking can help.',
      confidence: 0.7,
      actionable: true,
      priority: 'medium'
    });
  }
  
  // Sleep insights
  if (metrics.sleep?.hours < 7) {
    insights.push({
      type: 'recommendation',
      title: 'Improve Sleep Duration',
      description: 'Aim for 7-9 hours of sleep per night for optimal wellness.',
      confidence: 0.9,
      actionable: true,
      priority: 'high'
    });
  }
  
  // Academic performance
  if (metrics.focus?.average < 6) {
    insights.push({
      type: 'recommendation',
      title: 'Enhance Focus',
      description: 'Try the Pomodoro technique or environment changes to improve concentration.',
      confidence: 0.75,
      actionable: true,
      priority: 'medium'
    });
  }
  
  // Overall wellness score insights
  if (score.overall >= 80) {
    insights.push({
      type: 'achievement',
      title: 'Excellent Wellness Score',
      description: 'You\'re maintaining excellent overall wellness! Keep it up.',
      confidence: 1.0,
      actionable: false,
      priority: 'low'
    });
  } else if (score.overall < 50) {
    insights.push({
      type: 'concern',
      title: 'Wellness Score Needs Attention',
      description: 'Your overall wellness score suggests room for improvement. Focus on consistency.',
      confidence: 0.8,
      actionable: true,
      priority: 'high'
    });
  }
  
  this.insights = insights;
  return insights;
};

// Statics
wellnessMetricSchema.statics.generateDailyMetrics = async function(userId, date = new Date()) {
  const Activity = mongoose.model('Activity');
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  
  // Get activities for the day
  const activities = await Activity.find({
    user: userId,
    completedAt: { $gte: startOfDay, $lte: endOfDay }
  });
  
  // Get previous day's metrics for comparison
  const previousDay = new Date(date);
  previousDay.setDate(previousDay.getDate() - 1);
  const previousMetrics = await this.findOne({
    user: userId,
    date: previousDay
  });
  
  // Aggregate metrics from activities
  const moodEntries = activities
    .filter(a => a.data?.moodValue)
    .map(a => ({
      value: a.data.moodValue,
      timestamp: a.completedAt,
      context: a.description
    }));
  
  const focusSessions = activities
    .filter(a => a.type === 'study' && a.data?.focusLevel)
    .map(a => ({
      duration: a.actualDuration || a.estimatedDuration,
      quality: a.data.focusLevel,
      subject: a.data.subject,
      timestamp: a.completedAt
    }));
  
  const exerciseActivities = activities.filter(a => a.type === 'exercise');
  
  // Calculate trends
  const calculateTrend = (current, previous) => {
    if (!previous) return 'stable';
    const change = current - previous;
    if (change > 0.5) return 'up';
    if (change < -0.5) return 'down';
    return 'stable';
  };
  
  const currentMoodAvg = moodEntries.length > 0 
    ? moodEntries.reduce((sum, entry) => sum + entry.value, 0) / moodEntries.length 
    : null;
    
  const previousMoodAvg = previousMetrics?.metrics?.mood?.average;
  
  const metrics = {
    mood: {
      current: moodEntries.length > 0 ? moodEntries[moodEntries.length - 1].value : null,
      entries: moodEntries,
      average: currentMoodAvg,
      trend: calculateTrend(currentMoodAvg, previousMoodAvg)
    },
    
    stress: {
      current: null, // Will be updated based on user input
      average: null,
      trend: 'stable'
    },
    
    energy: {
      current: null,
      average: null,
      trend: 'stable'
    },
    
    focus: {
      current: focusSessions.length > 0 ? focusSessions[focusSessions.length - 1].quality : null,
      average: focusSessions.length > 0 
        ? focusSessions.reduce((sum, session) => sum + session.quality, 0) / focusSessions.length 
        : null,
      trend: 'stable',
      sessionData: focusSessions
    },
    
    exercise: {
      duration: exerciseActivities.reduce((sum, activity) => 
        sum + (activity.actualDuration || activity.estimatedDuration || 0), 0),
      intensity: exerciseActivities.length > 0 ? exerciseActivities[0].data?.intensity : null,
      type: exerciseActivities.length > 0 ? exerciseActivities[0].data?.exerciseType : null,
      frequency: exerciseActivities.length
    }
  };
  
  // Activity summary
  const completedActivities = activities.filter(a => a.completed);
  const activitySummary = {
    total: activities.length,
    completed: completedActivities.length,
    completionRate: activities.length > 0 ? completedActivities.length / activities.length : 0,
    pointsEarned: completedActivities.reduce((sum, a) => sum + (a.points || 0), 0),
    streakCount: await Activity.getCompletionStreak(userId),
    categories: {
      wellness: completedActivities.filter(a => a.category === 'wellness').length,
      academic: completedActivities.filter(a => a.category === 'academic').length,
      social: completedActivities.filter(a => a.category === 'social').length,
      mindfulness: completedActivities.filter(a => a.type === 'mindfulness').length
    }
  };
  
  // Create or update daily metrics
  const dailyMetrics = await this.findOneAndUpdate(
    { user: userId, date: startOfDay },
    {
      user: userId,
      date: startOfDay,
      metrics,
      activitySummary,
      patterns: await this.calculatePatterns(userId, activities),
      updatedAt: new Date()
    },
    { upsert: true, new: true }
  );
  
  // Calculate wellness score and generate insights
  dailyMetrics.calculateWellnessScore();
  dailyMetrics.generateInsights();
  
  return await dailyMetrics.save();
};

wellnessMetricSchema.statics.calculatePatterns = async function(userId, recentActivities) {
  const Activity = mongoose.model('Activity');
  
  // Get last 30 days of activities for pattern analysis
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  
  const historicalActivities = await Activity.find({
    user: userId,
    completed: true,
    completedAt: { $gte: thirtyDaysAgo }
  });
  
  // Calculate peak productivity hours
  const hourCounts = new Array(24).fill(0);
  historicalActivities.forEach(activity => {
    const hour = new Date(activity.completedAt).getHours();
    hourCounts[hour]++;
  });
  
  const maxCount = Math.max(...hourCounts);
  const peakHours = hourCounts
    .map((count, hour) => ({ hour, count }))
    .filter(item => item.count === maxCount)
    .map(item => item.hour);
  
  // Most active day
  const dayCounts = new Array(7).fill(0);
  historicalActivities.forEach(activity => {
    const day = new Date(activity.completedAt).getDay();
    dayCounts[day]++;
  });
  
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const mostActiveDay = dayNames[dayCounts.indexOf(Math.max(...dayCounts))];
  
  // Preferred activity types
  const typeCounts = {};
  historicalActivities.forEach(activity => {
    typeCounts[activity.type] = (typeCounts[activity.type] || 0) + 1;
  });
  
  const preferredTypes = Object.entries(typeCounts)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 3)
    .map(([type,]) => type);
  
  // Average session duration
  const durations = historicalActivities
    .filter(a => a.actualDuration)
    .map(a => a.actualDuration);
  
  const averageDuration = durations.length > 0 
    ? durations.reduce((sum, d) => sum + d, 0) / durations.length 
    : 0;
  
  // Consistency score (based on daily completion rate)
  const last7Days = new Array(7).fill(0).map((_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - i);
    return date;
  });
  
  const dailyCompletions = await Promise.all(
    last7Days.map(async date => {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      
      const dayActivities = await Activity.find({
        user: userId,
        scheduledFor: { $gte: startOfDay, $lte: endOfDay }
      });
      
      const completed = dayActivities.filter(a => a.completed).length;
      const total = dayActivities.length;
      
      return total > 0 ? completed / total : 0;
    })
  );
  
  const consistencyScore = dailyCompletions.reduce((sum, rate) => sum + rate, 0) / dailyCompletions.length * 100;
  
  return {
    peakProductivityHours: peakHours,
    mostActiveDay,
    preferredActivityTypes: preferredTypes,
    averageSessionDuration: Math.round(averageDuration),
    consistencyScore: Math.round(consistencyScore)
  };
};

wellnessMetricSchema.statics.getWeeklyOverview = async function(userId, startDate = new Date()) {
  const start = new Date(startDate);
  start.setDate(start.getDate() - start.getDay()); // Start of week
  start.setHours(0, 0, 0, 0);
  
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  
  const weeklyMetrics = await this.find({
    user: userId,
    date: { $gte: start, $lt: end }
  }).sort({ date: 1 });
  
  if (weeklyMetrics.length === 0) {
    return null;
  }
  
  // Aggregate weekly data
  const weeklyOverview = {
    weekStart: start,
    weekEnd: end,
    totalActivities: 0,
    totalPoints: 0,
    averageWellnessScore: 0,
    bestDay: null,
    improvementAreas: [],
    achievements: [],
    dailyBreakdown: weeklyMetrics.map(metric => ({
      date: metric.date,
      wellnessScore: metric.wellnessScore.overall,
      mood: metric.metrics.mood?.average,
      activitiesCompleted: metric.activitySummary.completed,
      pointsEarned: metric.activitySummary.pointsEarned
    }))
  };
  
  // Calculate aggregates
  weeklyOverview.totalActivities = weeklyMetrics.reduce((sum, m) => sum + m.activitySummary.total, 0);
  weeklyOverview.totalPoints = weeklyMetrics.reduce((sum, m) => sum + m.activitySummary.pointsEarned, 0);
  weeklyOverview.averageWellnessScore = weeklyMetrics.reduce((sum, m) => sum + m.wellnessScore.overall, 0) / weeklyMetrics.length;
  
  // Find best day
  const bestDayMetric = weeklyMetrics.reduce((best, current) => 
    current.wellnessScore.overall > best.wellnessScore.overall ? current : best
  );
  weeklyOverview.bestDay = {
    date: bestDayMetric.date,
    score: bestDayMetric.wellnessScore.overall
  };
  
  return weeklyOverview;
};

export default mongoose.model('WellnessMetric', wellnessMetricSchema);