import ChatSession from '../models/ChatSession.js';
import WeeklyReport from '../models/WeeklyReport.js';
import mongoose from 'mongoose';

class ChatAnalyticsService {
  /**
   * Get comprehensive user analytics for a specific timeframe
   */
  static async getUserComprehensiveAnalytics(userId, timeframeDays = 30) {
    const since = new Date(Date.now() - timeframeDays * 24 * 60 * 60 * 1000);
    
    const analytics = await ChatSession.aggregate([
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
          activeSessions: { 
            $sum: { $cond: ['$isActive', 1, 0] }
          },
          avgDuration: { $avg: '$metadata.duration' },
          totalMessages: { $sum: '$metadata.messageCount' },
          avgMessagesPerSession: { $avg: '$metadata.messageCount' },
          avgWordsPerMessage: { $avg: '$metadata.wordsPerMessage' },
          crisisSessionsCount: {
            $sum: { $cond: ['$crisis.detected', 1, 0] }
          },
          emergencyCrisisCount: {
            $sum: { 
              $cond: [
                { $eq: ['$crisis.level', 'emergency'] }, 
                1, 
                0
              ]
            }
          },
          moods: {
            $push: {
              $cond: [
                { $ne: ['$mood.initial', null] },
                '$mood.initial',
                '$$REMOVE'
              ]
            }
          },
          topics: { $push: '$topics' },
          interventions: { $push: '$crisis.interventions' },
          sessions: { $push: '$$ROOT' }
        }
      },
      {
        $project: {
          totalSessions: 1,
          activeSessions: 1,
          avgDuration: { $round: ['$avgDuration', 2] },
          totalMessages: 1,
          avgMessagesPerSession: { $round: ['$avgMessagesPerSession', 2] },
          avgWordsPerMessage: { $round: ['$avgWordsPerMessage', 2] },
          crisisSessionsCount: 1,
          emergencyCrisisCount: 1,
          avgMood: {
            $cond: [
              { $gt: [{ $size: '$moods' }, 0] },
              { $round: [{ $avg: '$moods' }, 2] },
              null
            ]
          },
          moodTrend: {
            $cond: [
              { $gte: [{ $size: '$moods' }, 2] },
              {
                $let: {
                  vars: {
                    firstHalf: { $slice: ['$moods', 0, { $floor: { $divide: [{ $size: '$moods' }, 2] } }] },
                    secondHalf: { $slice: ['$moods', { $floor: { $divide: [{ $size: '$moods' }, 2] } }, { $size: '$moods' }] }
                  },
                  in: {
                    $let: {
                      vars: {
                        firstAvg: { $avg: '$$firstHalf' },
                        secondAvg: { $avg: '$$secondHalf' }
                      },
                      in: {
                        $cond: [
                          { $gt: [{ $subtract: ['$$secondAvg', '$$firstAvg'] }, 0.5] },
                          'improving',
                          {
                            $cond: [
                              { $lt: [{ $subtract: ['$$secondAvg', '$$firstAvg'] }, -0.5] },
                              'declining',
                              'stable'
                            ]
                          }
                        ]
                      }
                    }
                  }
                }
              },
              'stable'
            ]
          },
          topics: 1,
          interventions: 1,
          sessions: 1
        }
      }
    ]);

    if (!analytics || analytics.length === 0) {
      return null;
    }

    const result = analytics[0];
    
    // Process topics
    const topicFrequency = {};
    result.topics.flat().forEach(topic => {
      topicFrequency[topic] = (topicFrequency[topic] || 0) + 1;
    });
    
    result.topTopics = Object.entries(topicFrequency)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([topic, frequency]) => ({ topic, frequency }));

    // Process interventions
    const interventionStats = {};
    result.interventions.flat().forEach(intervention => {
      if (!interventionStats[intervention.type]) {
        interventionStats[intervention.type] = { count: 0, effective: 0 };
      }
      interventionStats[intervention.type].count++;
      if (intervention.effective === true) {
        interventionStats[intervention.type].effective++;
      }
    });

    result.interventionEffectiveness = Object.entries(interventionStats)
      .map(([type, stats]) => ({
        type,
        count: stats.count,
        effectiveness: stats.count > 0 ? Math.round((stats.effective / stats.count) * 100) : 0
      }));

    // Calculate engagement metrics
    result.engagementScore = this.calculateEngagementScore(result);
    result.riskLevel = this.calculateUserRiskLevel(result);

    // Remove raw data
    delete result.topics;
    delete result.interventions;
    delete result.sessions;

    return result;
  }

  /**
   * Get daily activity patterns for a user
   */
  static async getUserActivityPatterns(userId, timeframeDays = 30) {
    const since = new Date(Date.now() - timeframeDays * 24 * 60 * 60 * 1000);
    
    const patterns = await ChatSession.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          startTime: { $gte: since }
        }
      },
      {
        $project: {
          hour: { $hour: '$startTime' },
          dayOfWeek: { $dayOfWeek: '$startTime' },
          date: { $dateToString: { format: '%Y-%m-%d', date: '$startTime' } },
          sessionCount: 1,
          messageCount: '$metadata.messageCount',
          mood: '$mood.initial',
          crisisDetected: '$crisis.detected'
        }
      },
      {
        $group: {
          _id: {
            type: 'patterns'
          },
          hourlyActivity: {
            $push: {
              hour: '$hour',
              sessionCount: 1,
              messageCount: '$messageCount'
            }
          },
          dailyActivity: {
            $push: {
              date: '$date',
              sessionCount: 1,
              messageCount: '$messageCount',
              mood: '$mood',
              crisisDetected: '$crisisDetected'
            }
          },
          weeklyActivity: {
            $push: {
              dayOfWeek: '$dayOfWeek',
              sessionCount: 1,
              messageCount: '$messageCount'
            }
          }
        }
      }
    ]);

    if (!patterns || patterns.length === 0) {
      return null;
    }

    const result = patterns[0];
    
    // Process hourly patterns
    const hourlyStats = Array(24).fill(0).map((_, hour) => ({
      hour,
      sessions: 0,
      messages: 0
    }));
    
    result.hourlyActivity.forEach(activity => {
      hourlyStats[activity.hour].sessions++;
      hourlyStats[activity.hour].messages += activity.messageCount || 0;
    });

    // Process daily patterns
    const dailyStats = {};
    result.dailyActivity.forEach(activity => {
      if (!dailyStats[activity.date]) {
        dailyStats[activity.date] = {
          date: activity.date,
          sessions: 0,
          messages: 0,
          moods: [],
          crisisEvents: 0
        };
      }
      
      dailyStats[activity.date].sessions++;
      dailyStats[activity.date].messages += activity.messageCount || 0;
      
      if (activity.mood) {
        dailyStats[activity.date].moods.push(activity.mood);
      }
      
      if (activity.crisisDetected) {
        dailyStats[activity.date].crisisEvents++;
      }
    });

    // Calculate average mood per day
    Object.values(dailyStats).forEach(day => {
      day.avgMood = day.moods.length > 0 
        ? Math.round((day.moods.reduce((sum, mood) => sum + mood, 0) / day.moods.length) * 100) / 100
        : null;
      delete day.moods;
    });

    // Process weekly patterns
    const weeklyStats = Array(7).fill(0).map((_, day) => ({
      dayOfWeek: day + 1,
      dayName: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day],
      sessions: 0,
      messages: 0
    }));
    
    result.weeklyActivity.forEach(activity => {
      const dayIndex = activity.dayOfWeek - 1;
      weeklyStats[dayIndex].sessions++;
      weeklyStats[dayIndex].messages += activity.messageCount || 0;
    });

    return {
      hourlyPatterns: hourlyStats,
      dailyPatterns: Object.values(dailyStats).sort((a, b) => a.date.localeCompare(b.date)),
      weeklyPatterns: weeklyStats,
      peakHours: hourlyStats
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, 3)
        .map(h => h.hour),
      mostActiveDay: weeklyStats
        .sort((a, b) => b.sessions - a.sessions)[0]?.dayName
    };
  }

  /**
   * Get mood trends and correlations
   */
  static async getMoodTrends(userId, timeframeDays = 30) {
    const since = new Date(Date.now() - timeframeDays * 24 * 60 * 60 * 1000);
    
    const moodData = await ChatSession.find({
      userId,
      startTime: { $gte: since },
      'mood.initial': { $exists: true, $ne: null }
    })
    .select('startTime mood.initial mood.final topics crisis.detected')
    .sort({ startTime: 1 });

    if (moodData.length === 0) {
      return null;
    }

    // Calculate mood correlations with topics
    const topicMoodCorrelations = {};
    moodData.forEach(session => {
      session.topics.forEach(topic => {
        if (!topicMoodCorrelations[topic]) {
          topicMoodCorrelations[topic] = [];
        }
        topicMoodCorrelations[topic].push(session.mood.initial);
      });
    });

    const topicMoodAverages = Object.entries(topicMoodCorrelations)
      .map(([topic, moods]) => ({
        topic,
        averageMood: Math.round((moods.reduce((sum, mood) => sum + mood, 0) / moods.length) * 100) / 100,
        sessions: moods.length
      }))
      .sort((a, b) => a.averageMood - b.averageMood);

    // Calculate weekly mood averages
    const weeklyMoods = {};
    moodData.forEach(session => {
      const weekStart = new Date(session.startTime);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      weekStart.setHours(0, 0, 0, 0);
      
      const weekKey = weekStart.toISOString().split('T')[0];
      
      if (!weeklyMoods[weekKey]) {
        weeklyMoods[weekKey] = [];
      }
      weeklyMoods[weekKey].push(session.mood.initial);
    });

    const weeklyTrends = Object.entries(weeklyMoods)
      .map(([week, moods]) => ({
        week,
        averageMood: Math.round((moods.reduce((sum, mood) => sum + mood, 0) / moods.length) * 100) / 100,
        sessionCount: moods.length
      }))
      .sort((a, b) => a.week.localeCompare(b.week));

    return {
      totalMoodEntries: moodData.length,
      overallAverageMood: Math.round((moodData.reduce((sum, s) => sum + s.mood.initial, 0) / moodData.length) * 100) / 100,
      moodRange: {
        lowest: Math.min(...moodData.map(s => s.mood.initial)),
        highest: Math.max(...moodData.map(s => s.mood.initial))
      },
      topicMoodCorrelations: topicMoodAverages,
      weeklyTrends,
      moodVolatility: this.calculateMoodVolatility(moodData.map(s => s.mood.initial))
    };
  }

  /**
   * Calculate engagement score based on various metrics
   */
  static calculateEngagementScore(analytics) {
    let score = 0;
    
    // Session frequency (0-30 points)
    const sessionsPerWeek = (analytics.totalSessions / 30) * 7;
    score += Math.min(sessionsPerWeek * 5, 30);
    
    // Message activity (0-25 points)
    if (analytics.avgMessagesPerSession >= 10) score += 25;
    else if (analytics.avgMessagesPerSession >= 5) score += 15;
    else if (analytics.avgMessagesPerSession >= 3) score += 10;
    
    // Session duration (0-20 points)
    if (analytics.avgDuration >= 600) score += 20; // 10+ minutes
    else if (analytics.avgDuration >= 300) score += 15; // 5+ minutes
    else if (analytics.avgDuration >= 120) score += 10; // 2+ minutes
    
    // Mood tracking (0-15 points)
    if (analytics.avgMood !== null) score += 15;
    
    // Consistency (0-10 points)
    const activeDays = Math.min(analytics.totalSessions, 30);
    score += (activeDays / 30) * 10;
    
    return Math.round(score);
  }

  /**
   * Calculate user risk level based on analytics
   */
  static calculateUserRiskLevel(analytics) {
    let riskScore = 0;
    
    // Crisis events
    if (analytics.emergencyCrisisCount > 0) riskScore += 40;
    else if (analytics.crisisSessionsCount > 0) riskScore += 20;
    
    // Low mood
    if (analytics.avgMood !== null) {
      if (analytics.avgMood < 4) riskScore += 20;
      else if (analytics.avgMood < 6) riskScore += 10;
    }
    
    // Declining mood trend
    if (analytics.moodTrend === 'declining') riskScore += 15;
    
    // Low engagement
    if (analytics.engagementScore < 30) riskScore += 10;
    
    // Concerning topics
    const concerningTopics = ['self_harm', 'substance', 'depression'];
    const concerningCount = analytics.topTopics
      .filter(t => concerningTopics.includes(t.topic))
      .reduce((sum, t) => sum + t.frequency, 0);
    
    if (concerningCount > 5) riskScore += 15;
    else if (concerningCount > 2) riskScore += 10;
    
    if (riskScore >= 35) return 'critical';
    if (riskScore >= 20) return 'high';
    if (riskScore >= 10) return 'medium';
    return 'low';
  }

  /**
   * Calculate mood volatility (standard deviation)
   */
  static calculateMoodVolatility(moods) {
    if (moods.length < 2) return 0;
    
    const mean = moods.reduce((sum, mood) => sum + mood, 0) / moods.length;
    const variance = moods.reduce((sum, mood) => sum + Math.pow(mood - mean, 2), 0) / moods.length;
    
    return Math.round(Math.sqrt(variance) * 100) / 100;
  }

  /**
   * Generate crisis alert data for monitoring
   */
  static async generateCrisisAlerts(timeframeHours = 24) {
    const since = new Date(Date.now() - timeframeHours * 60 * 60 * 1000);
    
    const crisisData = await ChatSession.find({
      'crisis.detected': true,
      'crisis.level': { $in: ['high', 'emergency'] },
      startTime: { $gte: since }
    })
    .populate('userId', 'firstName lastName email')
    .select('sessionId userId startTime crisis topics metadata')
    .sort({ startTime: -1 });

    return crisisData.map(session => ({
      sessionId: session.sessionId,
      user: {
        id: session.userId._id,
        name: `${session.userId.firstName} ${session.userId.lastName}`,
        email: session.userId.email
      },
      timestamp: session.startTime,
      crisisLevel: session.crisis.level,
      topics: session.topics,
      interventions: session.crisis.interventions.length,
      urgency: session.crisis.level === 'emergency' ? 'immediate' : 'high'
    }));
  }
}

export default ChatAnalyticsService;