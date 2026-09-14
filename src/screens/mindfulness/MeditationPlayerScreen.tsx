// src/screens/mindfulness/MeditationPlayerScreen.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Modal, TextInput, Platform, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withRepeat, withTiming, withDelay,
  cancelAnimation,
} from 'react-native-reanimated';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { meditationPlayerService } from '../../services/MeditationPlayerService';
import { MEDITATION_TRACKS } from '../../config/meditationTracks';
import { useRewards } from '../../contexts/RewardsContext';
import { useWellnessCard } from '../../contexts/WellnessCardContext';
import MindfulnessService from '../../services/MindfulnessService';
import RAGIndexManager from '../../services/RAGIndexManager';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import WellnessProbeService from '../../services/WellnessProbeService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ToastManager } from '../../components/RewardToast';
import type { MindfulnessStackParamList } from '../../navigation/MindfulnessStackNavigator';

type RouteType = RouteProp<MindfulnessStackParamList, 'MeditationPlayer'>;
type Nav = NativeStackNavigationProp<MindfulnessStackParamList>;

const MOOD_LABELS = ['😞', '😕', '😐', '🙂', '😊'];

const formatTime = (secs: number): string => {
  if (!isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function MeditationPlayerScreen() {
  const route = useRoute<RouteType>();
  const navigation = useNavigation<Nav>();
  const { awardActivity, refreshRewards } = useRewards();
  const { showCard } = useWellnessCard();

  const track = MEDITATION_TRACKS.find((t) => t.id === route.params.trackId)!;

  // Audio state
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);

  // Pre-session mood (shown before first play)
  const [moodBefore, setMoodBefore] = useState(3);

  // Post-session reflection
  const [showReflection, setShowReflection] = useState(false);
  const [moodAfter, setMoodAfter] = useState(3);
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  // Tracks finger position while dragging the seek bar for real-time visual feedback
  const [dragProgress, setDragProgress] = useState<number | null>(null);

  // Refs
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const sessionStartTimeRef = useRef(0);
  const progressBarWidthRef = useRef(0);

  // Reanimated pulse rings
  const s1 = useSharedValue(0.7);
  const o1 = useSharedValue(0.7);
  const s2 = useSharedValue(0.7);
  const o2 = useSharedValue(0.7);
  const s3 = useSharedValue(0.7);
  const o3 = useSharedValue(0.7);

  const ring1Style = useAnimatedStyle(() => ({
    transform: [{ scale: s1.value }],
    opacity: o1.value,
  }));
  const ring2Style = useAnimatedStyle(() => ({
    transform: [{ scale: s2.value }],
    opacity: o2.value,
  }));
  const ring3Style = useAnimatedStyle(() => ({
    transform: [{ scale: s3.value }],
    opacity: o3.value,
  }));

  const startPulse = useCallback(() => {
    const pulse = (sv: { value: number }, ov: { value: number }, delay: number) => {
      sv.value = withDelay(delay, withRepeat(withTiming(1.8, { duration: 2400 }), -1, false));
      ov.value = withDelay(delay, withRepeat(withTiming(0, { duration: 2400 }), -1, false));
    };
    pulse(s1, o1, 0);
    pulse(s2, o2, 800);
    pulse(s3, o3, 1600);
  }, [s1, o1, s2, o2, s3, o3]);

  const stopPulse = useCallback(() => {
    [s1, s2, s3].forEach((sv) => {
      cancelAnimation(sv);
      sv.value = withTiming(0.7, { duration: 400 });
    });
    [o1, o2, o3].forEach((ov) => {
      cancelAnimation(ov);
      ov.value = withTiming(0.7, { duration: 400 });
    });
  }, [s1, o1, s2, o2, s3, o3]);

  // Load audio on mount
  useEffect(() => {
    meditationPlayerService.load(track.filename)
      .then((dur) => {
        setDuration(dur);
        setIsLoading(false);
      })
      .catch((err: any) => {
        const msg = err?.message ?? String(err);
        console.error('[MeditationPlayer] load error:', msg);
        setLoadError(`Audio error: ${msg}`);
        setIsLoading(false);
      });

    return () => {
      clearProgressInterval();
      meditationPlayerService.release();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const clearProgressInterval = () => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  };

  const startProgressInterval = () => {
    clearProgressInterval();
    progressIntervalRef.current = setInterval(async () => {
      const t = await meditationPlayerService.getCurrentTime();
      setCurrentTime(t);
    }, 500);
  };

  const onAudioComplete = useCallback(
    (success: boolean) => {
      clearProgressInterval();
      setIsPlaying(false);
      stopPulse();
      if (success) {
        setCurrentTime(meditationPlayerService.duration);
        setTimeout(() => setShowReflection(true), 400);
      }
    },
    [stopPulse],
  );

  const handlePlay = () => {
    if (!hasStarted) {
      sessionStartTimeRef.current = Date.now();
      setHasStarted(true);
    }
    meditationPlayerService.play(onAudioComplete);
    setIsPlaying(true);
    startProgressInterval();
    startPulse();
  };

  const handlePause = () => {
    meditationPlayerService.pause();
    setIsPlaying(false);
    clearProgressInterval();
    stopPulse();
  };

  const handleResume = () => {
    meditationPlayerService.resume(onAudioComplete);
    setIsPlaying(true);
    startProgressInterval();
    startPulse();
  };

  const handleSeek = (locationX: number) => {
    if (!progressBarWidthRef.current || duration <= 0) return;
    const ratio = Math.max(0, Math.min(locationX / progressBarWidthRef.current, 1));
    const seekTo = ratio * duration;
    meditationPlayerService.seek(seekTo);
    setCurrentTime(seekTo);
  };

  // Skip ±15 s and immediately refresh the displayed position so the bar
  // moves even while paused (the progress interval only runs while playing).
  const handleSkip = useCallback(async (delta: number) => {
    meditationPlayerService.skip(delta);
    setTimeout(async () => {
      const t = await meditationPlayerService.getCurrentTime();
      setCurrentTime(t);
    }, 50);
  }, []);

  const handleSaveReflection = async () => {
    setIsSaving(true);
    try {
      const durationSeconds = Math.round((Date.now() - sessionStartTimeRef.current) / 1000);
      const userId = (await AsyncStorage.getItem('userId')) ?? '';

      // Save via MindfulnessService — pass full data so SQLite (and therefore
      // DataSummarizationService / Vana context) gets the track name, mood, and notes.
      const sessionId = await MindfulnessService.markCompleted(
        'meditation',
        durationSeconds,
        undefined,
        { patternName: track.title, moodBefore, moodAfter, notes: notes || undefined },
      );
      await MindfulnessService.saveReflection({
        sessionType: track.title,
        sessionDuration: durationSeconds,
        moodBefore,
        moodAfter,
        note: notes,
        timestamp: new Date().toISOString(),
      });

      // Index to RAG
      const durationMin = Math.round(durationSeconds / 60);
      const ragContent = `Completed "${track.title}" guided meditation (${track.category}). Duration: ${durationMin} min. Mood: ${moodBefore}→${moodAfter}/5.${notes ? ' Notes: ' + notes : ''}`;
      await OnDeviceRAGService.addDocument(
        ragContent,
        'meditation',
        'guided_meditation',
        ['meditation', 'mindfulness', track.category.toLowerCase()],
        true,
        userId,
      );
      RAGIndexManager.queueRebuild(userId);

      // Award rewards
      const activityId = `guided_meditation_${sessionId}`;
      const reward = await awardActivity('mindfulness', activityId, 25, 40);
      if (reward) {
        ToastManager.showReward(
          'Meditation Complete! 🧘',
          `+${reward.gemsEarned} gems, +${reward.xpEarned} XP`,
          reward.gemsEarned ?? 0,
          reward.xpEarned ?? 0,
        );
      }
      await refreshRewards();

      // Wellness probe (non-blocking)
      setTimeout(() => {
        WellnessProbeService.checkAndRecommend(userId, 'mindfulness', showCard);
      }, 3000);

      setShowReflection(false);
      navigation.goBack();
    } catch (e) {
      console.error('[MeditationPlayer] Save reflection error:', e);
      setIsSaving(false);
    }
  };

  const handleSkipReflection = () => {
    setShowReflection(false);
    navigation.goBack();
  };

  const progress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;
  // While dragging, show the drag position; otherwise show playback position
  const displayProgress = dragProgress !== null ? dragProgress : progress;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
      <LinearGradient
        colors={['#0F172A', '#1E1B4B', '#312E81']}
        style={styles.container}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.4, y: 1 }}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
            <Icon name="chevron-down" size={28} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
          <Text style={styles.topCategory}>{track.category.toUpperCase()}</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Pulsing visualization */}
        <View style={styles.visualizer}>
          <Animated.View
            style={[
              styles.ring,
              { width: 240, height: 240, borderColor: track.gradient[0] + '25' },
              ring3Style,
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              { width: 200, height: 200, borderColor: track.gradient[0] + '45' },
              ring2Style,
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              { width: 164, height: 164, borderColor: track.gradient[0] + '70' },
              ring1Style,
            ]}
          />
          <LinearGradient
            colors={track.gradient}
            style={styles.centerCircle}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.centerEmoji}>{track.iconEmoji}</Text>
          </LinearGradient>
        </View>

        {/* Track info */}
        <View style={styles.trackInfo}>
          <Text style={styles.trackTitle}>{track.title}</Text>
          <Text style={styles.trackDesc}>{track.description}</Text>
        </View>

        {/* Seek bar */}
        <View style={styles.seekSection}>
          <View
            style={styles.progressBar}
            onLayout={(e) => {
              progressBarWidthRef.current = e.nativeEvent.layout.width;
            }}
            onTouchMove={(e) => {
              if (!progressBarWidthRef.current || duration <= 0) return;
              const ratio = Math.max(0, Math.min(e.nativeEvent.locationX / progressBarWidthRef.current, 1));
              setDragProgress(ratio);
            }}
            onTouchEnd={(e) => {
              handleSeek(e.nativeEvent.locationX);
              setDragProgress(null);
            }}
          >
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${displayProgress * 100}%` as any, backgroundColor: track.gradient[0] },
                ]}
              />
            </View>
            <View
              style={[
                styles.progressThumb,
                { left: `${displayProgress * 100}%` as any, backgroundColor: track.gradient[0] },
              ]}
            />
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
            <Text style={styles.timeText}>{duration > 0 ? formatTime(duration) : '--:--'}</Text>
          </View>
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => handleSkip(-15)}
            disabled={!hasStarted}
          >
            <Icon
              name="play-back"
              size={26}
              color={hasStarted ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.3)'}
            />
            <Text style={[styles.skipLabel, !hasStarted && { opacity: 0.3 }]}>15</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.playButtonOuter}
            onPress={
              !hasStarted
                ? handlePlay
                : isPlaying
                ? handlePause
                : handleResume
            }
            disabled={isLoading || !!loadError}
          >
            <LinearGradient
              colors={
                isLoading || loadError
                  ? ['#475569', '#334155']
                  : track.gradient
              }
              style={styles.playButton}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              {isLoading ? (
                <Text style={styles.loadingDots}>···</Text>
              ) : (
                <Icon
                  name={isPlaying ? 'pause' : 'play'}
                  size={36}
                  color="#FFF"
                  style={!isPlaying ? { marginLeft: 4 } : undefined}
                />
              )}
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => handleSkip(15)}
            disabled={!hasStarted}
          >
            <Icon
              name="play-forward"
              size={26}
              color={hasStarted ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.3)'}
            />
            <Text style={[styles.skipLabel, !hasStarted && { opacity: 0.3 }]}>15</Text>
          </TouchableOpacity>
        </View>

        {/* Pre-session mood (only before first play) */}
        {!hasStarted && !isLoading && !loadError && (
          <View style={styles.moodBox}>
            <Text style={styles.moodLabel}>How are you feeling right now?</Text>
            <View style={styles.moodRow}>
              {MOOD_LABELS.map((emoji, i) => (
                <TouchableOpacity
                  key={i}
                  onPress={() => setMoodBefore(i + 1)}
                  style={[
                    styles.moodBtn,
                    moodBefore === i + 1 && styles.moodBtnActive,
                  ]}
                >
                  <Text style={styles.moodEmoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Error state */}
        {loadError && (
          <View style={styles.errorBox}>
            <Icon name="warning-outline" size={18} color="#FCA5A5" />
            <Text style={styles.errorText}>{loadError}</Text>
          </View>
        )}
      </LinearGradient>

      {/* Post-session Reflection Modal */}
      <Modal visible={showReflection} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={[styles.modalHandle, { backgroundColor: track.gradient[0] }]} />
            <Text style={styles.modalTitle}>Session Complete ✨</Text>
            <Text style={styles.modalSubtitle}>"{track.title}"</Text>

            <Text style={styles.reflectLabel}>How do you feel now?</Text>
            <View style={styles.moodRow}>
              {MOOD_LABELS.map((emoji, i) => (
                <TouchableOpacity
                  key={i}
                  onPress={() => setMoodAfter(i + 1)}
                  style={[
                    styles.moodBtnLight,
                    moodAfter === i + 1 && styles.moodBtnLightActive,
                  ]}
                >
                  <Text style={styles.moodEmoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.notesInput}
              placeholder="Any reflections? (optional)"
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
              value={notes}
              onChangeText={setNotes}
              textAlignVertical="top"
            />

            <TouchableOpacity
              onPress={handleSaveReflection}
              disabled={isSaving}
              style={styles.saveBtn}
            >
              <LinearGradient
                colors={['#6366F1', '#8B5CF6']}
                style={styles.saveBtnGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={styles.saveBtnText}>
                  {isSaving ? 'Saving…' : 'Complete Session'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleSkipReflection} style={styles.skipReflectionBtn}>
              <Text style={styles.skipReflectionText}>Skip</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0F172A' },
  container: { flex: 1, paddingHorizontal: 24 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'android' ? 16 : 4,
    paddingBottom: 8,
  },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  topCategory: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.55)',
    letterSpacing: 1.5,
  },
  visualizer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 230,
    marginBottom: 8,
  },
  ring: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1.5,
  },
  centerCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 20,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 24,
  },
  centerEmoji: { fontSize: 50 },
  trackInfo: { alignItems: 'center', marginBottom: 28 },
  trackTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 6,
  },
  trackDesc: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: '78%',
  },
  seekSection: { marginBottom: 24 },
  progressBar: { height: 44, justifyContent: 'center', position: 'relative' },
  progressTrack: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 2 },
  progressThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    top: 15,
    marginLeft: -7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  timeText: { fontSize: 12, color: 'rgba(255,255,255,0.45)', fontWeight: '500' },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
    marginBottom: 28,
  },
  skipBtn: { alignItems: 'center', width: 48 },
  skipLabel: { fontSize: 10, color: 'rgba(255,255,255,0.5)', marginTop: 2 },
  playButtonOuter: {},
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingDots: { color: '#FFF', fontSize: 20, letterSpacing: 2 },
  moodBox: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 16,
    padding: 16,
  },
  moodLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
    marginBottom: 10,
  },
  moodRow: { flexDirection: 'row', justifyContent: 'space-around' },
  moodBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodBtnActive: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  moodEmoji: { fontSize: 26 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239,68,68,0.14)',
    padding: 12,
    borderRadius: 12,
    marginTop: 12,
  },
  errorText: { fontSize: 13, color: '#FCA5A5', flex: 1 },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 40,
    alignItems: 'center',
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, marginBottom: 20 },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  modalSubtitle: { fontSize: 14, color: '#64748B', marginBottom: 20 },
  reflectLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    alignSelf: 'flex-start',
    marginBottom: 10,
  },
  moodBtnLight: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodBtnLightActive: {
    backgroundColor: '#EDE9FE',
    borderWidth: 2,
    borderColor: '#8B5CF6',
  },
  notesInput: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    minHeight: 80,
    fontSize: 14,
    color: '#0F172A',
    marginTop: 16,
    marginBottom: 20,
  },
  saveBtn: { width: '100%', borderRadius: 14, overflow: 'hidden', marginBottom: 12 },
  saveBtnGrad: { paddingVertical: 16, alignItems: 'center' },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  skipReflectionBtn: { paddingVertical: 10 },
  skipReflectionText: { fontSize: 14, color: '#94A3B8' },
});
