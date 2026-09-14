import MLFeatureData from '../models/MLFeatureData.js';
import WellnessContext from '../models/WellnessContext.js';

function clamp01(x) {
  if (typeof x !== 'number' || !Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(1, x));
}

function mean(nums) {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function pctChange(curr, prev) {
  if (!Number.isFinite(prev) || prev === 0) return 0;
  return (curr - prev) / prev;
}

function phqCategoryToIndex(cat) {
  const c = String(cat || '').toLowerCase();
  if (c === 'normal' || c === 'minimal') return 0;
  if (c === 'mild') return 1;
  if (c === 'moderate') return 2;
  if (c === 'severe') return 3;
  return 0;
}

function riskFlag(key, severity, evidence) {
  return { key, severity, evidence };
}

function severityFromScore(s) {
  if (s >= 0.8) return 'high';
  if (s >= 0.5) return 'medium';
  return 'low';
}

export default class WellnessContextService {
  async generate(userId, { windowDays = 7 } = {}) {
    const rows = await MLFeatureData.find({ user: userId })
      .sort({ day: -1 })
      .limit(windowDays)
      .lean();

    if (!rows.length) {
      return null;
    }

    const byDayAsc = rows.slice().sort((a, b) => (a.day > b.day ? 1 : -1));
    const startDay = byDayAsc[0].day;
    const endDay = byDayAsc[byDayAsc.length - 1].day;

    const latest = byDayAsc[byDayAsc.length - 1];

    // Signals
    const sleepHours = (latest.sleep_duration || 0) / 60;
    const screenTimeMinutes = latest.unlock_duration_ep_0 || 0;
    const unlockCount = latest.unlock_num_ep_0 || 0;
    const socialMinutes = (latest.loc_social_dur || 0) + (latest.loc_leisure_dur || 0);
    const activityMinutes =
      (latest.act_on_bike_ep_0 || 0) +
      (latest.act_on_foot_ep_0 || 0) +
      (latest.act_running_ep_0 || 0) +
      (latest.act_walking_ep_0 || 0);

    // Trend slices (last 3 vs previous 3 within window)
    const last3 = byDayAsc.slice(-3);
    const prev3 = byDayAsc.slice(-6, -3);

    const sleepAvgLast3 = mean(last3.map(r => (r.sleep_duration || 0) / 60));
    const sleepAvgPrev3 = mean(prev3.map(r => (r.sleep_duration || 0) / 60));
    const screenAvgLast3 = mean(last3.map(r => r.unlock_duration_ep_0 || 0));
    const screenAvgPrev3 = mean(prev3.map(r => r.unlock_duration_ep_0 || 0));
    const socialAvgLast3 = mean(last3.map(r => (r.loc_social_dur || 0) + (r.loc_leisure_dur || 0)));
    const socialAvgPrev3 = mean(prev3.map(r => (r.loc_social_dur || 0) + (r.loc_leisure_dur || 0)));

    const sleepDelta = sleepAvgLast3 - sleepAvgPrev3;
    const screenDeltaPct = pctChange(screenAvgLast3, screenAvgPrev3);
    const socialDelta = socialAvgLast3 - socialAvgPrev3;

    // Risk flags (bounded + explainable)
    const flags = [];

    // sleepDisruption: low sleep for multiple days and/or worsening
    const sleepRiskScore =
      (sleepAvgLast3 < 5.5 ? 0.9 : sleepAvgLast3 < 6.5 ? 0.6 : 0.2) +
      (sleepDelta < -0.75 ? 0.2 : sleepDelta < -0.25 ? 0.1 : 0);
    flags.push(
      riskFlag('sleepDisruption', severityFromScore(sleepRiskScore), {
        sleepAvgLast3Hours: Number(sleepAvgLast3.toFixed(2)),
        sleepAvgPrev3Hours: Number(sleepAvgPrev3.toFixed(2)),
        deltaHours: Number(sleepDelta.toFixed(2)),
      })
    );

    // highScreenTimeTrend: high and increasing screen time
    const screenRiskScore =
      (screenAvgLast3 > 360 ? 0.9 : screenAvgLast3 > 240 ? 0.6 : 0.2) +
      (screenDeltaPct > 0.25 ? 0.2 : screenDeltaPct > 0.1 ? 0.1 : 0);
    flags.push(
      riskFlag('highScreenTimeTrend', severityFromScore(screenRiskScore), {
        screenAvgLast3Minutes: Math.round(screenAvgLast3),
        screenAvgPrev3Minutes: Math.round(screenAvgPrev3),
        deltaPct: Number(screenDeltaPct.toFixed(3)),
      })
    );

    // isolationTrend: low and decreasing social minutes
    const isolationRiskScore =
      (socialAvgLast3 < 20 ? 0.9 : socialAvgLast3 < 45 ? 0.6 : 0.2) +
      (socialDelta < -20 ? 0.2 : socialDelta < -5 ? 0.1 : 0);
    flags.push(
      riskFlag('isolationTrend', severityFromScore(isolationRiskScore), {
        socialAvgLast3Minutes: Math.round(socialAvgLast3),
        socialAvgPrev3Minutes: Math.round(socialAvgPrev3),
        deltaMinutes: Math.round(socialDelta),
      })
    );

    // Recommendations: short, non-medical
    const hints = [];
    if (sleepAvgLast3 < 6.5) {
      hints.push('Try a consistent wind-down routine tonight (same bedtime, lower screen brightness 30–60 minutes before sleep).');
    }
    if (screenAvgLast3 > 240) {
      hints.push('Consider a small screen-time boundary today (e.g., 10–15 minutes of “phone-free” time after waking or before bed).');
    }
    if (socialAvgLast3 < 45) {
      hints.push('If it feels doable, plan one low-effort social touchpoint (text a friend, short walk with someone, or a quick call).');
    }
    if (!hints.length) {
      hints.push('Keep building on what’s working—small, repeatable habits tend to compound over time.');
    }

    const forecast = latest.phq4_prediction
      ? {
          phq4Category: phqCategoryToIndex(latest.phq4_prediction.category),
          confidence: typeof latest.phq4_prediction.confidence === 'number'
            ? clamp01(latest.phq4_prediction.confidence)
            : undefined,
          predictedScores: {
            leisure: 0,
            me: 0,
            phone: 0,
            sleep: 0,
            social: 0,
          },
        }
      : undefined;

    // Today scores: if server does not compute stage-1, keep zeros for now.
    // (You can later populate these from a server-side ML scorer or from the app upload.)
    const context = {
      userId: String(userId),
      dateRange: { startDate: startDay, endDate: endDay },
      today: {
        scores: { leisure: 0, me: 0, phone: 0, sleep: 0, social: 0 },
        signals: [
          { key: 'sleepHours', value: Number(sleepHours.toFixed(2)), unit: 'hours' },
          { key: 'screenTimeMinutes', value: Math.round(screenTimeMinutes), unit: 'minutes' },
          { key: 'unlockCount', value: Math.round(unlockCount), unit: 'count' },
          { key: 'socialMinutes', value: Math.round(socialMinutes), unit: 'minutes' },
          { key: 'activityMinutes', value: Math.round(activityMinutes), unit: 'minutes' },
        ],
      },
      ...(forecast ? { forecast } : {}),
      riskFlags: flags,
      recommendationHints: hints.slice(0, 10),
      safety: {
        disclaimer: 'This summary is generated from behavioral signals and is not a medical diagnosis.',
        escalationNote:
          flags.some(f => f.severity === 'high') || (forecast && forecast.phq4Category === 3)
            ? 'If you’re feeling overwhelmed or unsafe, consider reaching out to a trusted person or a professional. If you’re in immediate danger, contact local emergency services.'
            : undefined,
      },
      provenance: {
        generatedAt: new Date().toISOString(),
        dataQuality: {
          collectionQuality: clamp01(latest.collection_quality),
          missingData: latest.missing_features || [],
        },
        docIds: [],
      },
    };

    return { startDay, endDay, context };
  }

  async generateAndStore(userId, opts) {
    const built = await this.generate(userId, opts);
    if (!built) return null;

    const write = {
      user: userId,
      startDay: built.startDay,
      endDay: built.endDay,
      context: built.context,
      generatedAt: new Date(built.context.provenance.generatedAt),
    };

    const existing = await WellnessContext.findOne({ user: userId, endDay: built.endDay });
    if (existing) {
      Object.assign(existing, write);
      await existing.save();
      return existing.toObject();
    }

    return await WellnessContext.create(write);
  }

  async getLatest(userId) {
    return await WellnessContext.findOne({ user: userId }).sort({ endDay: -1 }).lean();
  }
}

