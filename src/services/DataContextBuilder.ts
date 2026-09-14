/**
 * DATA CONTEXT BUILDER
 * Builds personalized chat context for the Qwen2.5 LLM.
 * Combines semantic search results with essential context and alerts.
 * Budget: ~800 tokens to fit in LLM's 4096 context window alongside
 * system prompt (~250 tokens), conversation history (~500 tokens),
 * and response budget (500 tokens).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import OnDeviceRAGService from './onDeviceRAGService';
import UnifiedDatabaseService from './UnifiedDatabaseService';
import { pointsService } from './pointsService';
import { therapeuticPrompts } from '../data/therapeuticPrompts';
import { goalsService } from './goalsService';

const APP_KNOWLEDGE_SEEDED_KEY = 'vana_app_knowledge_rag_v1';

class DataContextBuilder {
  private static instance: DataContextBuilder;
  /** In-memory flag — once seeded, skip all AsyncStorage + vector checks for the session. */
  private appKnowledgeSeeded = false;

  private constructor() {}

  static getInstance(): DataContextBuilder {
    if (!DataContextBuilder.instance) {
      DataContextBuilder.instance = new DataContextBuilder();
    }
    return DataContextBuilder.instance;
  }

  /**
   * Seed app feature knowledge as individual RAG chunks (runs once).
   * Each topic area becomes its own chunk so semantic search retrieves
   * only what's relevant to the user's question — not the entire blob.
   */
  async seedAppKnowledge(): Promise<void> {
    // Each entry becomes one RAG chunk — semantically searchable
    const knowledgeChunks: Array<{ content: string; source: string }> = [
      {
        content: 'Breathing exercises in the Mindfulness tab: ' +
          'Box Breathing (4-4-4-4 — calms nervous system, focus, Navy SEALs stress relief). ' +
          '4-7-8 Technique (inhale 4 hold 7 exhale 8 — parasympathetic, sleep, acute anxiety). ' +
          'Coherent Breathing (5-5 — HRV optimization, emotional balance, daily use). ' +
          'Energizing Breath (3-1-2 — alertness, energy, morning/afternoon). ' +
          'Triangle Breathing (4-4-4 — beginner-friendly, mindfulness, steady calm). ' +
          'Deep Sleep Breath (4-2-8 — slows heart rate, insomnia relief).',
        source: 'app_knowledge_breathing',
      },
      {
        content: 'Meditation & Body Scan in Mindfulness tab: ' +
          'Quick Calm (2min — rapid reset, cortisol). Daily Practice (5min — habit, attention). ' +
          'Deep Focus (10min — insight, prefrontal cortex, rumination). ' +
          'Body Scan: Quick (3min), Full (5min), Deep Relaxation (10min). ' +
          'Mindful Walking (5/10/15/20min — movement + awareness, restlessness).',
        source: 'app_knowledge_meditation',
      },
      {
        content: 'Journals in the Journal tab: ' +
          'Standard (free-form daily — process thoughts, track patterns). ' +
          'Gratitude (3 things + highlight — boosts mood and life satisfaction). ' +
          'Advanced (goals, challenges, reflection — self-coaching, growth mindset). ' +
          'Therapeutic (guided therapy Q&A — deeper emotional processing).',
        source: 'app_knowledge_journals',
      },
      {
        content: 'Therapy - Emotion Processing (Journal tab > Therapeutic): ' +
          'Emotion Mapping (visualize emotions as space). Letter to My Emotion (compassionate dialogue). ' +
          'The Why Deep Dive (5 whys root cause). Future Self-Soothing (wiser-self advice). ' +
          'Therapy - Anxiety & Depression: Anxiety Dialogue (give anxiety a voice). ' +
          'Facing Fears (reflect on coping). Success Stories (daily victories).',
        source: 'app_knowledge_therapy_emotion',
      },
      {
        content: 'Therapy - CBT & Mindfulness & Trauma & Relationships (Journal tab > Therapeutic): ' +
          'CBT: Identify Negative Thought Patterns, Track Emotions. ' +
          'Mindfulness: Treasure Hunt in Memories, Body Appreciation Tour. ' +
          'Trauma Healing: Safe Place Visualization. ' +
          'Relationships: Attachment Styles, Communication Patterns.',
        source: 'app_knowledge_therapy_cbt',
      },
      {
        content: 'Reward System: Gems (spendable) + XP (progression). ' +
          'Earnings: Journal 40g/60xp, Chat 35g/55xp, Breathing 30g/50xp, Mindfulness 30g/50xp, Mood 20g/30xp, Assessment 25g/40xp. ' +
          'Daily limits. 50 levels, 6 tiers (Seedling→Sage). Streaks multiply rewards (7d=1.25x, 30d=2x). ' +
          'Quests: daily/weekly challenges. Achievements: 7 categories, 5 rarities. ' +
          'Leaderboard: global/campus/friends, daily/weekly/monthly/all-time.',
        source: 'app_knowledge_rewards',
      },
    ];

    // Fast path: already seeded this session — skip all I/O
    if (this.appKnowledgeSeeded) return;

    try {
      const alreadySeeded = await AsyncStorage.getItem(APP_KNOWLEDGE_SEEDED_KEY);
      if (alreadySeeded === 'done') {
        // Assume persistent flag is authoritative — skip expensive vector scan
        this.appKnowledgeSeeded = true;
        return;
      }

      // First time ever: seed knowledge chunks
      const existingContext = await OnDeviceRAGService.searchByType('context', 50);
      const appKnowledgeVectors = existingContext.filter(
        vec => vec.userId === '' && vec.metadata.source.startsWith('app_knowledge_')
      );

      if (appKnowledgeVectors.length > 0) {
        for (const vec of appKnowledgeVectors) {
          await OnDeviceRAGService.deleteDocument(vec.id);
        }
      }

      await OnDeviceRAGService.addBulkDocuments(
        knowledgeChunks.map(chunk => ({
          content: chunk.content,
          type: 'context',
          source: chunk.source,
          tags: ['app_knowledge'],
        })),
        '' // Empty userId — app knowledge is global
      );

      await AsyncStorage.setItem(APP_KNOWLEDGE_SEEDED_KEY, 'done');
      // Only mark seeded after successful persist — transient errors fall through
      // to catch, leaving flag false so the next message retries.
      this.appKnowledgeSeeded = true;
      console.log(`[DataContextBuilder] Seeded ${knowledgeChunks.length} app knowledge RAG chunks`);
    } catch (error) {
      // appKnowledgeSeeded stays false — next message will retry
      console.error('[DataContextBuilder] Failed to seed app knowledge:', error);
    }
  }

  /**
   * Build personalized chat context for a user message.
   * Uses RAG for smart retrieval — only relevant app features + user data
   * are included. Budget: ~600 tokens to fit in 2048 context with
   * system prompt (~100), history (~400), user message (~30), response (500).
   */
  async buildChatContext(userMessage: string, userId: string): Promise<string> {
    try {
      // Seed app knowledge (instant no-op after first call thanks to in-memory flag)
      await this.seedAppKnowledge();
      const wantsPersonalHistory = this.isPersonalHistoryQuery(userMessage);
      const retrievalQuery = this.buildRetrievalQuery(userMessage);

      // Pre-fetch ALL shared data in one parallel batch (eliminates duplicate DB queries)
      const today = this.formatDate(new Date());
      const weekAgo = this.formatDate(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
      const [healthRange, phoneUsage, healthToday, moods, prediction, todayGoals, recentMeditations] = await Promise.all([
        UnifiedDatabaseService.getHealthDataRange(userId, weekAgo, today),
        UnifiedDatabaseService.getPhoneUsage(userId, today),
        UnifiedDatabaseService.getHealthData(userId, today),
        UnifiedDatabaseService.getMoodEntries(userId, 7),
        UnifiedDatabaseService.getLatestPrediction(userId),
        goalsService.getTodayGoals().catch(() => [] as any[]),
        UnifiedDatabaseService.getMindfulnessSessions(userId, 'meditation', 7).catch(() => [] as any[]),
      ]);

      // 1. Semantic search — personal data + force-include latest journal entry
      const [userResults, recentJournalResults] = await Promise.all([
        // Lowered threshold to 0.08 and extended window to 30 days for richer retrieval
        OnDeviceRAGService.vectorSearch(retrievalQuery, 7, 0.08, undefined, 30, userId),
        // Always fetch recent journal entries (last 3 days, any similarity).
        // All journal subtypes (standard, gratitude, advanced, therapeutic) share
        // type: 'journal' — limit 4 ensures we capture entries across all subtypes.
        OnDeviceRAGService.vectorSearch('journal entry today', 4, 0.0, ['journal'], 3, userId),
      ]);
      const globalResults: any[] = [];

      // Merge recent journal into results, deduplicating by chunk id
      const seenIds = new Set(userResults.map((r: any) => r.chunk.id));
      for (const r of recentJournalResults) {
        if (!seenIds.has(r.chunk.id)) {
          userResults.unshift(r); // prepend — recent journal takes priority
          seenIds.add(r.chunk.id);
        }
      }

      // If index is empty, queue a background rebuild for next time (don't block this message)
      if (userResults.length === 0 && globalResults.length === 0) {
        const stats = await OnDeviceRAGService.getStats();
        if (stats.totalChunks === 0) {
          console.warn('[DataContextBuilder] RAG index empty — queuing background rebuild');
          try {
            const { default: RAGIndexManager } = require('./RAGIndexManager');
            RAGIndexManager.queueRebuild(userId);
          } catch { /* ignore */ }
        }
      }

      const personalContext = this.buildResultSection(userResults, 7, 1200);
      const featureContext = this.buildResultSection(globalResults, 2, 300);
      const personalDataNote = wantsPersonalHistory && personalContext.length === 0
        ? 'No recent personal records were found for this topic in your saved data.'
        : '';

      // 2. Essential context + alerts (reuse pre-fetched data — zero extra DB calls)
      const essential = await this.getEssentialContext(userId, healthToday, moods, prediction, todayGoals, recentMeditations);
      const alerts = await this.detectAlerts(userId, healthRange, phoneUsage, healthToday, moods, prediction);

      // 3. Assemble with structured headers
      return this.assembleContext(personalContext, featureContext, personalDataNote, essential, alerts);
    } catch (error) {
      console.error('[DataContextBuilder] Error:', error);
      return '';
    }
  }


  /**
   * Get essential context — tiny identity core that should ALWAYS be in the prompt.
   * ~100 tokens: profile name, PHQ-4 prediction, mood average, today's snapshot.
   *
   * All detailed data (health trends, screen time, journals, therapy,
   * breathing, progress) is stored as RAG chunks by DataSummarizationService
   * and retrieved semantically when relevant to the user's question.
   * No cap needed — this core is always small by design.
   */
  /**
   * Get essential context — uses pre-fetched data to avoid duplicate DB calls.
   */
  private async getEssentialContext(
    userId: string,
    healthToday?: any | null,
    moods?: any[],
    prediction?: any | null,
    todayGoals?: any[],
    recentMeditations?: any[],
  ): Promise<string> {
    const parts: string[] = [];

    try {
      // Student profile — identity core
      // trivana_user_profile is AES-encrypted; fall back to plain-JSON 'user' (set on login)
      let p: any = null;
      const encryptedProfileStr = await AsyncStorage.getItem('trivana_user_profile');
      if (encryptedProfileStr) {
        try { p = JSON.parse(encryptedProfileStr); } catch { /* encrypted — use fallback */ }
      }
      if (!p) {
        const plainUserStr = await AsyncStorage.getItem('user');
        if (plainUserStr) { try { p = JSON.parse(plainUserStr); } catch {} }
      }
      const assessmentStr = await AsyncStorage.getItem(`lifestyle_assessment_${userId}`) ||
                            await AsyncStorage.getItem('lifestyle_assessment');
      if (p) {
        const name = p.preferredName || p.firstName || p.name;
        if (name) parts.push(`Student name: ${name}`);
        if (p.university || p.institutionName) parts.push(`Q: Where do you study? A: ${p.university || p.institutionName}`);
        if (p.institutionType) parts.push(`Q: What type of institution? A: ${p.institutionType}`);
        if (p.major) parts.push(`Q: What is your field of study/major? A: ${p.major}`);
        if (p.year || p.currentYear) parts.push(`Q: What is your current year/grade? A: ${p.year || p.currentYear}`);
        if (p.gender) parts.push(`Q: How do you identify? A: ${p.gender}`);
        if (p.age || p.birthDate) {
          const age = p.age || (p.birthDate ? Math.floor((Date.now() - new Date(p.birthDate).getTime()) / 31557600000) : null);
          if (age) parts.push(`Age: ${age}`);
        }
        if (p.address?.city && p.address?.state) parts.push(`Q: Where do you live? A: ${p.address.city}, ${p.address.state}`);
        if (p.primaryConcerns?.length) parts.push(`Q: What are your wellness focus areas? A: ${p.primaryConcerns.join(', ')}`);
        if (p.mentalHealthGoals?.length) parts.push(`Goals: ${p.mentalHealthGoals.join(', ')}`);
        if (p.communicationStyle) parts.push(`Prefers: ${p.communicationStyle} communication`);
      }
      if (assessmentStr) {
        const a = JSON.parse(assessmentStr);
        if (a.concerns?.length) parts.push(`Primary concerns: ${a.concerns.join(', ')}`);
        if (a.sleepQuality) parts.push(`Self-rated sleep quality: ${a.sleepQuality}/5`);
        if (a.stressLevel) parts.push(`Self-rated stress: ${a.stressLevel}/5`);
      }

      // Onboarding questionnaire responses — personal context for personalization
      try {
        const onboardingStr = await AsyncStorage.getItem('user_onboarding_responses');
        if (onboardingStr) {
          const responses = JSON.parse(onboardingStr);
          if (Array.isArray(responses) && responses.length > 0) {
            const onboardingParts: string[] = [];
            for (const r of responses) {
              const answerStr = Array.isArray(r.answer) ? r.answer.join(', ') : String(r.answer);
              if (answerStr && answerStr !== 'Not specified') {
                onboardingParts.push(`Q: ${r.question} A: ${answerStr}`);
              }
            }
            if (onboardingParts.length > 0) {
              parts.push(`PERSONAL CONTEXT: ${onboardingParts.join('. ')}`);
            }
          }
        }
      } catch (onboardingError) {
        console.warn('[DataContextBuilder] Onboarding context error:', onboardingError);
      }

      // PHQ-4 prediction (pre-fetched)
      if (prediction) {
        parts.push(`PHQ-4 category: ${prediction.predicted_category} (level ${prediction.predicted_phq4}/3)`);
      }

      // Recent mood (pre-fetched)
      if (moods && moods.length > 0) {
        const avgMood = moods.reduce((s: number, m: any) => s + m.mood, 0) / moods.length;
        const moodLabels = moods.slice(0, 3).map((m: any) => m.label).filter(Boolean);
        let moodStr = `Mood avg (7d): ${avgMood.toFixed(1)}/5 (${moods.length} entries)`;
        if (moodLabels.length > 0) {
          moodStr += `. Recent: ${moodLabels.join(', ')}`;
        }
        parts.push(moodStr);
        if (moods.length < 3) {
          const label = moods.length === 1 ? 'entry' : 'entries';
          parts.push(`Mood trend reliability: limited (${moods.length} ${label} in 7d)`);
        }
      }

      // Today's snapshot (pre-fetched)
      if (healthToday) {
        const highlights = [];
        if (healthToday.sleep_total_min > 0) highlights.push(`${(healthToday.sleep_total_min / 60).toFixed(1)}h sleep`);
        if (healthToday.steps > 0) highlights.push(`${healthToday.steps} steps`);
        if (healthToday.heart_rate_avg > 0) highlights.push(`${Math.round(healthToday.heart_rate_avg)}bpm`);
        if (highlights.length > 0) parts.push(`Today: ${highlights.join(', ')}`);
      }

      // Today's goal completions
      if (Array.isArray(todayGoals) && todayGoals.length > 0) {
        const completed = todayGoals.filter((g: any) => g.completedToday).length;
        const total = todayGoals.length;
        const pending = todayGoals
          .filter((g: any) => !g.completedToday)
          .slice(0, 3)
          .map((g: any) => g.title);
        let goalStr = `Goals today: ${completed}/${total} completed`;
        if (pending.length > 0) goalStr += `. Pending: ${pending.join(', ')}`;
        parts.push(goalStr);
      }

      // Recent guided meditation sessions — always visible so Vana can reference them
      // regardless of RAG similarity scores.
      if (Array.isArray(recentMeditations) && recentMeditations.length > 0) {
        const lines = recentMeditations.slice(0, 3).map((s: any) => {
          const mins = Math.round((s.duration_seconds || 0) / 60);
          const dt = new Date(s.completed_at);
          const dateStr = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
          const timeStr = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
          const name = s.pattern_name || 'Guided Meditation';
          const moodStr = s.mood_before != null && s.mood_after != null
            ? `, mood ${s.mood_before}→${s.mood_after}/5` : '';
          return `"${name}" ${mins}min on ${dateStr} at ${timeStr}${moodStr}`;
        });
        parts.push(`Meditation (7d): ${lines.join('; ')}`);
      }
    } catch (error) {
      console.warn('[DataContextBuilder] Essential context error:', error);
    }

    return parts.join('. ');
  }

  /**
   * Detect actionable alerts based on data patterns.
   */
  /**
   * Detect actionable alerts — uses pre-fetched data to avoid duplicate DB calls.
   */
  private async detectAlerts(
    userId: string,
    healthRange?: any[],
    phoneUsage?: any | null,
    healthToday?: any | null,
    moods?: any[],
    prediction?: any | null,
  ): Promise<string> {
    const alerts: string[] = [];

    try {
      // Check for poor sleep (pre-fetched)
      if (healthToday && healthToday.sleep_total_min > 0 && healthToday.sleep_total_min < 300) {
        alerts.push(`ALERT: Very low sleep last night (${(healthToday.sleep_total_min / 60).toFixed(1)}h)`);
      }

      // Check for declining mood (pre-fetched)
      if (moods && moods.length >= 4) {
        const recent = moods.slice(0, 3);
        const older = moods.slice(3);
        const recentAvg = recent.reduce((s: number, m: any) => s + m.mood, 0) / recent.length;
        const olderAvg = older.reduce((s: number, m: any) => s + m.mood, 0) / older.length;
        if (recentAvg < olderAvg - 0.8) {
          alerts.push(`ALERT: Mood declining (${olderAvg.toFixed(1)} → ${recentAvg.toFixed(1)}/5)`);
        }
      }

      // Check PHQ-4 severity (pre-fetched)
      if (prediction && prediction.predicted_phq4 >= 2) {
        alerts.push(`ALERT: High PHQ-4 category: ${prediction.predicted_category} (level ${prediction.predicted_phq4}/3)`);
      }

      // Check excessive screen time + social media overuse (pre-fetched)
      if (phoneUsage && phoneUsage.total_screen_time_ms > 6 * 3600000) {
        alerts.push(`ALERT: High screen time (${(phoneUsage.total_screen_time_ms / 3600000).toFixed(1)}h today)`);
      }

      if (phoneUsage?.top_apps_json) {
        try {
          const topApps = typeof phoneUsage.top_apps_json === 'string'
            ? JSON.parse(phoneUsage.top_apps_json)
            : phoneUsage.top_apps_json;
          if (Array.isArray(topApps)) {
            for (const app of topApps.slice(0, 5)) {
              const pkg = (app.packageName || app.name || '').toLowerCase();
              const isSocial = this.isSocialMediaApp(pkg);
              if (isSocial && app.timeMs > 3 * 3600000) {
                const name = this.friendlyAppName(pkg);
                alerts.push(`ALERT: Heavy social media use (${name} ${(app.timeMs / 3600000).toFixed(1)}h today)`);
                break;
              }
            }
          }
        } catch { /* ignore */ }
      }

      // Check declining steps/exercise (pre-fetched healthRange)
      const healthRangeData = healthRange || [];
      if (healthRangeData.length >= 5) {
        const half = Math.floor(healthRangeData.length / 2);
        const firstHalf = healthRangeData.slice(0, half);
        const secondHalf = healthRangeData.slice(half);

        const avgStepsFirst = this.avgPositive(firstHalf.map((d: any) => d.steps));
        const avgStepsSecond = this.avgPositive(secondHalf.map((d: any) => d.steps));
        if (avgStepsFirst > 0 && avgStepsSecond < avgStepsFirst * 0.6) {
          alerts.push(`ALERT: Steps declining (${Math.round(avgStepsFirst)}→${Math.round(avgStepsSecond)} avg)`);
        }

        const avgExFirst = this.avgPositive(firstHalf.map((d: any) => d.exercise_minutes));
        const avgExSecond = this.avgPositive(secondHalf.map((d: any) => d.exercise_minutes));
        if (avgExFirst > 0 && avgExSecond < avgExFirst * 0.5) {
          alerts.push(`ALERT: Exercise declining (${Math.round(avgExFirst)}→${Math.round(avgExSecond)}min avg)`);
        }
      }
    } catch (error) {
      console.warn('[DataContextBuilder] Alert detection error:', error);
    }

    return alerts.join('. ');
  }

  /**
   * Assemble context with structured headers.
   * Budget: ~600 tokens (alerts + status + history).
   */
  private assembleContext(
    personalHistory: string,
    appFeatures: string,
    personalDataNote: string,
    essential: string,
    alerts: string
  ): string {
    const sections: string[] = [];

    // Alerts first (highest priority, helps LLM focus)
    if (alerts) {
      sections.push(`ALERTS:\n${alerts}`);
    }

    // Essential context (always included, capped upstream)
    if (essential) {
      sections.push(`CURRENT STATUS:\n${essential}`);
    }

    if (personalDataNote) {
      sections.push(`PERSONAL DATA NOTE:\n${personalDataNote}`);
    }

    if (personalHistory) {
      sections.push(`PERSONAL HISTORY:\n${personalHistory}`);
    }

    // NOTE: App features are NOT included in DATA — they are already in the
    // system prompt. Including them here caused the LLM to hallucinate that
    // the user had completed those activities (e.g., "you did CBT today").

    return sections.join('\n\n');
  }

  private buildResultSection(results: Array<{ chunk: { id: string; content: string } }>, limit: number, maxChars: number): string {
    const seen = new Set<string>();
    const content = results
      .filter(r => {
        if (seen.has(r.chunk.id)) return false;
        seen.add(r.chunk.id);
        return true;
      })
      .slice(0, limit)
      .map(r => r.chunk.content)
      .join('\n---\n');

    return content.length > maxChars
      ? content.substring(0, maxChars) + '...'
      : content;
  }

  private isPersonalHistoryQuery(userMessage: string): boolean {
    const lower = userMessage.toLowerCase();
    return [
      ' my ',
      ' i ',
      "i'm",
      ' i’ve',
      "i've",
      ' me ',
      ' today',
      ' lately',
      ' recent',
      ' recently',
      ' trend',
      ' history',
      ' entries',
      ' journal',
      ' therapy',
      ' therapies',
      ' session',
      ' sessions',
      ' progress',
    ].some(token => (` ${lower} `).includes(token));
  }

  private buildRetrievalQuery(userMessage: string): string {
    const lower = userMessage.toLowerCase();
    const expansions: string[] = [];

    if (/(journal|journaling|journalling|diary|wrote|writing|entry|entries)/.test(lower)) {
      expansions.push('journal journaling entry entries daily gratitude advanced therapeutic mood feelings');
    }
    if (/(therapy|therapies|therapeutic|cbt|cognitive|trauma)/.test(lower)) {
      expansions.push('therapy therapeutic session CBT mindfulness trauma relationships emotions');
    }
    if (/(stress|stressed|anxious|anxiety|overwhelmed|panic|nervous|worried|worry)/.test(lower)) {
      expansions.push('stress anxiety breathing 4-7-8 box breathing mindfulness calm mood');
    }
    if (/(mood|feeling|felt|emotion|emotional|how i feel|i feel|feeling like)/.test(lower)) {
      expansions.push('mood feelings emotions mood entries trend history recent week');
    }
    if (/(sleep|sleeping|insomnia|tired|rest|bedtime|woke|nap|drowsy)/.test(lower)) {
      expansions.push('sleep hours deep REM efficiency quality insomnia bedtime rest fatigue');
    }
    if (/(exercise|workout|fitness|gym|run|running|steps|activity|active|physical|walk)/.test(lower)) {
      expansions.push('exercise workout steps walking running activity physical fitness calories health');
    }
    if (/(breath|breathing|breathe)/.test(lower)) {
      expansions.push('breathing exercises box breathing 4-7-8 triangle coherent deep sleep calm stress');
    }
    if (/(meditat|mindful|body scan)/.test(lower)) {
      expansions.push('meditation mindfulness body scan mindful walking calm session stress relief mood');
    }
    if (/(phone|screen time|app usage|social media|instagram|tiktok|scroll)/.test(lower)) {
      expansions.push('phone screen time app usage social media scrolling unlocks session');
    }
    if (/(goal|habit|progress|streak|challenge|routine)/.test(lower)) {
      expansions.push('goals habit progress streak daily challenge completion routine');
    }
    if (/(reward|achievement|level|xp|gems|badge|quest|point)/.test(lower)) {
      expansions.push('rewards achievement level XP gems badge quest progress');
    }
    if (/(relationship|friend|family|lonely|alone|social|connect|people|partner|roommate)/.test(lower)) {
      expansions.push('relationships friends family social connection lonely isolated support');
    }
    if (/(health|heart rate|calorie|fitness|body|physical)/.test(lower)) {
      expansions.push('health heart rate steps calories exercise distance active fitness');
    }
    if (/(energy|fatigue|exhausted|drained|sluggish)/.test(lower)) {
      expansions.push('energy tired fatigue exhausted sleep exercise mood health');
    }
    if (/(my day|today|how i|how am i|been going|cheer|feel better|make it better|improve|what happened|going on|lately|recently)/.test(lower)) {
      expansions.push('journal entry today mood feelings events experiences daily');
    }

    return expansions.length > 0
      ? `${userMessage}. ${expansions.join('. ')}`
      : userMessage;
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  }

  /**
   * Calculate trend direction from a series of values.
   * Compares first third vs last third.
   */
  private trendArrow(values: number[]): string {
    if (values.length < 3) return '→';
    const third = Math.max(1, Math.floor(values.length / 3));
    const firstAvg = values.slice(0, third).reduce((a, b) => a + b, 0) / third;
    const lastAvg = values.slice(-third).reduce((a, b) => a + b, 0) / third;
    if (firstAvg === 0) return '→';
    const change = (lastAvg - firstAvg) / firstAvg;
    if (change > 0.1) return '↑';
    if (change < -0.1) return '↓';
    return '→';
  }

  /** Average of positive values only (ignores zeros). */
  private avgPositive(arr: number[]): number {
    const pos = arr.filter(v => v > 0);
    return pos.length > 0 ? pos.reduce((a, b) => a + b, 0) / pos.length : 0;
  }

  /** Convert Android package name to friendly name. */
  private friendlyAppName(pkg: string): string {
    const map: Record<string, string> = {
      'com.instagram.android': 'Instagram',
      'com.zhiliaoapp.musically': 'TikTok',
      'com.twitter.android': 'X/Twitter',
      'com.facebook.katana': 'Facebook',
      'com.facebook.orca': 'Messenger',
      'com.snapchat.android': 'Snapchat',
      'com.whatsapp': 'WhatsApp',
      'com.google.android.youtube': 'YouTube',
      'com.reddit.frontpage': 'Reddit',
      'com.pinterest': 'Pinterest',
      'com.discord': 'Discord',
      'com.spotify.music': 'Spotify',
      'com.netflix.mediaclient': 'Netflix',
    };
    if (map[pkg]) return map[pkg];
    // Fallback: extract app name from package
    const parts = pkg.split('.');
    return parts[parts.length - 1] || pkg;
  }

  /** Check if a package name is a known social media app. */
  private isSocialMediaApp(pkg: string): boolean {
    const socialApps = [
      'instagram', 'tiktok', 'musically', 'twitter', 'facebook', 'katana',
      'snapchat', 'reddit', 'pinterest', 'tumblr',
    ];
    return socialApps.some(s => pkg.includes(s));
  }

  /** Format hour number to display string. */
  private formatHour(h: number): string {
    if (h === 0 || h === 24) return '12am';
    if (h === 12) return '12pm';
    return h < 12 ? `${h}am` : `${h - 12}pm`;
  }
}

export default DataContextBuilder.getInstance();
export { DataContextBuilder };
