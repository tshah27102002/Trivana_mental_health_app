export function normalizeIncomingMLFeatures(payload, { source = 'unknown' } = {}) {
  const day = payload?.day ?? payload?.date;
  const platform = payload?.platform;
  const isIOS =
    typeof payload?.is_ios === 'number'
      ? payload.is_ios
      : platform === 'ios'
        ? 1
        : platform === 'android'
          ? 0
          : undefined;

  const missing_features = Array.isArray(payload?.missing_features)
    ? payload.missing_features
    : Array.isArray(payload?.missing_data)
      ? payload.missing_data
      : [];

  return {
    // canonical keys
    day,
    is_ios: isIOS,
    platform: platform === 'ios' || platform === 'android' ? platform : undefined,

    // server metadata
    receivedAt: new Date(),
    source,
    appVersion: payload?.appVersion ?? payload?.app_version,
    timezoneOffsetMinutes:
      typeof payload?.timezoneOffsetMinutes === 'number'
        ? payload.timezoneOffsetMinutes
        : typeof payload?.timezone_offset_minutes === 'number'
          ? payload.timezone_offset_minutes
          : undefined,
    rawPayload: payload,

    // pass-through features that already match
    act_on_bike_ep_0: payload?.act_on_bike_ep_0,
    act_on_foot_ep_0: payload?.act_on_foot_ep_0,
    act_running_ep_0: payload?.act_running_ep_0,
    act_still_ep_0: payload?.act_still_ep_0,
    act_walking_ep_0: payload?.act_walking_ep_0,
    audio_convo_duration_ep_0: payload?.audio_convo_duration_ep_0,

    // map call fields (app) -> ep_0 fields (backend)
    call_in_num_ep_0: payload?.call_in_num_ep_0 ?? payload?.call_in_num,
    call_out_num_ep_0: payload?.call_out_num_ep_0 ?? payload?.call_out_num,
    call_in_duration_ep_0: payload?.call_in_duration_ep_0 ?? payload?.call_in_duration,
    call_out_duration_ep_0: payload?.call_out_duration_ep_0 ?? payload?.call_out_duration,
    call_rate_ratio: payload?.call_rate_ratio,

    // location durations / unlocks (already aligned in your app interface)
    loc_home_dur: payload?.loc_home_dur,
    loc_leisure_dur: payload?.loc_leisure_dur,
    loc_other_dorm_dur: payload?.loc_other_dorm_dur,
    loc_self_dorm_dur: payload?.loc_self_dorm_dur,
    loc_social_dur: payload?.loc_social_dur,
    loc_study_dur: payload?.loc_study_dur,
    loc_workout_dur: payload?.loc_workout_dur,
    loc_food_dur: payload?.loc_food_dur, // not currently produced by app, ok if undefined

    loc_home_unlock_num: payload?.loc_home_unlock_num,
    loc_home_unlock_duration: payload?.loc_home_unlock_duration,
    loc_other_dorm_unlock_num: payload?.loc_other_dorm_unlock_num,
    loc_other_dorm_unlock_duration: payload?.loc_other_dorm_unlock_duration,
    loc_self_dorm_unlock_num: payload?.loc_self_dorm_unlock_num,
    loc_self_dorm_unlock_duration: payload?.loc_self_dorm_unlock_duration,
    loc_social_unlock_num: payload?.loc_social_unlock_num,
    loc_social_unlock_duration: payload?.loc_social_unlock_duration,
    loc_study_unlock_num: payload?.loc_study_unlock_num,
    loc_study_unlock_duration: payload?.loc_study_unlock_duration,

    // sleep + phone
    sleep_duration: payload?.sleep_duration,
    sleep_start: payload?.sleep_start,
    sleep_end: payload?.sleep_end,
    sleep_range: payload?.sleep_range,
    sleep_heathkit_dur: payload?.sleep_heathkit_dur,
    unlock_num_ep_0: payload?.unlock_num_ep_0,
    unlock_duration_ep_0: payload?.unlock_duration_ep_0,

    // quality
    collection_quality: payload?.collection_quality,
    missing_features,
  };
}

