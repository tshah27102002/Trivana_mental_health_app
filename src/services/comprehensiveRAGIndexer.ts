/**
 * Comprehensive RAG Indexer
 * Automatically indexes ALL collected data into VANA's RAG system
 * Integrates: User Profile, Lifestyle/Stress Assessments, ML Data, Journals, Mood, Meditation
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import OnDeviceRAGService from './onDeviceRAGService';
import UserProfileService, { UserProfile } from './userProfileService';
import UnifiedMLDataCollector, { MLRawFeatureData } from './UnifiedMLDataCollector';
import SmartSleepTracker, { SleepSession } from './smartSleepTracker';
import TimeWindowService from './timeWindowService';

interface IndexingStats {
  totalDocuments: number;
  profileIndexed: boolean;
  lifestyleIndexed: boolean;
  stressIndexed: boolean;
  mlDataIndexed: boolean;
  sleepDataIndexed: boolean;
  journalsIndexed: boolean;
  moodIndexed: boolean;
  breathingIndexed: boolean;
  lastIndexTime: number;
  errors: string[];
}

class ComprehensiveRAGIndexer {
  private static instance: ComprehensiveRAGIndexer;
  private isInitialized = false;
  private stats: IndexingStats = {
    totalDocuments: 0,
    profileIndexed: false,
    lifestyleIndexed: false,
    stressIndexed: false,
    mlDataIndexed: false,
    sleepDataIndexed: false,
    journalsIndexed: false,
    moodIndexed: false,
    breathingIndexed: false,
    lastIndexTime: 0,
    errors: []
  };

  static getInstance(): ComprehensiveRAGIndexer {
    if (!ComprehensiveRAGIndexer.instance) {
      ComprehensiveRAGIndexer.instance = new ComprehensiveRAGIndexer();
    }
    return ComprehensiveRAGIndexer.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    console.log('🔍 Initializing Comprehensive RAG Indexer...');
    this.isInitialized = true;
    console.log('✅ Comprehensive RAG Indexer initialized');
  }

  /**
   * Index ALL user data to RAG system
   * Call this after login or when user completes profile/assessments
   */
  async indexAllUserData(userId: string): Promise<IndexingStats> {
    console.log('\n📊 ═══════════════════════════════════════════════════════');
    console.log('📊 INDEXING ALL USER DATA TO RAG');
    console.log('📊 ═══════════════════════════════════════════════════════\n');

    this.stats.errors = [];
    let documentsIndexed = 0;

    try {
      // 1. Index User Profile Data
      console.log('👤 [1/4] Indexing User Profile...');
      const profileDocs = await this.indexUserProfile();
      documentsIndexed += profileDocs;
      this.stats.profileIndexed = profileDocs > 0;
      console.log(`✅ Indexed ${profileDocs} profile documents\n`);

      // 2. Index Lifestyle Assessment
      console.log('🏃 [2/4] Indexing Lifestyle Assessment...');
      const lifestyleDocs = await this.indexLifestyleAssessment(userId);
      documentsIndexed += lifestyleDocs;
      this.stats.lifestyleIndexed = lifestyleDocs > 0;
      console.log(`✅ Indexed ${lifestyleDocs} lifestyle documents\n`);

      // 3. Index Stress Assessment
      console.log('😰 [3/4] Indexing Stress Assessment...');
      const stressDocs = await this.indexStressAssessment(userId);
      documentsIndexed += stressDocs;
      this.stats.stressIndexed = stressDocs > 0;
      console.log(`✅ Indexed ${stressDocs} stress assessment documents\n`);

      // 4. Index ML Research Data (47 features)
      console.log('🧠 [4/5] Indexing ML Model Data...');
      const mlDocs = await this.indexMLModelData(userId);
      documentsIndexed += mlDocs;
      this.stats.mlDataIndexed = mlDocs > 0;
      console.log(`✅ Indexed ${mlDocs} ML data documents\n`);

      // 5. Index Sleep Data (Smart Sleep Tracker)
      console.log('😴 [5/8] Indexing Sleep Data...');
      const sleepDocs = await this.indexSleepData(userId);
      documentsIndexed += sleepDocs;
      this.stats.sleepDataIndexed = sleepDocs > 0;
      console.log(`✅ Indexed ${sleepDocs} sleep documents\n`);

      // 6. Index Journal Entries (Last 7 days)
      console.log('📔 [6/8] Indexing Journal Entries (7-day window)...');
      const journalDocs = await this.indexJournalEntries(userId, 7);
      documentsIndexed += journalDocs;
      this.stats.journalsIndexed = journalDocs > 0;
      console.log(`✅ Indexed ${journalDocs} journal documents\n`);

      // 7. Index Mood Entries (Last 7 days)
      console.log('😊 [7/8] Indexing Mood Entries (7-day window)...');
      const moodDocs = await this.indexMoodEntries(userId, 7);
      documentsIndexed += moodDocs;
      this.stats.moodIndexed = moodDocs > 0;
      console.log(`✅ Indexed ${moodDocs} mood documents\n`);

      // 8. Index Breathing Sessions (Last 7 days)
      console.log('🧘 [8/8] Indexing Breathing Sessions (7-day window)...');
      const breathingDocs = await this.indexBreathingSessions(userId, 7);
      documentsIndexed += breathingDocs;
      this.stats.breathingIndexed = breathingDocs > 0;
      console.log(`✅ Indexed ${breathingDocs} breathing documents\n`);

      this.stats.totalDocuments = documentsIndexed;
      this.stats.lastIndexTime = Date.now();

      // Clean up old vectors (keep last 30 days only to prevent unbounded growth)
      console.log('🧹 [9/9] Cleaning up old vectors (>30 days)...');
      const removedCount = await OnDeviceRAGService.cleanupOldVectors(30);
      console.log(`✅ Removed ${removedCount} old vectors\n`);

      // Get vector age distribution for debugging
      await OnDeviceRAGService.getVectorAgeDistribution();

      console.log('📊 ═══════════════════════════════════════════════════════');
      console.log(`📊 INDEXING COMPLETE: ${documentsIndexed} documents indexed`);
      console.log('📊 ═══════════════════════════════════════════════════════\n');

      return this.stats;

    } catch (error) {
      console.error('❌ Error indexing user data:', error);
      this.stats.errors.push(`Indexing failed: ${error.message}`);
      return this.stats;
    }
  }

  /**
   * 1. Index User Profile Data
   * Includes: name, university, major, goals, preferences, stressors, coping strategies
   */
  private async indexUserProfile(): Promise<number> {
    try {
      const profile = await UserProfileService.getProfile();
      if (!profile) {
        console.log('⏭️  No user profile found, skipping');
        return 0;
      }

      let documentsIndexed = 0;

      // Index basic profile info
      const displayName = profile.preferredName || profile.firstName;
      let profileContent = `User Profile:
Name: ${displayName} ${profile.lastName}
Email: ${profile.email}`;

      if (profile.dateOfBirth) {
        const age = this.calculateAge(profile.dateOfBirth);
        profileContent += `\nAge: ${age} years old`;
      }

      if (profile.gender) {
        profileContent += `\nGender: ${profile.gender}`;
      }

      if (profile.university) {
        profileContent += `\nUniversity: ${profile.university}`;
      }

      if (profile.major) {
        profileContent += `\nMajor: ${profile.major}`;
      }

      if (profile.year) {
        profileContent += `\nAcademic Year: ${profile.year}`;
      }

      if (profile.occupation) {
        profileContent += `\nOccupation: ${profile.occupation}`;
      }

      if (profile.communicationStyle) {
        profileContent += `\nPreferred Communication Style: ${profile.communicationStyle}`;
      }

      await OnDeviceRAGService.addDocument(
        profileContent,
        'context',
        `profile_${profile.userId}`,
        ['profile', 'personal', 'user'],
        false
      );
      documentsIndexed++;

      // Index mental health goals (separate document for better retrieval)
      if (profile.mentalHealthGoals && profile.mentalHealthGoals.length > 0) {
        const goalsContent = `Mental Health Goals:
${profile.mentalHealthGoals.map((goal, idx) => `${idx + 1}. ${goal}`).join('\n')}

These are the areas I want to work on and improve in my mental health journey.`;

        await OnDeviceRAGService.addDocument(
          goalsContent,
          'context',
          `goals_${profile.userId}`,
          ['goals', 'mental-health', 'aspirations'],
          false
        );
        documentsIndexed++;
      }

      // Index stressors
      if (profile.stressors && profile.stressors.length > 0) {
        const stressorsContent = `Current Stressors and Challenges:
${profile.stressors.map((stressor, idx) => `${idx + 1}. ${stressor}`).join('\n')}

These are the main sources of stress and difficulty in my life right now.`;

        await OnDeviceRAGService.addDocument(
          stressorsContent,
          'context',
          `stressors_${profile.userId}`,
          ['stress', 'challenges', 'difficulties'],
          false
        );
        documentsIndexed++;
      }

      // Index coping strategies
      if (profile.copingStrategies && profile.copingStrategies.length > 0) {
        const copingContent = `Coping Strategies and Techniques:
${profile.copingStrategies.map((strategy, idx) => `${idx + 1}. ${strategy}`).join('\n')}

These are the coping mechanisms and strategies I use to manage stress and difficult emotions.`;

        await OnDeviceRAGService.addDocument(
          copingContent,
          'context',
          `coping_${profile.userId}`,
          ['coping', 'strategies', 'mental-health'],
          false
        );
        documentsIndexed++;
      }

      // Index hobbies and interests
      if (profile.hobbies && profile.hobbies.length > 0) {
        const hobbiesContent = `Hobbies and Interests:
${profile.hobbies.map((hobby, idx) => `${idx + 1}. ${hobby}`).join('\n')}

These are activities I enjoy and that bring me joy and relaxation.`;

        await OnDeviceRAGService.addDocument(
          hobbiesContent,
          'context',
          `hobbies_${profile.userId}`,
          ['hobbies', 'interests', 'activities'],
          false
        );
        documentsIndexed++;
      }

      // Index sleep schedule
      if (profile.sleepSchedule) {
        const sleepContent = `Sleep Schedule:
Preferred Bedtime: ${profile.sleepSchedule.preferredBedtime}
Preferred Wake Time: ${profile.sleepSchedule.preferredWakeTime}

This is my ideal sleep schedule for maintaining good mental and physical health.`;

        await OnDeviceRAGService.addDocument(
          sleepContent,
          'sleep',
          `sleep_schedule_${profile.userId}`,
          ['sleep', 'schedule', 'health'],
          false
        );
        documentsIndexed++;
      }

      return documentsIndexed;

    } catch (error) {
      console.error('❌ Error indexing user profile:', error);
      this.stats.errors.push(`Profile indexing: ${error.message}`);
      return 0;
    }
  }

  /**
   * 2. Index Lifestyle Assessment Answers
   * 6 questions about daily habits, exercise, sleep, social life
   */
  private async indexLifestyleAssessment(userId: string): Promise<number> {
    try {
      // Load lifestyle assessment answers from AsyncStorage
      const lifestyleData = await AsyncStorage.getItem(`lifestyle_assessment_${userId}`);
      if (!lifestyleData) {
        console.log('⏭️  No lifestyle assessment found, skipping');
        return 0;
      }

      const lifestyle = JSON.parse(lifestyleData);
      let documentsIndexed = 0;

      // Create comprehensive lifestyle summary
      let lifestyleContent = 'Lifestyle Assessment:\n\n';

      if (lifestyle.question1) {
        lifestyleContent += `Physical Activity: ${lifestyle.question1}\n`;
      }

      if (lifestyle.question2) {
        lifestyleContent += `Sleep Quality: ${lifestyle.question2}\n`;
      }

      if (lifestyle.question3) {
        lifestyleContent += `Social Connections: ${lifestyle.question3}\n`;
      }

      if (lifestyle.question4) {
        lifestyleContent += `Eating Habits: ${lifestyle.question4}\n`;
      }

      if (lifestyle.question5) {
        lifestyleContent += `Work-Life Balance: ${lifestyle.question5}\n`;
      }

      if (lifestyle.question6) {
        lifestyleContent += `Self-Care Practices: ${lifestyle.question6}\n`;
      }

      lifestyleContent += '\nThis assessment reflects my current lifestyle habits and daily routines.';

      await OnDeviceRAGService.addDocument(
        lifestyleContent,
        'context',
        `lifestyle_${userId}`,
        ['lifestyle', 'habits', 'daily-routine', 'wellness'],
        false
      );
      documentsIndexed++;

      return documentsIndexed;

    } catch (error) {
      console.error('❌ Error indexing lifestyle assessment:', error);
      this.stats.errors.push(`Lifestyle indexing: ${error.message}`);
      return 0;
    }
  }

  /**
   * 3. Index Stress Assessment Answers
   * 5 questions about stress levels, triggers, coping
   */
  private async indexStressAssessment(userId: string): Promise<number> {
    try {
      // Load stress assessment from user data or AsyncStorage
      const stressData = await AsyncStorage.getItem(`stress_assessment_${userId}`);
      if (!stressData) {
        console.log('⏭️  No stress assessment found, skipping');
        return 0;
      }

      const stress = JSON.parse(stressData);
      let documentsIndexed = 0;

      // Create comprehensive stress assessment summary
      let stressContent = 'Stress Assessment:\n\n';

      if (stress.question1) {
        stressContent += `Current Stress Level: ${stress.question1}\n`;
      }

      if (stress.question2) {
        stressContent += `Main Stress Triggers: ${stress.question2}\n`;
      }

      if (stress.question3) {
        stressContent += `Stress Symptoms: ${stress.question3}\n`;
      }

      if (stress.question4) {
        stressContent += `Coping Mechanisms: ${stress.question4}\n`;
      }

      if (stress.question5) {
        stressContent += `Impact on Daily Life: ${stress.question5}\n`;
      }

      if (stress.totalScore !== undefined) {
        stressContent += `\nOverall Stress Score: ${stress.totalScore}/50`;

        // Add interpretation
        if (stress.totalScore >= 40) {
          stressContent += ' (Severe - High stress levels affecting daily functioning)';
        } else if (stress.totalScore >= 30) {
          stressContent += ' (Moderate-High - Significant stress that needs attention)';
        } else if (stress.totalScore >= 20) {
          stressContent += ' (Moderate - Manageable stress with some challenges)';
        } else {
          stressContent += ' (Low-Moderate - Relatively low stress levels)';
        }
      }

      stressContent += '\n\nThis assessment reflects my current stress levels and how I\'m managing them.';

      await OnDeviceRAGService.addDocument(
        stressContent,
        'context',
        `stress_assessment_${userId}`,
        ['stress', 'assessment', 'mental-health', 'coping'],
        false
      );
      documentsIndexed++;

      return documentsIndexed;

    } catch (error) {
      console.error('❌ Error indexing stress assessment:', error);
      this.stats.errors.push(`Stress indexing: ${error.message}`);
      return 0;
    }
  }

  /**
   * 4. Index ML Model Data (47 Research Features)
   * Activity, phone usage, location, sleep, calls, conversations
   */
  private async indexMLModelData(userId: string): Promise<number> {
    try {
      // Get most recent 7 days of ML data
      const allData = await UnifiedMLDataCollector.getAllCollectedData();
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const mlData = allData.filter(d => d.timestamp >= sevenDaysAgo);

      if (!mlData || mlData.length === 0) {
        console.log('⏭️  No ML data found, skipping');
        return 0;
      }

      let documentsIndexed = 0;

      // Index recent ML data summary (last 7 days aggregated)
      const summary = this.aggregateMLData(mlData);

      let mlContent = `Behavioral Data Summary (Last ${mlData.length} days):\n\n`;

      // Activity patterns
      mlContent += `Activity Patterns:
- Walking: ${summary.avgWalking.toFixed(0)} minutes/day
- Running: ${summary.avgRunning.toFixed(0)} minutes/day
- Stationary: ${summary.avgStill.toFixed(0)} minutes/day
- On bike: ${summary.avgBike.toFixed(0)} minutes/day

`;

      // Phone usage patterns
      mlContent += `Phone Usage:
- Daily unlocks: ${summary.avgUnlocks.toFixed(0)} times/day
- Screen time: ${summary.avgScreenTime.toFixed(0)} minutes/day

`;

      // Sleep patterns
      mlContent += `Sleep Patterns:
- Average sleep: ${summary.avgSleepDuration.toFixed(1)} hours/night
- Typical bedtime: ${summary.avgSleepStart}:00
- Typical wake time: ${summary.avgSleepEnd}:00

`;

      // Communication patterns
      mlContent += `Communication:
- Incoming calls: ${summary.avgCallsIn.toFixed(0)}/day (${summary.avgCallDurationIn.toFixed(0)} min)
- Outgoing calls: ${summary.avgCallsOut.toFixed(0)}/day (${summary.avgCallDurationOut.toFixed(0)} min)
- Conversation time: ${summary.avgConvoTime.toFixed(0)} minutes/day

`;

      // Location patterns
      mlContent += `Location Time Distribution:
- Home: ${summary.avgHomeTime.toFixed(1)} hours/day
- Study/Work: ${summary.avgStudyTime.toFixed(1)} hours/day
- Social: ${summary.avgSocialTime.toFixed(1)} hours/day
- Leisure: ${summary.avgLeisureTime.toFixed(1)} hours/day

`;

      mlContent += 'This data reflects my actual behavioral patterns and daily routines tracked by my device sensors.';

      await OnDeviceRAGService.addDocument(
        mlContent,
        'health_data',
        `ml_summary_${userId}_${Date.now()}`,
        ['behavior', 'activity', 'patterns', 'data', 'habits'],
        false
      );
      documentsIndexed++;

      return documentsIndexed;

    } catch (error) {
      console.error('❌ Error indexing ML data:', error);
      this.stats.errors.push(`ML data indexing: ${error.message}`);
      return 0;
    }
  }

  /**
   * Aggregate ML data from multiple days
   */
  private aggregateMLData(data: MLRawFeatureData[]): any {
    const count = data.length;
    if (count === 0) return null;

    const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
    const avg = (arr: number[]) => sum(arr) / arr.length;

    return {
      // Activity (convert to daily averages)
      avgWalking: avg(data.map(d => d.act_walking_ep_0)),
      avgRunning: avg(data.map(d => d.act_running_ep_0)),
      avgBike: avg(data.map(d => d.act_on_bike_ep_0)),
      avgStill: avg(data.map(d => d.act_still_ep_0)),

      // Phone usage
      avgUnlocks: avg(data.map(d => d.unlock_num_ep_0)),
      avgScreenTime: avg(data.map(d => d.unlock_duration_ep_0)),

      // Sleep (convert minutes to hours)
      avgSleepDuration: avg(data.map(d => d.sleep_duration)) / 60,
      avgSleepStart: avg(data.map(d => d.sleep_start)),
      avgSleepEnd: avg(data.map(d => d.sleep_end)),

      // Calls (note: no _ep_0 suffix in new interface)
      avgCallsIn: avg(data.map(d => d.call_in_num)),
      avgCallsOut: avg(data.map(d => d.call_out_num)),
      avgCallDurationIn: avg(data.map(d => d.call_in_duration)),
      avgCallDurationOut: avg(data.map(d => d.call_out_duration)),

      // Conversation
      avgConvoTime: avg(data.map(d => d.audio_convo_duration_ep_0)),

      // Location
      avgHomeTime: avg(data.map(d => d.loc_home_dur)),
      avgStudyTime: avg(data.map(d => d.loc_study_dur)),
      avgSocialTime: avg(data.map(d => d.loc_social_dur)),
      avgLeisureTime: avg(data.map(d => d.loc_leisure_dur)),
    };
  }

  /**
   * 5. Index Sleep Data from Smart Sleep Tracker
   * Recent sleep sessions with quality metrics
   */
  private async indexSleepData(userId: string): Promise<number> {
    try {
      // Initialize Smart Sleep Tracker
      await SmartSleepTracker.initialize(userId);

      // Get recent sleep sessions (last 7 days)
      const sessions = await SmartSleepTracker.getSleepSessions(7);

      if (!sessions || sessions.length === 0) {
        console.log('⏭️  No sleep data found, skipping');
        return 0;
      }

      let documentsIndexed = 0;

      // Index sleep statistics summary
      const stats = await SmartSleepTracker.getSleepStats(30);

      let sleepStatsContent = `Sleep Patterns (Last 30 days):

Average Sleep Duration: ${(stats.averageSleepDuration / 60).toFixed(1)} hours per night
Average Bedtime: ${stats.averageBedtime}:00
Average Wake Time: ${stats.averageWakeTime}:00
Sleep Consistency: ${(stats.sleepConsistency * 100).toFixed(0)}% (${stats.sleepConsistency >= 0.7 ? 'Good' : stats.sleepConsistency >= 0.5 ? 'Fair' : 'Needs Improvement'})

Sleep Quality Distribution:
- Excellent nights: ${stats.excellentNights}/${stats.totalNights}
- Good nights: ${stats.goodNights}/${stats.totalNights}
- Fair nights: ${stats.fairNights}/${stats.totalNights}
- Poor nights: ${stats.poorNights}/${stats.totalNights}

This reflects my actual sleep patterns detected from phone usage behavior.`;

      await OnDeviceRAGService.addDocument(
        sleepStatsContent,
        'sleep',
        `sleep_stats_${userId}`,
        ['sleep', 'patterns', 'health', 'rest'],
        false
      );
      documentsIndexed++;

      // Index recent sleep sessions (last 3 nights for detail)
      const recentSessions = sessions.slice(0, 3);

      for (const session of recentSessions) {
        const date = new Date(session.sleepStart);
        const durationHours = (session.duration / 60).toFixed(1);

        let sessionContent = `Sleep Session - ${date.toLocaleDateString()}:

Bedtime: ${new Date(session.sleepStart).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
Wake Time: ${new Date(session.sleepEnd).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
Duration: ${durationHours} hours
Quality: ${session.quality.charAt(0).toUpperCase() + session.quality.slice(1)}
Source: ${session.source === 'phone_usage' ? 'Detected from phone usage' : session.source}`;

        if (session.interruptions > 0) {
          sessionContent += `\nInterruptions: ${session.interruptions} (${session.totalInterruptionTime} minutes of phone usage during sleep)`;
        }

        if (session.confidence < 1) {
          sessionContent += `\nDetection Confidence: ${(session.confidence * 100).toFixed(0)}%`;
        }

        await OnDeviceRAGService.addDocument(
          sessionContent,
          'sleep',
          `sleep_session_${session.id}`,
          ['sleep', 'night', session.quality, session.date],
          false
        );
        documentsIndexed++;
      }

      return documentsIndexed;

    } catch (error) {
      console.error('❌ Error indexing sleep data:', error);
      this.stats.errors.push(`Sleep indexing: ${error.message}`);
      return 0;
    }
  }

  /**
   * 6. Index Journal Entries (Last 7 days)
   * Each entry indexed separately for better retrieval
   */
  private async indexJournalEntries(userId: string, days: number = 7): Promise<number> {
    try {
      // Load all journal entries from AsyncStorage
      const stored = await AsyncStorage.getItem('journalEntries');
      if (!stored) {
        console.log('⏭️  No journal entries found, skipping');
        return 0;
      }

      const allEntries = JSON.parse(stored);

      // Filter to last N days using TimeWindowService
      const recentEntries = TimeWindowService.filterByDays(allEntries, days);

      // Limit to max 50 entries even if more exist
      const entriesToIndex = TimeWindowService.limitToRecent(recentEntries, 50);

      console.log(`📔 Found ${allEntries.length} total journals, ${recentEntries.length} in last ${days} days, indexing ${entriesToIndex.length}`);

      if (entriesToIndex.length === 0) {
        console.log('⏭️  No recent journal entries to index');
        return 0;
      }

      let documentsIndexed = 0;

      // Index each journal entry separately
      for (const entry of entriesToIndex) {
        const date = new Date(entry.createdAt || entry.timestamp || Date.now()).toLocaleDateString();
        const moodLabel = entry.mood
          ? ['😢 Very Sad', '😕 Sad', '😐 Neutral', '🙂 Happy', '😄 Very Happy'][entry.mood - 1]
          : 'No mood recorded';

        let journalContent = `Journal Entry - ${date}:

Title: ${entry.title || 'Untitled'}
Mood: ${moodLabel}

${entry.content || ''}`;

        if (entry.tags && entry.tags.length > 0) {
          journalContent += `\n\nTags: ${entry.tags.join(', ')}`;
        }

        await OnDeviceRAGService.addDocument(
          journalContent,
          'journal',
          `journal_${entry.id}`,
          ['journal', 'entry', 'personal', ...(entry.tags || [])],
          false
        );
        documentsIndexed++;
      }

      return documentsIndexed;

    } catch (error) {
      console.error('❌ Error indexing journal entries:', error);
      this.stats.errors.push(`Journal indexing: ${error.message}`);
      return 0;
    }
  }

  /**
   * 7. Index Mood Entries (Last 7 days)
   * Aggregated by day for better summary
   */
  private async indexMoodEntries(userId: string, days: number = 7): Promise<number> {
    try {
      // Load mood entries from AsyncStorage
      const stored = await AsyncStorage.getItem('mood_entries');
      if (!stored) {
        console.log('⏭️  No mood entries found, skipping');
        return 0;
      }

      const allMoodEntries = JSON.parse(stored);

      // Filter to last N days
      const recentMoods = TimeWindowService.filterByDays(allMoodEntries, days);

      console.log(`😊 Found ${allMoodEntries.length} total moods, ${recentMoods.length} in last ${days} days`);

      if (recentMoods.length === 0) {
        console.log('⏭️  No recent mood entries to index');
        return 0;
      }

      // Group by day
      const moodsByDay = TimeWindowService.groupByDay(recentMoods);

      let documentsIndexed = 0;

      // Create summary document
      let moodSummary = `Mood Tracking (Last ${days} days):\n\n`;

      const dayEntries: string[] = [];
      moodsByDay.forEach((moods, date) => {
        const avgMood = moods.reduce((sum, m) => sum + (m.rating || m.mood || 3), 0) / moods.length;
        const moodLabel = avgMood >= 4 ? '😄 Happy' : avgMood >= 3 ? '🙂 Okay' : avgMood >= 2 ? '😐 Neutral' : '😕 Low';

        let dayEntry = `${date}: ${moodLabel} (${avgMood.toFixed(1)}/5)`;

        // Include notes if any
        const notes = moods.filter(m => m.notes).map(m => m.notes).join('; ');
        if (notes) {
          dayEntry += ` - ${notes}`;
        }

        dayEntries.push(dayEntry);
      });

      moodSummary += dayEntries.join('\n');

      // Calculate trend
      const moodValues = Array.from(moodsByDay.values())
        .map(moods => moods.reduce((sum, m) => sum + (m.rating || m.mood || 3), 0) / moods.length);

      const avgMood = moodValues.reduce((a, b) => a + b, 0) / moodValues.length;
      const trend = moodValues.length > 1
        ? moodValues[moodValues.length - 1] - moodValues[0]
        : 0;

      moodSummary += `\n\nAverage Mood: ${avgMood.toFixed(1)}/5`;
      moodSummary += `\nTrend: ${trend > 0.5 ? '📈 Improving' : trend < -0.5 ? '📉 Declining' : '➡️ Stable'}`;

      await OnDeviceRAGService.addDocument(
        moodSummary,
        'mood',
        `mood_summary_${userId}_${days}d`,
        ['mood', 'tracking', 'mental-health', 'emotions'],
        false
      );
      documentsIndexed++;

      return documentsIndexed;

    } catch (error) {
      console.error('❌ Error indexing mood entries:', error);
      this.stats.errors.push(`Mood indexing: ${error.message}`);
      return 0;
    }
  }

  /**
   * 8. Index Breathing/Meditation Sessions (Last 7 days)
   * Each session indexed separately
   */
  private async indexBreathingSessions(userId: string, days: number = 7): Promise<number> {
    try {
      // Load breathing sessions from AsyncStorage
      const stored = await AsyncStorage.getItem('breathingSessions');
      if (!stored) {
        console.log('⏭️  No breathing sessions found, skipping');
        return 0;
      }

      const allSessions = JSON.parse(stored);

      // Filter to last N days
      const recentSessions = TimeWindowService.filterByDays(allSessions, days);

      // Limit to max 20 sessions
      const sessionsToIndex = TimeWindowService.limitToRecent(recentSessions, 20);

      console.log(`🧘 Found ${allSessions.length} total sessions, ${recentSessions.length} in last ${days} days, indexing ${sessionsToIndex.length}`);

      if (sessionsToIndex.length === 0) {
        console.log('⏭️  No recent breathing sessions to index');
        return 0;
      }

      let documentsIndexed = 0;

      // Index each session
      for (const session of sessionsToIndex) {
        const date = new Date(session.completedAt).toLocaleDateString();
        const durationMinutes = Math.round(session.duration / 60);
        const durationSeconds = session.duration % 60;
        const durationText = durationMinutes > 0
          ? `${durationMinutes} minute${durationMinutes > 1 ? 's' : ''}${durationSeconds > 0 ? ` ${durationSeconds}s` : ''}`
          : `${durationSeconds} seconds`;

        const stressReduction = (session.stressLevelBefore && session.stressLevelAfter)
          ? session.stressLevelBefore - session.stressLevelAfter
          : 0;
        const moodImprovement = (session.moodBefore && session.moodAfter)
          ? session.moodAfter - session.moodBefore
          : 0;

        let sessionContent = `Meditation/Breathing Session - ${date}:

Type: ${session.type}
Duration: ${durationText}`;

        if (session.stressLevelBefore !== undefined) {
          sessionContent += `\nStress Before: ${session.stressLevelBefore}/10`;
        }
        if (session.stressLevelAfter !== undefined) {
          sessionContent += `\nStress After: ${session.stressLevelAfter}/10`;
        }
        if (stressReduction !== 0) {
          sessionContent += `\nStress Reduction: ${stressReduction} points`;
        }
        if (session.moodBefore !== undefined) {
          sessionContent += `\nMood Before: ${session.moodBefore}/10`;
        }
        if (session.moodAfter !== undefined) {
          sessionContent += `\nMood After: ${session.moodAfter}/10`;
        }
        if (moodImprovement !== 0) {
          sessionContent += `\nMood Improvement: ${moodImprovement > 0 ? '+' : ''}${moodImprovement} points`;
        }

        await OnDeviceRAGService.addDocument(
          sessionContent,
          'meditation',
          `meditation_${session.id}`,
          ['meditation', 'breathing', 'relaxation', session.type],
          false
        );
        documentsIndexed++;
      }

      return documentsIndexed;

    } catch (error) {
      console.error('❌ Error indexing breathing sessions:', error);
      this.stats.errors.push(`Breathing indexing: ${error.message}`);
      return 0;
    }
  }

  /**
   * Calculate age from date of birth
   */
  private calculateAge(dateOfBirth: string): number {
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    return age;
  }

  /**
   * Re-index specific data type
   */
  async reindexDataType(userId: string, dataType: 'profile' | 'lifestyle' | 'stress' | 'ml' | 'sleep' | 'journals' | 'mood' | 'breathing'): Promise<number> {
    console.log(`🔄 Re-indexing ${dataType} data...`);

    switch (dataType) {
      case 'profile':
        return await this.indexUserProfile();
      case 'lifestyle':
        return await this.indexLifestyleAssessment(userId);
      case 'stress':
        return await this.indexStressAssessment(userId);
      case 'ml':
        return await this.indexMLModelData(userId);
      case 'sleep':
        return await this.indexSleepData(userId);
      case 'journals':
        return await this.indexJournalEntries(userId, 7);
      case 'mood':
        return await this.indexMoodEntries(userId, 7);
      case 'breathing':
        return await this.indexBreathingSessions(userId, 7);
      default:
        return 0;
    }
  }

  /**
   * Get indexing statistics
   */
  getStats(): IndexingStats {
    return { ...this.stats };
  }

  /**
   * Clear all indexed data
   */
  async clearAllIndexedData(): Promise<void> {
    try {
      await OnDeviceRAGService.clearAllData();
      this.stats = {
        totalDocuments: 0,
        profileIndexed: false,
        lifestyleIndexed: false,
        stressIndexed: false,
        mlDataIndexed: false,
        sleepDataIndexed: false,
        journalsIndexed: false,
        moodIndexed: false,
        breathingIndexed: false,
        lastIndexTime: 0,
        errors: []
      };
      console.log('🗑️ Cleared all indexed data');
    } catch (error) {
      console.error('❌ Error clearing indexed data:', error);
    }
  }
}

export default ComprehensiveRAGIndexer.getInstance();
export { ComprehensiveRAGIndexer, IndexingStats };
