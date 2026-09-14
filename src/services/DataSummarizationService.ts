/**
 * DATA SUMMARIZATION SERVICE
 * Converts SQLite data + APIs into compact natural language chunks for RAG embedding.
 * Each chunk is designed to be under 100 tokens for efficient embedding.
 * Returns all data source types as compact RAG chunks.
 */

import UnifiedDatabaseService from './UnifiedDatabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { goalsService } from './goalsService';
import rewardsService from './rewardsService';

export interface RAGChunk {
  content: string;
  type: 'journal' | 'activity' | 'mood' | 'sleep' | 'phone' | 'social' | 'meditation' | 'health_data' | 'context';
  source: string;
}

class DataSummarizationService {
  private static instance: DataSummarizationService;

  private constructor() {}

  static getInstance(): DataSummarizationService {
    if (!DataSummarizationService.instance) {
      DataSummarizationService.instance = new DataSummarizationService();
    }
    return DataSummarizationService.instance;
  }

  /**
   * Generate all RAG chunks from all data sources.
   * Returns up to ~20 compact chunks.
   */
  async generateAllChunks(userId: string): Promise<RAGChunk[]> {
    // Run all data fetches in parallel (no sequential ...await inside Promise.all)
    const [
      singleChunks,
      standardJournals,
      gratitudeJournals,
      therapeuticJournals,
      advancedJournals,
    ] = await Promise.all([
      Promise.all([
        this.profileChunk(userId),
        this.weeklyBehavioralChunk(userId),
        this.sleepChunk(userId),
        this.activityChunk(userId),
        this.healthTrendsChunk(userId),
        this.phoneUsageChunk(userId),
        this.topAppsChunk(userId),
        this.activityLogChunk(userId),
        this.locationBehaviorChunk(userId),
        this.moodChunk(userId),
        this.phq4Chunk(userId),
        this.predictionChunk(userId),
        this.breathingChunk(userId),
        this.meditationChunk(userId),
        this.mindfulWalkingChunk(userId),
        this.rewardsChunk(userId),
        this.onboardingResponsesChunk(userId),
        this.goalsChunk(userId),
        this.achievementsQuestsChunk(userId),
        this.derivedFeaturesChunk(userId),
      ]),
      this.standardJournalChunks(userId),
      this.gratitudeJournalChunks(userId),
      this.therapeuticJournalChunks(userId),
      this.advancedJournalChunks(userId),
    ]);

    const allChunks = [
      ...singleChunks,
      ...standardJournals,
      ...gratitudeJournals,
      ...therapeuticJournals,
      ...advancedJournals,
    ];

    const validChunks = allChunks.filter(Boolean) as RAGChunk[];
    if (__DEV__) {
      console.log(`[DataSummarization] Generated ${validChunks.length} RAG chunks`);
    }
    return validChunks;
  }

  // 1. User Profile
  private async profileChunk(userId: string): Promise<RAGChunk | null> {
    try {
      // trivana_user_profile is AES-encrypted; fall back to plain-JSON 'user' (set on login)
      let profile: any = null;
      const encryptedProfileStr = await AsyncStorage.getItem('trivana_user_profile');
      if (encryptedProfileStr) {
        try { profile = JSON.parse(encryptedProfileStr); } catch { /* encrypted — use fallback */ }
      }
      if (!profile) {
        const plainUserStr = await AsyncStorage.getItem('user');
        if (plainUserStr) { try { profile = JSON.parse(plainUserStr); } catch {} }
      }
      profile = profile || {};
      const assessmentStr = await AsyncStorage.getItem(`lifestyle_assessment_${userId}`) ||
                            await AsyncStorage.getItem('lifestyle_assessment');
      const assessment = assessmentStr ? JSON.parse(assessmentStr) : {};

      const parts = [];
      // Use same name cascade as DataContextBuilder for consistency
      const name = profile.preferredName || profile.firstName || profile.name;
      if (name) parts.push(`Name: ${name}`);
      if (profile.age) parts.push(`Age: ${profile.age}`);
      if (profile.university || profile.institutionName) parts.push(`School: ${profile.university || profile.institutionName}`);
      if (profile.institutionType) parts.push(`Institution type: ${profile.institutionType}`);
      if (profile.major) parts.push(`Major: ${profile.major}`);
      if (profile.year || profile.currentYear) parts.push(`Year: ${profile.year || profile.currentYear}`);
      if (profile.gender) parts.push(`Gender: ${profile.gender}`);
      if (profile.primaryConcerns?.length) parts.push(`Wellness focus: ${profile.primaryConcerns.join(', ')}`);
      if (profile.address?.city) parts.push(`City: ${profile.address.city}, ${profile.address.state || ''}`);
      if (assessment.concerns?.length) parts.push(`Concerns: ${assessment.concerns.join(', ')}`);
      if (assessment.sleepQuality) parts.push(`Self-rated sleep: ${assessment.sleepQuality}/5`);
      if (assessment.stressLevel) parts.push(`Self-rated stress: ${assessment.stressLevel}/5`);

      if (parts.length === 0) return null;

      return {
        content: `User profile. ${parts.join('. ')}.`,
        type: 'context',
        source: 'profile',
      };
    } catch { return null; }
  }

  // 1b. Onboarding Questionnaire Responses
  private async onboardingResponsesChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const onboardingStr = await AsyncStorage.getItem('user_onboarding_responses');
      if (!onboardingStr) return null;

      const responses = JSON.parse(onboardingStr);
      if (!Array.isArray(responses) || responses.length === 0) return null;

      const parts: string[] = [];
      for (const r of responses) {
        const answerStr = Array.isArray(r.answer) ? r.answer.join(', ') : String(r.answer);
        if (answerStr && answerStr !== 'Not specified') {
          parts.push(`Q: ${r.question} A: ${answerStr}`);
        }
      }

      if (parts.length === 0) return null;

      return {
        content: `User onboarding questionnaire. ${parts.join('. ')}.`,
        type: 'context',
        source: 'onboarding_responses',
      };
    } catch { return null; }
  }

  // 2. Weekly Behavioral Summary
  private async weeklyBehavioralChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const today = this.formatDate(new Date());
      const weekAgo = this.formatDate(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
      const data = await UnifiedDatabaseService.getHealthDataRange(userId, weekAgo, today);

      if (data.length === 0) return null;

      const avgSleep = this.avg(data.map((d: any) => d.sleep_total_min).filter((v: number) => v > 0));
      const avgSteps = this.avg(data.map((d: any) => d.steps).filter((v: number) => v > 0));
      const avgExercise = this.avg(data.map((d: any) => d.exercise_minutes).filter((v: number) => v > 0));

      const parts = [];
      if (avgSleep > 0) parts.push(`Avg sleep: ${(avgSleep / 60).toFixed(1)}h`);
      if (avgSteps > 0) parts.push(`Avg steps: ${Math.round(avgSteps)}`);
      if (avgExercise > 0) parts.push(`Avg exercise: ${Math.round(avgExercise)}min`);
      parts.push(`Data points: ${data.length} days`);

      return {
        content: `Weekly behavioral summary (last 7 days). ${parts.join('. ')}.`,
        type: 'health_data',
        source: 'weekly_summary',
      };
    } catch { return null; }
  }

  // 3. Sleep Pattern (enhanced: +efficiency, +consistency)
  private async sleepChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const today = this.formatDate(new Date());
      const weekAgo = this.formatDate(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
      const data = await UnifiedDatabaseService.getHealthDataRange(userId, weekAgo, today);

      const sleepData = data.filter((d: any) => d.sleep_total_min > 0);
      if (sleepData.length === 0) return null;

      const avgTotal = this.avg(sleepData.map((d: any) => d.sleep_total_min));
      const avgDeep = this.avg(sleepData.map((d: any) => d.sleep_deep_min));
      const avgRem = this.avg(sleepData.map((d: any) => d.sleep_rem_min));
      const shortNights = sleepData.filter((d: any) => d.sleep_total_min < 360).length;

      const parts = [`Avg total: ${(avgTotal / 60).toFixed(1)}h`];
      if (avgDeep > 0) parts.push(`deep: ${Math.round(avgDeep)}min`);
      if (avgRem > 0) parts.push(`REM: ${Math.round(avgRem)}min`);
      if (shortNights > 0) parts.push(`${shortNights} nights < 6h`);

      // Sleep efficiency: total sleep vs assumed 8h bed window (480min)
      const efficiency = Math.min(100, Math.round((avgTotal / 480) * 100));
      parts.push(`efficiency: ${efficiency}%`);

      // Sleep consistency: std deviation of nightly sleep duration
      if (sleepData.length >= 3) {
        const durations = sleepData.map((d: any) => d.sleep_total_min);
        const sd = this.stdDev(durations);
        const label = sd < 30 ? 'consistent' : sd < 60 ? 'moderate' : 'irregular';
        parts.push(`consistency: ±${Math.round(sd)}min (${label})`);
      }

      return {
        content: `Sleep pattern (7 days). ${parts.join(', ')}.`,
        type: 'sleep',
        source: 'sleep_pattern',
      };
    } catch { return null; }
  }

  // 4. Physical Activity (enhanced: +sedentary, +activity breakdown)
  private async activityChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const today = this.formatDate(new Date());
      const health = await UnifiedDatabaseService.getHealthData(userId, today);

      if (!health) return null;

      const parts = [];
      if (health.steps > 0) parts.push(`${health.steps} steps`);
      if (health.exercise_minutes > 0) parts.push(`${health.exercise_minutes}min exercise`);
      if (health.active_calories > 0) parts.push(`${Math.round(health.active_calories)} active cal`);
      if (health.walking_distance_m > 0) parts.push(`${(health.walking_distance_m / 1000).toFixed(1)}km walked`);

      // Add sedentary time + activity breakdown from ML raw features
      const mlFeatures = await this.getMLFeatures(userId);
      if (mlFeatures) {
        if (mlFeatures.act_still_ep_0 > 0) {
          parts.push(`${Math.round(mlFeatures.act_still_ep_0)}min sedentary`);
        }
        const breakdown: string[] = [];
        if (mlFeatures.act_walking_ep_0 > 0) breakdown.push(`walking ${Math.round(mlFeatures.act_walking_ep_0)}min`);
        if (mlFeatures.act_running_ep_0 > 0) breakdown.push(`running ${Math.round(mlFeatures.act_running_ep_0)}min`);
        if (mlFeatures.act_on_bike_ep_0 > 0) breakdown.push(`biking ${Math.round(mlFeatures.act_on_bike_ep_0)}min`);
        if (breakdown.length > 0) parts.push(`Activity: ${breakdown.join(', ')}`);
      }

      if (parts.length === 0) return null;

      return {
        content: `Today's activity. ${parts.join(', ')}.`,
        type: 'activity',
        source: 'daily_activity',
      };
    } catch { return null; }
  }

  // 5. Phone Usage (enhanced: +top apps, +hourly distribution, +avg session length)
  private async phoneUsageChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const today = this.formatDate(new Date());
      const usage = await UnifiedDatabaseService.getPhoneUsage(userId, today);

      if (!usage || usage.total_screen_time_ms === 0) return null;

      const screenHours = (usage.total_screen_time_ms / 3600000).toFixed(1);
      const parts = [`${screenHours}h screen time`, `${usage.unlock_count} unlocks`];
      if (usage.source) parts.push(`Source: ${usage.source}`);

      // Avg session length (total screen time / unlock count)
      if (usage.unlock_count > 0) {
        const avgSessionMin = Math.round((usage.total_screen_time_ms / 60000) / usage.unlock_count);
        parts.push(`avg session: ${avgSessionMin}min`);
      }

      // Late night usage (11PM-5AM) from hourly distribution
      if (usage.hourly_distribution_json) {
        try {
          const hourly = typeof usage.hourly_distribution_json === 'string'
            ? JSON.parse(usage.hourly_distribution_json)
            : usage.hourly_distribution_json;
          if (Array.isArray(hourly) && hourly.length === 24) {
            // Late night = hours 23, 0, 1, 2, 3, 4
            const lateNightMs = [23, 0, 1, 2, 3, 4].reduce((s, h) => s + (hourly[h] || 0), 0);
            if (lateNightMs > 0) {
              parts.push(`late night (11PM-5AM): ${Math.round(lateNightMs / 60000)}min`);
            }

            // Peak usage hours
            const peakHours = hourly
              .map((ms: number, h: number) => ({ h, ms }))
              .filter(({ ms }: any) => ms > 0)
              .sort((a: any, b: any) => b.ms - a.ms)
              .slice(0, 3);
            if (peakHours.length > 0) {
              const peakStr = peakHours.map((p: any) => `${p.h}:00 (${(p.ms / 60000).toFixed(0)}min)`).join(', ');
              parts.push(`Peak hours: ${peakStr}`);
            }
          }
        } catch { /* ignore */ }
      }

      // Top apps
      if (usage.top_apps_json) {
        try {
          const topApps = typeof usage.top_apps_json === 'string'
            ? JSON.parse(usage.top_apps_json)
            : usage.top_apps_json;
          if (Array.isArray(topApps) && topApps.length > 0) {
            const appList = topApps.slice(0, 5).map((app: any) =>
              `${app.packageName || 'unknown'} ${(app.timeMs / 3600000).toFixed(1)}h`
            ).join(', ');
            parts.push(`Top apps: ${appList}`);
          }
        } catch { /* ignore */ }
      }

      return {
        content: `Today's phone usage. ${parts.join(', ')}.`,
        type: 'phone',
        source: 'phone_usage',
      };
    } catch { return null; }
  }

  // 6. Mood Trend
  private async moodChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const moods = await UnifiedDatabaseService.getMoodEntries(userId, 7);
      if (moods.length === 0) return null;

      const avgMood = this.avg(moods.map((m: any) => m.mood));
      const labels = moods.map((m: any) => m.label).filter(Boolean);
      const mostCommon = this.mode(labels);

      return {
        content: `Mood trend (7 days). Avg: ${avgMood.toFixed(1)}/5, ${moods.length} entries. Most common: ${mostCommon || 'varied'}.`,
        type: 'mood',
        source: 'mood_trend',
      };
    } catch { return null; }
  }

  // 7. PHQ-4 Result
  private async phq4Chunk(userId: string): Promise<RAGChunk | null> {
    try {
      const latest = await UnifiedDatabaseService.getLatestPHQ4(userId);
      if (!latest) return null;

      const date = new Date(latest.completed_at).toLocaleDateString();
      const anxietyScore = (latest.q1_score || 0) + (latest.q2_score || 0);
      const depressionScore = (latest.q3_score || 0) + (latest.q4_score || 0);

      return {
        content: `PHQ-4 assessment (${date}). Score: ${latest.total_score}/12 (${latest.severity}). Anxiety: ${anxietyScore}/6, Depression: ${depressionScore}/6.`,
        type: 'health_data',
        source: 'phq4',
      };
    } catch { return null; }
  }

  // 8. ML Prediction (enhanced: gap #13 surface feature vector insights)
  private async predictionChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const pred = await UnifiedDatabaseService.getLatestPrediction(userId);
      if (!pred) return null;

      let factors = '';
      try {
        const f = JSON.parse(pred.contributing_factors_json);
        if (Array.isArray(f) && f.length > 0) {
          factors = ` Key factors: ${f.slice(0, 3).map((c: any) => c.factor).join(', ')}.`;
        }
      } catch {}

      // Gap #13: Surface feature vector insights as human-readable text
      let featureInsights = '';
      try {
        const fv = JSON.parse(pred.feature_vector_json);
        if (Array.isArray(fv) && fv.length >= 25) {
          const insights: string[] = [];
          // Feature indices mapping (based on ML model's 25-feature vector):
          // Common features: 0=steps, 1=sleep_min, 2=screen_time_min, 3=exercise_min
          // 4=heart_rate, 5=mood_avg, etc.
          if (fv[0] !== undefined && fv[0] < 3000) insights.push('low steps');
          if (fv[1] !== undefined && fv[1] < 360) insights.push('short sleep');
          if (fv[2] !== undefined && fv[2] > 360) insights.push('high screen time');
          if (fv[3] !== undefined && fv[3] < 10) insights.push('low exercise');
          if (insights.length > 0) featureInsights = ` Signal flags: ${insights.join(', ')}.`;
        }
      } catch {}

      return {
        content: `ML prediction. PHQ-4: ${pred.predicted_phq4}/12 (${pred.predicted_category}), confidence: ${Math.round(pred.confidence * 100)}%.${factors}${featureInsights}`,
        type: 'health_data',
        source: 'prediction',
      };
    } catch { return null; }
  }

  // 9. Breathing Sessions
  private async breathingChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const sessions = await UnifiedDatabaseService.getBreathingSessions(userId, 7);
      if (sessions.length === 0) return null;

      const totalDuration = sessions.reduce((s: number, sess: any) => s + (sess.duration_seconds || 0), 0);
      const patterns = [...new Set(sessions.map((s: any) => s.pattern))];
      const stressReductions = sessions
        .filter((s: any) => s.stress_before != null && s.stress_after != null)
        .map((s: any) => s.stress_before - s.stress_after);
      const avgReduction = stressReductions.length > 0 ? this.avg(stressReductions) : 0;

      const parts = [`${sessions.length} sessions`, `${Math.round(totalDuration / 60)}min total`];
      if (patterns.length > 0) parts.push(`Patterns: ${patterns.join(', ')}`);
      if (avgReduction > 0) parts.push(`Avg stress reduction: ${avgReduction.toFixed(1)} points`);

      return {
        content: `Breathing exercises (7 days). ${parts.join('. ')}.`,
        type: 'meditation',
        source: 'breathing',
      };
    } catch { return null; }
  }

  // 10. Meditation & Body Scan
  private async meditationChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const meditation = await UnifiedDatabaseService.getMindfulnessSessions(userId, 'meditation', 7);
      const bodyScan = await UnifiedDatabaseService.getMindfulnessSessions(userId, 'body_scan', 7);
      const all = [...meditation, ...bodyScan].sort((a, b) => b.completed_at - a.completed_at);

      if (all.length === 0) return null;

      const totalDuration = all.reduce((s: number, sess: any) => s + (sess.duration_seconds || 0), 0);
      const moodImprovements = all
        .filter((s: any) => s.mood_before != null && s.mood_after != null)
        .map((s: any) => s.mood_after - s.mood_before);
      const avgImprovement = moodImprovements.length > 0 ? this.avg(moodImprovements) : 0;

      const parts = [
        `${meditation.length} meditation, ${bodyScan.length} body scan`,
        `${Math.round(totalDuration / 60)}min total`,
      ];
      if (avgImprovement > 0) parts.push(`Avg mood improvement: +${avgImprovement.toFixed(1)}`);

      // Per-session detail: name, duration, and exact date+time (most recent 5)
      const sessionLines = all.slice(0, 5).map((s: any) => {
        const mins = Math.round((s.duration_seconds || 0) / 60);
        const dt = new Date(s.completed_at);
        const dateStr = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const timeStr = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        const name = s.pattern_name || 'Meditation';
        const moodStr = s.mood_before != null && s.mood_after != null
          ? ` mood ${s.mood_before}→${s.mood_after}/5` : '';
        return `"${name}" ${mins}min on ${dateStr} at ${timeStr}${moodStr}`;
      });
      parts.push(`Sessions: ${sessionLines.join('; ')}`);

      return {
        content: `Meditation & body scan (7 days). ${parts.join('. ')}.`,
        type: 'meditation',
        source: 'meditation_bodyscan',
      };
    } catch { return null; }
  }

  // 11. Mindful Walking
  private async mindfulWalkingChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const sessions = await UnifiedDatabaseService.getMindfulnessSessions(userId, 'mindful_walking', 7);
      if (sessions.length === 0) return null;

      const totalDuration = sessions.reduce((s: number, sess: any) => s + (sess.duration_seconds || 0), 0);
      const moodImprovements = sessions
        .filter((s: any) => s.mood_before != null && s.mood_after != null)
        .map((s: any) => s.mood_after - s.mood_before);
      const avgImprovement = moodImprovements.length > 0 ? this.avg(moodImprovements) : 0;

      const parts = [`${sessions.length} walks`, `${Math.round(totalDuration / 60)}min total`];
      if (avgImprovement > 0) parts.push(`Avg mood improvement: +${avgImprovement.toFixed(1)}`);
      const avgMoodAfter = this.avg(
        sessions.filter((s: any) => s.mood_after != null).map((s: any) => s.mood_after)
      );
      if (avgMoodAfter > 0) parts.push(`Avg mood after: ${avgMoodAfter.toFixed(1)}/5`);

      return {
        content: `Mindful walking (7 days). ${parts.join('. ')}.`,
        type: 'meditation',
        source: 'mindful_walking',
      };
    } catch { return null; }
  }

  // 12. Standard Journals (all recent) — enhanced: gap #11 emotion tags
  private async standardJournalChunks(userId: string): Promise<(RAGChunk | null)[]> {
    try {
      const entries = await UnifiedDatabaseService.getJournalEntries(userId, 'standard', 30, 30);
      return entries.map((e: any) => {
        let content = `Journal (${new Date(e.created_at).toLocaleDateString()}). ${e.content_preview || 'No preview'}. Mood: ${e.mood || 'unset'}.`;
        // Gap #11: Extract emotion tags
        if (e.emotions_json) {
          try {
            const emotions = JSON.parse(e.emotions_json);
            if (Array.isArray(emotions) && emotions.length > 0) {
              content += ` Emotions: ${emotions.join(', ')}.`;
            }
          } catch { /* ignore */ }
        }
        return {
          content,
          type: 'journal' as const,
          source: 'standard_journal',
        };
      });
    } catch { return []; }
  }

  // 13. Gratitude Journals (all recent)
  private async gratitudeJournalChunks(userId: string): Promise<(RAGChunk | null)[]> {
    try {
      const entries = await UnifiedDatabaseService.getJournalEntries(userId, 'gratitude', 30, 30);
      return entries.map((e: any) => ({
        content: `Gratitude journal (${new Date(e.created_at).toLocaleDateString()}). ${e.content_preview || 'No preview'}.`,
        type: 'journal' as const,
        source: 'gratitude_journal',
      }));
    } catch { return []; }
  }

  // 14. Therapeutic Journals (all recent) — enhanced: gap #11 emotion tags
  private async therapeuticJournalChunks(userId: string): Promise<(RAGChunk | null)[]> {
    try {
      const entries = await UnifiedDatabaseService.getJournalEntries(userId, 'therapeutic', 30, 30);
      return entries.map((e: any) => {
        const parts = [e.content_preview || 'No preview'];
        if (e.therapy_category) parts.push(`Category: ${e.therapy_category}`);
        if (e.mood_before != null && e.mood_after != null) {
          parts.push(`Mood: ${e.mood_before} → ${e.mood_after}`);
        }
        // Gap #11: Extract emotion tags
        if (e.emotions_json) {
          try {
            const emotions = JSON.parse(e.emotions_json);
            if (Array.isArray(emotions) && emotions.length > 0) {
              parts.push(`Emotions: ${emotions.join(', ')}`);
            }
          } catch { /* ignore */ }
        }
        return {
          content: `Therapeutic journal (${new Date(e.created_at).toLocaleDateString()}). ${parts.join('. ')}.`,
          type: 'journal' as const,
          source: 'therapeutic_journal',
        };
      });
    } catch { return []; }
  }

  // 16. Rewards/Engagement
  private async rewardsChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const r = await rewardsService.getRewardProfile();
      if (!r) return null;
      const parts: string[] = [];
      parts.push(`Level ${r.level} (${r.tier})`);
      if (r.currentStreak) parts.push(`${r.currentStreak}-day streak`);
      if (r.streakMultiplier > 1) parts.push(`${r.streakMultiplier}x multiplier`);
      parts.push(`${r.xp} XP`);
      const xpToNext = r.xpForNextLevel - r.xpProgress;
      if (xpToNext > 0) parts.push(`${xpToNext} XP to next level`);
      parts.push(`${r.gems} gems`);
      if (r.achievements?.length) parts.push(`${r.achievements.length} achievements`);
      const activities: string[] = [];
      if (r.moodLogs) activities.push(`${r.moodLogs} mood logs`);
      if (r.breathingExercises) activities.push(`${r.breathingExercises} breathing sessions`);
      if (r.journalEntries) activities.push(`${r.journalEntries} journal entries`);
      if (r.chatSessions) activities.push(`${r.chatSessions} chats`);
      if (r.assessmentsCompleted) activities.push(`${r.assessmentsCompleted} assessments`);
      const content = `Rewards. ${parts.join(', ')}.${activities.length ? ` All-time: ${activities.join(', ')}.` : ''}`;
      return { content, type: 'context', source: 'rewards' };
    } catch { return null; }
  }

  private async goalsChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const [goals, todayGoals] = await Promise.all([
        goalsService.getGoals(),
        goalsService.getTodayGoals(),
      ]);
      if (!goals || goals.length === 0) return null;

      const active = goals.filter((g: any) => g.status === 'active');
      const parts: string[] = [];
      parts.push(`${active.length} active goal${active.length !== 1 ? 's' : ''}`);

      // Category breakdown
      const cats: Record<string, number> = {};
      for (const g of active) cats[g.category] = (cats[g.category] || 0) + 1;
      const catStr = Object.entries(cats).map(([k, v]) => `${k} (${v})`).join(', ');
      if (catStr) parts.push(`Categories: ${catStr}`);

      // Today's completion
      const completedToday = todayGoals.filter((g: any) => g.completedToday).length;
      if (todayGoals.length > 0) parts.push(`Today: ${completedToday}/${todayGoals.length} done`);

      // Top streaks
      const topStreaks = active
        .filter((g: any) => g.currentStreak > 0)
        .sort((a: any, b: any) => b.currentStreak - a.currentStreak)
        .slice(0, 3)
        .map((g: any) => `"${g.title}" (${g.currentStreak}d streak)`);
      if (topStreaks.length > 0) parts.push(`Top streaks: ${topStreaks.join(', ')}`);

      return {
        content: `Goals. ${parts.join('. ')}.`,
        type: 'context',
        source: 'goals',
      };
    } catch { return null; }
  }

  private async achievementsQuestsChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const [achievementsData, quests] = await Promise.all([
        rewardsService.getAchievements(),
        rewardsService.getQuests('all'),
      ]);

      const parts: string[] = [];

      // Overall achievement progress
      const overall = achievementsData?.progress?.overall;
      if (overall) {
        parts.push(`${overall.unlocked}/${overall.total} achievements (${Math.round(overall.percentage)}%)`);
      }

      // Recently unlocked (unviewed)
      const unviewed: any[] = achievementsData?.unviewed ?? [];
      if (unviewed.length > 0) {
        const names = unviewed.slice(0, 3).map((a: any) =>
          `"${a.achievementId?.name ?? 'Unknown'}" (${a.achievementId?.rarity ?? ''} ${a.achievementId?.category ?? ''})`
        ).join(', ');
        parts.push(`Newly unlocked: ${names}`);
      }

      // Near-completion achievements (motivational)
      const recommended: any[] = achievementsData?.recommended ?? [];
      if (recommended.length > 0) {
        const nearStr = recommended.slice(0, 2).map((a: any) =>
          `"${a.name}" ${a.currentProgress}/${a.target}`
        ).join(', ');
        parts.push(`Almost there: ${nearStr}`);
      }

      // Active quests with progress
      const activeQuests: any[] = (quests ?? []).filter((q: any) => !q.completed);
      if (activeQuests.length > 0) {
        const questStr = activeQuests.slice(0, 4).map((q: any) =>
          `"${q.name}" ${q.currentProgress}/${q.target} (${q.type})`
        ).join(', ');
        parts.push(`Active quests: ${questStr}`);
      }

      if (parts.length === 0) return null;
      return {
        content: `Achievements & quests. ${parts.join('. ')}.`,
        type: 'context',
        source: 'achievements_quests',
      };
    } catch { return null; }
  }

  // ==================== UTILITY ====================

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  private avg(arr: number[]): number {
    return arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
  }

  private stdDev(arr: number[]): number {
    if (arr.length < 2) return 0;
    const mean = this.avg(arr);
    const variance = arr.reduce((s, v) => s + (v - mean) ** 2, 0) / arr.length;
    return Math.sqrt(variance);
  }

  private mode(arr: string[]): string | null {
    if (arr.length === 0) return null;
    const counts: Record<string, number> = {};
    for (const v of arr) counts[v] = (counts[v] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  }

  /** Read today's ML raw features from AsyncStorage (stored by UnifiedMLDataCollector). */
  private async getMLFeatures(userId: string): Promise<any | null> {
    try {
      const today = this.formatDate(new Date());
      const key = `ml_features_${userId}_${today}`;
      const data = await AsyncStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch { return null; }
  }

  /** Location behavior chunk — social, home, study, workout, leisure time. */
  private async locationBehaviorChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const mlFeatures = await this.getMLFeatures(userId);
      if (!mlFeatures) return null;

      const parts: string[] = [];
      if (mlFeatures.loc_home_dur > 0) parts.push(`${Math.round(mlFeatures.loc_home_dur)}min at home`);
      if (mlFeatures.loc_social_dur > 0) parts.push(`${Math.round(mlFeatures.loc_social_dur)}min socializing`);
      if (mlFeatures.loc_study_dur > 0) parts.push(`${Math.round(mlFeatures.loc_study_dur)}min studying`);
      if (mlFeatures.loc_workout_dur > 0) parts.push(`${Math.round(mlFeatures.loc_workout_dur)}min at workout`);
      if (mlFeatures.loc_leisure_dur > 0) parts.push(`${Math.round(mlFeatures.loc_leisure_dur)}min leisure`);

      if (parts.length === 0) return null;

      return {
        content: `Today's location patterns. ${parts.join(', ')}.`,
        type: 'activity',
        source: 'location_behavior',
      };
    } catch { return null; }
  }

  // ==================== NEW CHUNK METHODS (gaps #1-14) ====================

  // Gap #3,#4: 7d health trends with daily values for pattern detection
  private async healthTrendsChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const today = this.formatDate(new Date());
      const weekAgo = this.formatDate(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
      const data = await UnifiedDatabaseService.getHealthDataRange(userId, weekAgo, today);

      if (data.length < 3) return null;

      const parts: string[] = [];

      // Daily steps values for trend detection
      const steps = data.map((d: any) => d.steps).filter((v: number) => v > 0);
      if (steps.length >= 3) {
        parts.push(`Steps: ${steps.map((s: number) => Math.round(s / 1000) + 'k').join(',')}`);
      }

      // Daily HR values
      const hr = data.map((d: any) => d.heart_rate_avg).filter((v: number) => v > 0);
      if (hr.length >= 3) {
        parts.push(`HR avg: ${hr.map((h: number) => Math.round(h)).join(',')}`);
      }

      // Daily exercise minutes
      const exercise = data.map((d: any) => d.exercise_minutes).filter((v: number) => v > 0);
      if (exercise.length >= 2) {
        parts.push(`Exercise: ${exercise.map((e: number) => e + 'min').join(',')}`);
      }

      // Daily active calories
      const calories = data.map((d: any) => d.active_calories).filter((v: number) => v > 0);
      if (calories.length >= 2) {
        parts.push(`Active cal: ${calories.map((c: number) => Math.round(c)).join(',')}`);
      }

      // Daily walking distance
      const distance = data.map((d: any) => d.walking_distance_m).filter((v: number) => v > 0);
      if (distance.length >= 2) {
        parts.push(`Walk dist: ${distance.map((d: number) => (d / 1000).toFixed(1) + 'km').join(',')}`);
      }

      if (parts.length === 0) return null;

      return {
        content: `Health trends (7d daily). ${parts.join('. ')}.`,
        type: 'health_data',
        source: 'health_trends_7d',
      };
    } catch { return null; }
  }

  // Gap #5: Top apps as standalone chunk (more detail than phoneUsageChunk)
  private async topAppsChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const today = this.formatDate(new Date());
      const usage = await UnifiedDatabaseService.getPhoneUsage(userId, today);

      if (!usage?.top_apps_json) return null;

      const topApps = typeof usage.top_apps_json === 'string'
        ? JSON.parse(usage.top_apps_json)
        : usage.top_apps_json;

      if (!Array.isArray(topApps) || topApps.length === 0) return null;

      const appList = topApps.slice(0, 5).map((app: any) => {
        const name = app.packageName || app.name || 'unknown';
        const hours = (app.timeMs / 3600000).toFixed(1);
        return `${name} (${hours}h)`;
      }).join(', ');

      return {
        content: `Top apps today. ${appList}.`,
        type: 'phone',
        source: 'top_apps',
      };
    } catch { return null; }
  }

  // Gap #8: Activity log summarization
  private async activityLogChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const now = Date.now();
      const weekAgoMs = now - 7 * 24 * 60 * 60 * 1000;
      const activities = await UnifiedDatabaseService.getActivityLog(userId, weekAgoMs, now);

      if (activities.length === 0) return null;

      // Group by activity type
      const byType: Record<string, { count: number; totalSeconds: number }> = {};
      for (const a of activities) {
        const type = a.activity_type || 'unknown';
        if (!byType[type]) byType[type] = { count: 0, totalSeconds: 0 };
        byType[type].count++;
        byType[type].totalSeconds += a.duration_seconds || 0;
      }

      const parts = Object.entries(byType)
        .sort(([, a], [, b]) => b.totalSeconds - a.totalSeconds)
        .slice(0, 5)
        .map(([type, data]) => `${type}: ${data.count}x ${Math.round(data.totalSeconds / 60)}min`);

      return {
        content: `Activity types (7d). ${parts.join(', ')}.`,
        type: 'activity',
        source: 'activity_log',
      };
    } catch { return null; }
  }

  // Gap #9: Advanced journal summarization (all recent)
  private async advancedJournalChunks(userId: string): Promise<(RAGChunk | null)[]> {
    try {
      const entries = await UnifiedDatabaseService.getJournalEntries(userId, 'advanced', 30, 30);
      return entries.map((e: any) => {
        const parts: string[] = [];
        if (e.content_preview) parts.push(e.content_preview);
        if (e.mood) parts.push(`Mood: ${e.mood}`);
        if (e.stress_level) parts.push(`Stress: ${e.stress_level}/10`);
        if (e.energy_level) parts.push(`Energy: ${e.energy_level}/10`);
        if (e.category) parts.push(`Category: ${e.category}`);
        // Gap #11: Extract emotion tags
        if (e.emotions_json) {
          try {
            const emotions = JSON.parse(e.emotions_json);
            if (Array.isArray(emotions) && emotions.length > 0) {
              parts.push(`Emotions: ${emotions.join(', ')}`);
            }
          } catch { /* ignore */ }
        }
        return {
          content: `Advanced journal (${new Date(e.created_at).toLocaleDateString()}). ${parts.join('. ')}.`,
          type: 'journal' as const,
          source: 'advanced_journal',
        };
      });
    } catch { return []; }
  }

  // Gap #14: Derived features (rolling averages, computed trends)
  private async derivedFeaturesChunk(userId: string): Promise<RAGChunk | null> {
    try {
      const today = this.formatDate(new Date());
      const features = await UnifiedDatabaseService.getDerivedFeatures(userId, today);

      if (features.length === 0) return null;

      // Convert to human-readable insights
      const insights: string[] = [];
      for (const f of features.slice(0, 8)) {
        const name = f.feature_name.replace(/_/g, ' ');
        const window = f.window_days > 1 ? ` (${f.window_days}d)` : '';
        insights.push(`${name}${window}: ${f.value.toFixed(2)}`);
      }

      return {
        content: `Derived features. ${insights.join(', ')}.`,
        type: 'health_data',
        source: 'derived_features',
      };
    } catch { return null; }
  }
}

export default DataSummarizationService.getInstance();
export { DataSummarizationService };
