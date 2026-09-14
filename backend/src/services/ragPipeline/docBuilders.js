function clamp01(x) {
  if (typeof x !== 'number' || !Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(1, x));
}

function fmtHoursFromMinutes(min) {
  const v = typeof min === 'number' ? min : 0;
  return (v / 60).toFixed(1);
}

/**
 * Build a daily features doc from a Mongo MLFeatureData row.
 */
export function buildDailyFeaturesDoc({ userId, row }) {
  const day = row.day;
  const platform = row.is_ios === 1 ? 'ios' : 'android';
  const activityMin =
    (row.act_on_bike_ep_0 || 0) +
    (row.act_on_foot_ep_0 || 0) +
    (row.act_running_ep_0 || 0) +
    (row.act_walking_ep_0 || 0);

  const text =
    `Daily wellness snapshot for ${day}.\n` +
    `Platform: ${platform}.\n` +
    `Sleep: ${fmtHoursFromMinutes(row.sleep_duration)} hours.\n` +
    `Phone: ${row.unlock_duration_ep_0 || 0} minutes screen time, ${row.unlock_num_ep_0 || 0} unlocks.\n` +
    `Activity: ${activityMin} active minutes.\n` +
    `Location: home ${row.loc_home_dur || 0}m, social ${row.loc_social_dur || 0}m, study ${row.loc_study_dur || 0}m, leisure ${row.loc_leisure_dur || 0}m.\n` +
    `Collection quality: ${(clamp01(row.collection_quality) * 100).toFixed(0)}%.`;

  const json = {
    day,
    platform,
    collectionQuality: clamp01(row.collection_quality),
    missingFeatures: row.missing_features || [],
    sleep: {
      durationMinutes: row.sleep_duration || 0,
      startHour: row.sleep_start || 0,
      endHour: row.sleep_end || 0,
      healthKitMinutes: row.sleep_heathkit_dur || 0,
    },
    phone: {
      screenTimeMinutes: row.unlock_duration_ep_0 || 0,
      unlockCount: row.unlock_num_ep_0 || 0,
    },
    activity: {
      bikeMinutes: row.act_on_bike_ep_0 || 0,
      footMinutes: row.act_on_foot_ep_0 || 0,
      runMinutes: row.act_running_ep_0 || 0,
      walkMinutes: row.act_walking_ep_0 || 0,
      stillMinutes: row.act_still_ep_0 || 0,
      activeMinutes: activityMin,
    },
    location: {
      homeMinutes: row.loc_home_dur || 0,
      socialMinutes: row.loc_social_dur || 0,
      studyMinutes: row.loc_study_dur || 0,
      leisureMinutes: row.loc_leisure_dur || 0,
      workoutMinutes: row.loc_workout_dur || 0,
    },
  };

  return {
    docId: `${userId}:daily_features:${day}`,
    docType: 'daily_features',
    day,
    text,
    json,
    tags: {
      platform,
      qualityBand:
        clamp01(row.collection_quality) >= 0.8
          ? 'high'
          : clamp01(row.collection_quality) >= 0.5
            ? 'medium'
            : 'low',
    },
  };
}

/**
 * Build a forecast doc from stored phq4_prediction on MLFeatureData (if present).
 */
export function buildForecastDoc({ userId, row }) {
  const day = row.day;
  const pred = row.phq4_prediction;
  if (!pred || (typeof pred.score !== 'number' && typeof pred.category !== 'string')) {
    return null;
  }

  const text =
    `Mental health forecast for ${day}.\n` +
    `Predicted category: ${pred.category || 'unknown'}.\n` +
    (typeof pred.confidence === 'number' ? `Confidence: ${(clamp01(pred.confidence) * 100).toFixed(0)}%.\n` : '') +
    `Note: This is a model-based forecast and not a diagnosis.`;

  return {
    docId: `${userId}:forecast:${day}`,
    docType: 'forecast',
    day,
    text,
    json: {
      day,
      prediction: pred,
    },
    tags: {
      category: pred.category || 'unknown',
    },
  };
}

