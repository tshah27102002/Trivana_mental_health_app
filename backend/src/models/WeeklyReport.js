/* eslint-disable no-unused-vars */
import mongoose from 'mongoose';

const recommendationSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['intervention', 'assessment', 'professional', 'lifestyle']
  },
  priority: {
    type: String,
    required: true,
    enum: ['low', 'medium', 'high']
  },
  message: {
    type: String,
    required: true,
    maxlength: [500, 'Recommendation message cannot exceed 500 characters']
  },
  action: {
    type: String,
    maxlength: [200, 'Action cannot exceed 200 characters']
  },
  completed: {
    type: Boolean,
    default: false
  },
  completedAt: Date
}, { _id: false });

const weeklyReportSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  weekStart: {
    type: Date,
    required: true,
    index: true
  },
  weekEnd: {
    type: Date,
    required: true
  },
  sessions: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ChatSession'
  }],
  analytics: {
    totalSessions: {
      type: Number,
      default: 0
    },
    averageSessionLength: {
      type: Number, // in minutes
      default: 0
    },
    mood: {
      average: {
        type: Number,
        min: 1,
        max: 10
      },
      trend: {
        type: String,
        enum: ['improving', 'stable', 'declining'],
        default: 'stable'
      },
      consistency: {
        type: Number, // 0-1 score
        min: 0,
        max: 1
      }
    },
    topics: [{
      topic: String,
      frequency: Number
    }],
    crisisEvents: {
      type: Number,
      default: 0
    },
    interventionsUsed: [{
      type: String,
      count: Number,
      effectiveness: Number // 0-1 score
    }],
    engagement: {
      totalMessages: Number,
      avgWordsPerMessage: Number,
      responseTime: Number // average response time in seconds
    }
  },
  recommendations: [recommendationSchema],
  riskLevel: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'low'
  },
  professionalReview: {
    required: {
      type: Boolean,
      default: false
    },
    completed: {
      type: Boolean,
      default: false
    },
    reviewedBy: {
      type: String // Professional ID or name
    },
    reviewedAt: Date,
    notes: String
  },
  isGenerated: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
weeklyReportSchema.index({ userId: 1, weekStart: -1 });
weeklyReportSchema.index({ riskLevel: 1, 'professionalReview.required': 1 });
weeklyReportSchema.index({ weekStart: -1, weekEnd: -1 });

// Virtual for week identifier
weeklyReportSchema.virtual('weekIdentifier').get(function() {
  const start = this.weekStart;
  const year = start.getFullYear();
  const week = Math.ceil((start.getTime() - new Date(year, 0, 1).getTime()) / (7 * 24 * 60 * 60 * 1000));
  return `${year}-W${week.toString().padStart(2, '0')}`;
});

// Static method to generate weekly report
weeklyReportSchema.statics.generateWeeklyReport = async function(userId, weekStart, weekEnd) {
  const ChatSession = mongoose.model('ChatSession');
  
  // Get all sessions for the week
  const sessions = await ChatSession.find({
    userId,
    startTime: { $gte: weekStart, $lte: weekEnd }
  }).sort({ startTime: 1 });

  if (sessions.length === 0) {
    return null; // No sessions, no report needed
  }

  // Calculate analytics
  const analytics = calculateWeeklyAnalytics(sessions);
  
  // Generate recommendations
  const recommendations = generateRecommendations(analytics, sessions);
  
  // Determine risk level
  const riskLevel = calculateRiskLevel(analytics, sessions);
  
  // Check if professional review is required
  const professionalReviewRequired = riskLevel === 'critical' || 
    analytics.crisisEvents > 0 || 
    (analytics.mood.average && analytics.mood.average < 4);

  const report = new this({
    userId,
    weekStart,
    weekEnd,
    sessions: sessions.map(s => s._id),
    analytics,
    recommendations,
    riskLevel,
    professionalReview: {
      required: professionalReviewRequired
    },
    isGenerated: true
  });

  return report.save();
};

// Static method to get user's reports
weeklyReportSchema.statics.getUserReports = function(userId, limit = 12) {
  return this.find({ userId })
    .sort({ weekStart: -1 })
    .limit(limit)
    .populate('sessions', 'startTime endTime metadata.messageCount crisis.detected');
};

// Static method to get reports requiring professional review
weeklyReportSchema.statics.getReportsForReview = function() {
  return this.find({
    'professionalReview.required': true,
    'professionalReview.completed': false
  })
  .sort({ weekStart: -1 })
  .populate('userId', 'firstName lastName email')
  .populate('sessions', 'crisis metadata');
};

// Instance method to mark recommendation as completed
weeklyReportSchema.methods.completeRecommendation = function(recommendationIndex) {
  if (this.recommendations[recommendationIndex]) {
    this.recommendations[recommendationIndex].completed = true;
    this.recommendations[recommendationIndex].completedAt = new Date();
    return this.save();
  }
  throw new Error('Recommendation not found');
};

// Instance method to mark professional review as completed
weeklyReportSchema.methods.completeProfessionalReview = function(reviewerId, notes) {
  this.professionalReview.completed = true;
  this.professionalReview.reviewedBy = reviewerId;
  this.professionalReview.reviewedAt = new Date();
  this.professionalReview.notes = notes;
  return this.save();
};

// Helper function to calculate weekly analytics
function calculateWeeklyAnalytics(sessions) {
  const totalSessions = sessions.length;
  
  // Calculate average session length
  const totalDuration = sessions.reduce((sum, session) => {
    return sum + (session.metadata.duration || 0);
  }, 0);
  const averageSessionLength = totalSessions > 0 ? Math.round(totalDuration / totalSessions / 60) : 0;

  // Calculate mood analytics
  const moodScores = sessions
    .filter(s => s.mood.initial !== undefined)
    .map(s => s.mood.initial);
  
  const averageMood = moodScores.length > 0 
    ? moodScores.reduce((sum, mood) => sum + mood, 0) / moodScores.length 
    : null;

  // Calculate mood trend
  let moodTrend = 'stable';
  if (moodScores.length >= 2) {
    const firstHalf = moodScores.slice(0, Math.floor(moodScores.length / 2));
    const secondHalf = moodScores.slice(Math.floor(moodScores.length / 2));
    
    const firstAvg = firstHalf.reduce((sum, mood) => sum + mood, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, mood) => sum + mood, 0) / secondHalf.length;
    
    const difference = secondAvg - firstAvg;
    if (difference > 0.5) moodTrend = 'improving';
    else if (difference < -0.5) moodTrend = 'declining';
  }

  // Calculate mood consistency
  let moodConsistency = 1;
  if (moodScores.length > 1) {
    const variance = moodScores.reduce((sum, mood) => {
      return sum + Math.pow(mood - averageMood, 2);
    }, 0) / moodScores.length;
    const standardDeviation = Math.sqrt(variance);
    moodConsistency = Math.max(0, 1 - (standardDeviation / 5));
  }

  // Calculate topic frequency
  const topicCount = {};
  sessions.forEach(session => {
    session.topics.forEach(topic => {
      topicCount[topic] = (topicCount[topic] || 0) + 1;
    });
  });
  
  const topics = Object.entries(topicCount)
    .map(([topic, frequency]) => ({ topic, frequency }))
    .sort((a, b) => b.frequency - a.frequency);

  // Count crisis events
  const crisisEvents = sessions.filter(s => s.crisis.detected).length;

  // Calculate intervention effectiveness
  const interventions = {};
  sessions.forEach(session => {
    session.crisis.interventions.forEach(intervention => {
      if (!interventions[intervention.type]) {
        interventions[intervention.type] = { count: 0, effective: 0 };
      }
      interventions[intervention.type].count++;
      if (intervention.effective === true) {
        interventions[intervention.type].effective++;
      }
    });
  });

  const interventionsUsed = Object.entries(interventions).map(([type, data]) => ({
    type,
    count: data.count,
    effectiveness: data.count > 0 ? data.effective / data.count : 0
  }));

  // Calculate engagement metrics
  const totalMessages = sessions.reduce((sum, s) => sum + s.metadata.messageCount, 0);
  const avgWordsPerMessage = sessions.length > 0 
    ? sessions.reduce((sum, s) => sum + s.metadata.wordsPerMessage, 0) / sessions.length 
    : 0;

  return {
    totalSessions,
    averageSessionLength,
    mood: {
      average: averageMood,
      trend: moodTrend,
      consistency: moodConsistency
    },
    topics,
    crisisEvents,
    interventionsUsed,
    engagement: {
      totalMessages,
      avgWordsPerMessage,
      responseTime: 0 // Can be calculated if we track response times
    }
  };
}

// Helper function to generate recommendations
function generateRecommendations(analytics, sessions) {
  const recommendations = [];

  // Mood-based recommendations
  if (analytics.mood.average && analytics.mood.average < 4) {
    recommendations.push({
      type: 'professional',
      priority: 'high',
      message: 'Your mood has been consistently low this week. Consider speaking with a counselor.',
      action: 'schedule_appointment'
    });
  } else if (analytics.mood.average && analytics.mood.average < 6) {
    recommendations.push({
      type: 'intervention',
      priority: 'medium',
      message: 'Try incorporating daily mood tracking and breathing exercises.',
      action: 'mood_tracking'
    });
  }

  // Crisis-based recommendations
  if (analytics.crisisEvents > 0) {
    recommendations.push({
      type: 'professional',
      priority: 'high',
      message: 'Crisis indicators detected. Please reach out to campus counseling services.',
      action: 'crisis_resources'
    });
  }

  // Topic-based recommendations
  const academicStressTopic = analytics.topics.find(t => t.topic === 'academic_stress');
  if (academicStressTopic && academicStressTopic.frequency >= 3) {
    recommendations.push({
      type: 'lifestyle',
      priority: 'medium',
      message: 'Academic stress seems to be a recurring theme. Consider time management strategies.',
      action: 'study_skills'
    });
  }

  const sleepTopic = analytics.topics.find(t => t.topic === 'sleep');
  if (sleepTopic && sleepTopic.frequency >= 2) {
    recommendations.push({
      type: 'assessment',
      priority: 'medium',
      message: 'Complete a sleep quality assessment to get personalized recommendations.',
      action: 'sleep_assessment'
    });
  }

  return recommendations;
}

// Helper function to calculate risk level
function calculateRiskLevel(analytics, sessions) {
  let riskScore = 0;

  // Crisis events contribute heavily to risk
  if (analytics.crisisEvents > 0) {
    const emergencyCrisis = sessions.some(s => s.crisis.level === 'emergency');
    if (emergencyCrisis) riskScore += 40;
    else riskScore += 20;
  }

  // Low mood increases risk
  if (analytics.mood.average && analytics.mood.average < 4) {
    riskScore += 20;
  } else if (analytics.mood.average && analytics.mood.average < 6) {
    riskScore += 10;
  }

  // Declining mood trend
  if (analytics.mood.trend === 'declining') {
    riskScore += 15;
  }

  // High frequency of concerning topics
  const concerningTopics = ['self_harm', 'substance', 'depression'];
  const concerningTopicCount = analytics.topics
    .filter(t => concerningTopics.includes(t.topic))
    .reduce((sum, t) => sum + t.frequency, 0);
  
  if (concerningTopicCount > 5) riskScore += 15;
  else if (concerningTopicCount > 2) riskScore += 10;

  // Low engagement might indicate withdrawal
  if (analytics.totalSessions < 2) {
    riskScore += 5;
  }

  // Determine risk level based on score
  if (riskScore >= 35) return 'critical';
  if (riskScore >= 20) return 'high';
  if (riskScore >= 10) return 'medium';
  return 'low';
}

export default mongoose.model('WeeklyReport', weeklyReportSchema);