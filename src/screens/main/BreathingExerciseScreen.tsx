import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  Vibration,
  Alert,
  Platform,
  Modal,
  ScrollView,
  Share,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/Ionicons';
import { pointsService } from '../../services/pointsService';
import { toastService } from '../../services/toastService';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import UnifiedDatabaseService from '../../services/UnifiedDatabaseService';
import RAGIndexManager from '../../services/RAGIndexManager';
import { getUserId } from '../../utils/getUserId';
import { useRewards } from '../../contexts/RewardsContext';
import WellnessProbeService from '../../services/WellnessProbeService';
import { useWellnessCard } from '../../contexts/WellnessCardContext';
import { ToastManager } from '../../components/RewardToast';

// iOS Components
import {
  IOSMindfulnessHeader,
  IOSSessionCard,
  IOSTimerCircle,
  IOSControlButtons,
  IOSCompletionCard,
} from '../../components/mindfulness/ios';

const { width, height } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

// iOS Colors for breathing screen
const IOS_COLORS = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  primary: '#6366F1',
  border: '#E2E8F0',
};

interface BreathingSession {
  id: string;
  type: string;
  duration: number;
  completedAt: string;
  stressLevelBefore?: number;
  stressLevelAfter?: number;
  heartRateStart?: number;
  heartRateEnd?: number;
  caloriesBurned?: number;
  moodBefore?: number;
  moodAfter?: number;
  notes?: string;
  completed: boolean;
  pausedTimes?: number;
  totalPauseDuration?: number;
}

interface BreathingPattern {
  id: string;
  name: string;
  shortName: string;
  description: string;
  benefits: string[];
  inhale: number;
  hold: number;
  exhale: number;
  holdEmpty?: number;
  cycles: number;
  emoji: string;
  gradient: string[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  category: 'Relaxation' | 'Focus' | 'Energy' | 'Sleep';
  estimatedCalories: number;
  voiceGuide: boolean;
}

interface UserStats {
  totalSessions: number;
  totalMinutes: number;
  currentStreak: number;
  longestStreak: number;
  averageSessionDuration: number;
  favoritePattern: string;
  totalCaloriesBurned: number;
  stressReduction: number;
  moodImprovement: number;
  weeklyGoal: number;
  monthlyGoal: number;
  achievements: string[];
}

interface BreathingPreferences {
  voiceGuidance: boolean;
  hapticFeedback: boolean;
  reminderNotifications: boolean;
  backgroundSounds: boolean;
  selectedVoice: 'male' | 'female' | 'neutral';
  guidanceLanguage: string;
  sessionReminders: boolean;
  dailyGoal: number;
  preferredPatterns: string[];
  customPatterns: BreathingPattern[];
}

const BreathingExerciseScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { awardActivity, refreshRewards } = useRewards();
  const { showCard } = useWellnessCard();
  const route = useRoute<any>();

  // Auto-start from WellnessCard "Begin" tap
  useEffect(() => {
    if (route.params?.autoStart) {
      // Small delay so the screen finishes mounting first
      const t = setTimeout(() => startBreathing(), 600);
      return () => clearTimeout(t);
    }
  }, []);

  // Animation references
  const breathingAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const rippleAnim = useRef(new Animated.Value(0)).current;
  const guidanceAnim = useRef(new Animated.Value(0)).current;

  // State management
  const [isActive, setIsActive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentPhase, setCurrentPhase] = useState<'inhale' | 'hold' | 'exhale' | 'holdEmpty' | 'ready'>('ready');
  const [currentCycle, setCurrentCycle] = useState(0);
  const [phaseTime, setPhaseTime] = useState(0);
  const [phaseTimeLeft, setPhaseTimeLeft] = useState(0);
  const [selectedPattern, setSelectedPattern] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);
  const [sessionDuration, setSessionDuration] = useState(0);
  const [pausedDuration, setPausedDuration] = useState(0);
  const [pausedTimes, setPausedTimes] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // User tracking states
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [preferences, setPreferences] = useState<BreathingPreferences | null>(null);
  const [stressLevelBefore, setStressLevelBefore] = useState<number | null>(null);
  const [stressLevelAfter, setStressLevelAfter] = useState<number | null>(null);
  const [moodBefore, setMoodBefore] = useState<number | null>(null);
  const [moodAfter, setMoodAfter] = useState<number | null>(null);
  const [heartRateStart, setHeartRateStart] = useState<number | null>(null);
  const [heartRateEnd, setHeartRateEnd] = useState<number | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');

  // UI states
  const [showPreStressCheck, setShowPreStressCheck] = useState(false);
  const [showPostStressCheck, setShowPostStressCheck] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [currentView, setCurrentView] = useState<'patterns' | 'exercise' | 'completed'>('patterns');
  const [realTimeGuidance, setRealTimeGuidance] = useState('');
  const [showCustomPattern, setShowCustomPattern] = useState(false);

  // Professional breathing patterns with enhanced metadata
  const breathingPatterns: BreathingPattern[] = [
    {
      id: 'box-breathing',
      name: 'Box Breathing',
      shortName: 'Box',
      description: 'Navy SEAL technique for mental clarity and focus',
      benefits: ['Reduces stress', 'Improves focus', 'Enhances performance', 'Balances nervous system'],
      inhale: 4,
      hold: 4,
      exhale: 4,
      holdEmpty: 4,
      cycles: 6,
      emoji: '🎯',
      gradient: ['#4F46E5', '#7C3AED', '#EC4899'],
      difficulty: 'Intermediate',
      category: 'Focus',
      estimatedCalories: 3,
      voiceGuide: true,
    },
    {
      id: '4-7-8',
      name: '4-7-8 Technique',
      shortName: '4-7-8',
      description: 'Dr. Weil\'s relaxation breathing for better sleep',
      benefits: ['Promotes relaxation', 'Reduces anxiety', 'Improves sleep quality', 'Calms mind'],
      inhale: 4,
      hold: 7,
      exhale: 8,
      cycles: 4,
      emoji: '😌',
      gradient: ['#059669', '#0891B2', '#6366F1'],
      difficulty: 'Beginner',
      category: 'Relaxation',
      estimatedCalories: 2,
      voiceGuide: true,
    },
    {
      id: 'coherent-breathing',
      name: 'Coherent Breathing',
      shortName: 'Coherent',
      description: 'Heart rate variability optimization for balance',
      benefits: ['Optimizes HRV', 'Balances emotions', 'Improves resilience', 'Enhances well-being'],
      inhale: 5,
      hold: 0,
      exhale: 5,
      cycles: 10,
      emoji: '❤️',
      gradient: ['#DC2626', '#EA580C', '#F59E0B'],
      difficulty: 'Intermediate',
      category: 'Focus',
      estimatedCalories: 4,
      voiceGuide: true,
    },
    {
      id: 'energizing-breath',
      name: 'Energizing Breath',
      shortName: 'Energize',
      description: 'Morning activation technique for energy boost',
      benefits: ['Increases energy', 'Boosts alertness', 'Enhances mood', 'Improves concentration'],
      inhale: 3,
      hold: 1,
      exhale: 2,
      cycles: 8,
      emoji: '⚡',
      gradient: ['#7C3AED', '#A855F7', '#C084FC'],
      difficulty: 'Advanced',
      category: 'Energy',
      estimatedCalories: 5,
      voiceGuide: true,
    },
    {
      id: 'triangle-breathing',
      name: 'Triangle Breathing',
      shortName: 'Triangle',
      description: 'Three-part breath for mindfulness and presence',
      benefits: ['Enhances mindfulness', 'Improves presence', 'Reduces tension', 'Promotes calm'],
      inhale: 4,
      hold: 4,
      exhale: 4,
      cycles: 7,
      emoji: '🔺',
      gradient: ['#10B981', '#34D399', '#6EE7B7'],
      difficulty: 'Beginner',
      category: 'Relaxation',
      estimatedCalories: 3,
      voiceGuide: true,
    },
    {
      id: 'deep-sleep',
      name: 'Deep Sleep Breath',
      shortName: 'Sleep',
      description: 'Extended exhale technique for deep relaxation',
      benefits: ['Promotes deep sleep', 'Reduces insomnia', 'Calms nervous system', 'Releases tension'],
      inhale: 4,
      hold: 2,
      exhale: 8,
      cycles: 5,
      emoji: '🌙',
      gradient: ['#6366F1', '#8B5CF6', '#A78BFA'],
      difficulty: 'Beginner',
      category: 'Sleep',
      estimatedCalories: 2,
      voiceGuide: true,
    },
  ];

  const currentPattern = breathingPatterns[selectedPattern];

  // Timer references
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const phaseTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sessionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const phaseCountdownRef = useRef<NodeJS.Timeout | null>(null);

  // Session state ref to avoid infinite loops
  const sessionStateRef = useRef({
    cycle: 0,
    phase: 'ready' as 'inhale' | 'hold' | 'exhale' | 'holdEmpty' | 'ready',
    timeLeft: 0
  });

  // Load user data and preferences
  useEffect(() => {
    loadUserData();
    loadPreferences();
    initializeAnimations();

    return () => {
      cleanup();
    };
  }, []);

  // Initialize guidance text when pattern changes
  useEffect(() => {
    if (currentView === 'patterns') {
      setRealTimeGuidance(`Ready to practice ${currentPattern.name}`);
      setPhaseTimeLeft(0);
    } else if (currentView === 'exercise' && !isActive && !isPaused) {
      setRealTimeGuidance('Tap Start to begin your breathing practice');
      setPhaseTimeLeft(0);
    }
  }, [selectedPattern, currentView, isActive, isPaused, currentPattern.name]);

  // Initialize guidance text on component mount
  useEffect(() => {
    setRealTimeGuidance(`Ready to practice ${currentPattern.name}`);
  }, []);

  const initializeAnimations = useCallback(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (phaseTimerRef.current) clearTimeout(phaseTimerRef.current);
    if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    if (phaseCountdownRef.current) clearInterval(phaseCountdownRef.current);
    timerRef.current = null;
    phaseTimerRef.current = null;
    sessionTimerRef.current = null;
    phaseCountdownRef.current = null;
  }, []);

  const loadUserData = async () => {
    try {
      const statsData = await AsyncStorage.getItem('breathingStats');
      if (statsData) {
        setUserStats(JSON.parse(statsData));
      } else {
        // Initialize default stats
        const defaultStats: UserStats = {
          totalSessions: 0,
          totalMinutes: 0,
          currentStreak: 0,
          longestStreak: 0,
          averageSessionDuration: 0,
          favoritePattern: '',
          totalCaloriesBurned: 0,
          stressReduction: 0,
          moodImprovement: 0,
          weeklyGoal: 3,
          monthlyGoal: 15,
          achievements: [],
        };
        setUserStats(defaultStats);
        await AsyncStorage.setItem('breathingStats', JSON.stringify(defaultStats));
      }
    } catch (error) {
      console.error('Error loading user stats:', error);
    }
  };

  const loadPreferences = async () => {
    try {
      const prefsData = await AsyncStorage.getItem('breathingPreferences');
      if (prefsData) {
        setPreferences(JSON.parse(prefsData));
      } else {
        // Initialize default preferences
        const defaultPrefs: BreathingPreferences = {
          voiceGuidance: true,
          hapticFeedback: true,
          reminderNotifications: true,
          backgroundSounds: false,
          selectedVoice: 'neutral',
          guidanceLanguage: 'en',
          sessionReminders: true,
          dailyGoal: 10,
          preferredPatterns: ['box-breathing', '4-7-8'],
          customPatterns: [],
        };
        setPreferences(defaultPrefs);
        await AsyncStorage.setItem('breathingPreferences', JSON.stringify(defaultPrefs));
      }
    } catch (error) {
      console.error('Error loading preferences:', error);
    }
  };

  // Real-time guidance system
  const getGuidanceText = useCallback((phase: string, timeLeft: number, pattern: BreathingPattern) => {
    // Handle NaN values
    if (isNaN(timeLeft) || timeLeft < 0) {
      return 'Get ready...';
    }

    switch (phase) {
      case 'inhale':
        if (timeLeft > pattern.inhale * 0.7) return `Breathe in slowly for ${pattern.inhale} seconds...`;
        if (timeLeft > pattern.inhale * 0.3) return 'Keep breathing in deeply...';
        return 'Complete your inhale...';
      case 'hold':
        if (timeLeft > pattern.hold * 0.7) return `Hold your breath for ${pattern.hold} seconds...`;
        if (timeLeft > pattern.hold * 0.3) return 'Keep holding...';
        return 'Prepare to exhale...';
      case 'exhale':
        if (timeLeft > pattern.exhale * 0.7) return `Breathe out slowly for ${pattern.exhale} seconds...`;
        if (timeLeft > pattern.exhale * 0.3) return 'Keep releasing the air...';
        return 'Complete your exhale...';
      case 'holdEmpty':
        if (timeLeft > (pattern.holdEmpty || 0) * 0.7) return `Hold empty for ${pattern.holdEmpty} seconds...`;
        if (timeLeft > (pattern.holdEmpty || 0) * 0.3) return 'Keep holding empty...';
        return 'Prepare for next breath...';
      case 'ready':
        return 'Tap Start to begin your breathing practice';
      default:
        return 'Get ready...';
    }
  }, []);

  // Enhanced breathing animation with real-time feedback
  const animateBreathing = useCallback((phase: string, duration: number) => {
    const toValue = phase === 'inhale' ? 1 : phase === 'exhale' ? 0 : breathingAnim._value;

    // Ripple effect for phase transitions
    Animated.sequence([
      Animated.timing(rippleAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(rippleAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    // Guidance text animation
    Animated.sequence([
      Animated.timing(guidanceAnim, {
        toValue: 0,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(guidanceAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    if (phase === 'hold' || phase === 'holdEmpty') {
      return;
    }

    Animated.timing(breathingAnim, {
      toValue,
      duration: duration * 1000,
      useNativeDriver: true,
    }).start();
  }, [breathingAnim, rippleAnim, guidanceAnim]);


  // Breathing session management with stable timer
  useEffect(() => {
    if (!isActive || isPaused) {
      return;
    }

    console.log('🏃‍♂️ Starting breathing session timer');

    const pattern = currentPattern;

    // Define phases in order
    const phases = [
      { name: 'inhale' as const, duration: pattern.inhale },
      ...(pattern.hold > 0 ? [{ name: 'hold' as const, duration: pattern.hold }] : []),
      { name: 'exhale' as const, duration: pattern.exhale },
      ...(pattern.holdEmpty && pattern.holdEmpty > 0 ? [{ name: 'holdEmpty' as const, duration: pattern.holdEmpty }] : []),
    ];

    // Update session state ref with current values
    sessionStateRef.current = {
      cycle: currentCycle,
      phase: currentPhase,
      timeLeft: phaseTimeLeft
    };

    // Set up timer that updates every second
    const timer = setInterval(() => {
      const currentState = sessionStateRef.current;
      const newTimeLeft = Math.max(0, currentState.timeLeft - 1);

      // Update time left
      setPhaseTimeLeft(newTimeLeft);
      sessionStateRef.current.timeLeft = newTimeLeft;

      // Update guidance text
      const currentPhaseIndex = phases.findIndex(p => p.name === currentState.phase);
      const currentPhaseData = phases[currentPhaseIndex];
      const guidanceText = getGuidanceText(currentState.phase, newTimeLeft, pattern);
      setRealTimeGuidance(guidanceText);

      // Update progress
      const totalPhases = pattern.cycles * phases.length;
      const completedPhases = currentState.cycle * phases.length + currentPhaseIndex;
      const phaseProgress = Math.max(0, (currentPhaseData.duration - newTimeLeft) / currentPhaseData.duration);
      const overallProgress = Math.min(1, (completedPhases + phaseProgress) / totalPhases);

      Animated.timing(progressAnim, {
        toValue: overallProgress,
        duration: 100,
        useNativeDriver: true,
      }).start();

      // If time is up for current phase, move to next
      if (newTimeLeft === 0) {
        let nextPhaseIndex = currentPhaseIndex + 1;
        let nextCycle = currentState.cycle;

        if (nextPhaseIndex >= phases.length) {
          // Cycle complete - move to next cycle
          nextPhaseIndex = 0;
          nextCycle++;

          if (nextCycle >= pattern.cycles) {
            // All cycles complete
            console.log('✅ All cycles complete!');
            setTimeout(() => completeSession(), 100);
            return;
          }
        }

        const nextPhaseData = phases[nextPhaseIndex];

        // Update state
        setCurrentCycle(nextCycle);
        setCurrentPhase(nextPhaseData.name);
        setPhaseTime(nextPhaseData.duration);
        setPhaseTimeLeft(nextPhaseData.duration);

        // Update ref
        sessionStateRef.current = {
          cycle: nextCycle,
          phase: nextPhaseData.name,
          timeLeft: nextPhaseData.duration
        };

        // Update guidance and animations
        const newGuidanceText = getGuidanceText(nextPhaseData.name, nextPhaseData.duration, pattern);
        setRealTimeGuidance(newGuidanceText);
        animateBreathing(nextPhaseData.name, nextPhaseData.duration);

        // Haptic feedback for phase transition
        if (preferences?.hapticFeedback && Platform.OS === 'ios') {
          Vibration.vibrate(50);
        }
      }
    }, 1000);

    timerRef.current = timer;
    console.log('⏰ Timer started');

    return () => {
      if (timer) {
        clearInterval(timer);
        console.log('⏰ Timer cleared');
      }
    };
  }, [isActive, isPaused]);

  // Start breathing session
  const startBreathing = useCallback(() => {
    try {
      console.log('🚀 Starting breathing session');

      // Clear any existing timers
      cleanup();

      // Reset all state
      setError(null);
      setCurrentView('exercise');
      setSessionStartTime(new Date());
      setCurrentCycle(0);
      setCurrentPhase('inhale');
      setPhaseTime(currentPattern.inhale);
      setPhaseTimeLeft(currentPattern.inhale);
      setIsCompleted(false);
      setSessionDuration(0);
      setPausedDuration(0);
      setPausedTimes(0);
      setIsPaused(false);

      // Set initial guidance
      setRealTimeGuidance(`Get ready to start ${currentPattern.name}`);

      // Reset animations and start breathing animation immediately
      progressAnim.setValue(0);
      breathingAnim.setValue(0);

      // Start the breathing animation for the first inhale
      animateBreathing('inhale', currentPattern.inhale);

      // Start session timer (tracks total elapsed time)
      sessionTimerRef.current = setInterval(() => {
        setSessionDuration(prev => {
          const newDuration = prev + 1;
          console.log('⏱️ Session duration:', newDuration);
          return newDuration;
        });
      }, 1000);

      // Haptic feedback
      if (preferences?.hapticFeedback && Platform.OS === 'ios') {
        Vibration.vibrate(100);
      }

      console.log('✅ Session initialized, activating...');

      // Activate session (this will trigger the useEffect)
      setIsActive(true);

    } catch (err) {
      setError('Failed to start breathing session. Please try again.');
      console.error('❌ Error starting breathing session:', err);
    }
  }, [currentPattern, preferences, cleanup]);

  // Pause/Resume functionality
  const pauseSession = useCallback(() => {
    console.log('⏸️ Pausing session');
    setIsPaused(true);
    setPausedTimes(prev => prev + 1);

    // Clear breathing timer but keep session timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    breathingAnim.stopAnimation();
    setRealTimeGuidance('Session paused - Tap Resume to continue');
  }, [breathingAnim]);

  const resumeSession = useCallback(() => {
    console.log('▶️ Resuming session');
    setIsPaused(false);

    // The useEffect will automatically restart the session when isPaused becomes false
  }, []);

  // Stop session
  const stopBreathing = useCallback(() => {
    Alert.alert(
      'End Session',
      'Are you sure you want to end this breathing session?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End Session',
          style: 'destructive',
          onPress: () => {
            setIsActive(false);
            setIsPaused(false);
            setCurrentView('patterns');
            cleanup();
            breathingAnim.setValue(0);
            progressAnim.setValue(0);
          }
        }
      ]
    );
  }, [cleanup]);

  // Complete session with comprehensive tracking
  const completeSession = useCallback(async () => {
    try {
      setIsActive(false);
      setIsPaused(false);
      setIsCompleted(true);
      setCurrentView('completed');

      cleanup();

      // Calculate session metrics
      const actualDuration = Math.round(sessionDuration);
      const caloriesBurned = Math.round(currentPattern.estimatedCalories * (actualDuration / 60));

      // Save session data
      if (sessionStartTime) {
        const session: BreathingSession = {
          id: Date.now().toString(),
          type: currentPattern.name,
          duration: actualDuration,
          completedAt: new Date().toISOString(),
          stressLevelBefore,
          stressLevelAfter,
          heartRateStart,
          heartRateEnd,
          caloriesBurned,
          moodBefore,
          moodAfter,
          notes: sessionNotes,
          completed: true,
          pausedTimes,
          totalPauseDuration: pausedDuration,
        };

        await saveSession(session);
        await updateUserStats(session);

        // AWARD REWARDS - Unified reward system
        try {
          const rewardResult = await awardActivity(
            'breathing',
            session.id, // Use session ID
            30, // Base gems for breathing exercise (matches backend REWARD_CONFIG)
            50  // Base XP for breathing exercise (matches backend REWARD_CONFIG)
          );

          // Show reward notifications
          if (rewardResult) {
            // Show achievement unlocks
            if (rewardResult.newAchievements && rewardResult.newAchievements.length > 0) {
              setTimeout(() => {
                rewardResult.newAchievements?.forEach(achievement => {
                  ToastManager.showAchievement(
                    achievement.name,
                    achievement.description,
                    achievement.gemsReward || 0,
                    achievement.xpReward || 0
                  );
                });
              }, 3000); // Show after other notifications
            }

            // Show level up
            if (rewardResult.leveledUp) {
              setTimeout(() => {
                ToastManager.showLevelUp(
                  rewardResult.newLevel || 1,
                  rewardResult.newTier || 'Seedling',
                  rewardResult.levelUpBonus
                );
              }, 3500);
            }

            // Show streak bonus
            if (rewardResult.streakBonus && rewardResult.streakBonus > 0) {
              setTimeout(() => {
                ToastManager.showStreak(
                  rewardResult.currentStreak || 1,
                  rewardResult.streakMultiplier || 1,
                  rewardResult.streakBonus
                );
              }, 4000);
            }

            // Show base reward (if no special events)
            if (!rewardResult.newAchievements?.length && !rewardResult.leveledUp && !rewardResult.streakBonus) {
              setTimeout(() => {
                ToastManager.showReward(
                  'Breathing Complete!',
                  `+${rewardResult.gemsEarned} gems, +${rewardResult.xpEarned} XP`,
                  rewardResult.gemsEarned || 0,
                  rewardResult.xpEarned || 0
                );
              }, 3000);
            }
          }

          // Refresh rewards to update UI
          await refreshRewards();

          // Proactive wellness check after breathing session
          getUserId().then(uid => {
            if (uid) {
              setTimeout(() => {
                WellnessProbeService.checkAndRecommend(uid, 'breathing', showCard);
              }, 3000);
            }
          });
        } catch (rewardError: any) {
          console.error('Failed to award breathing reward:', rewardError);
          // Display the specific error message from backend (e.g., daily limit reached)
          Alert.alert(
            'Reward Limit Reached',
            rewardError.message || 'Failed to award reward. Please try again later.',
            [{ text: 'OK' }]
          );
        }
      }

      // Show post-session assessment
      setTimeout(() => {
        setShowPostStressCheck(true);
      }, 1000);

      // Success haptic feedback
      if (preferences?.hapticFeedback && Platform.OS === 'ios') {
        Vibration.vibrate([100, 50, 100]);
      }

    } catch (err) {
      setError('Failed to save session data.');
      console.error('Error completing session:', err);
    }
  }, [sessionDuration, currentPattern, sessionStartTime, stressLevelBefore, stressLevelAfter, heartRateStart, heartRateEnd, moodBefore, moodAfter, sessionNotes, pausedTimes, pausedDuration, preferences, cleanup]);

  // Save session with enhanced data
  const saveSession = async (session: BreathingSession) => {
    try {
      const existingSessions = await AsyncStorage.getItem('breathingSessions');
      const sessions = existingSessions ? JSON.parse(existingSessions) : [];
      sessions.unshift(session);

      // Keep only last 100 sessions
      if (sessions.length > 100) {
        sessions.splice(100);
      }

      await AsyncStorage.setItem('breathingSessions', JSON.stringify(sessions));

      // Fetch userId for SQLite and RAG
      const userId = await getUserId();

      // ✅ WRITE TO SQLITE — required for DataSummarizationService.breathingChunk()
      if (userId) {
        try {
          await UnifiedDatabaseService.saveBreathingSession({
            id: session.id,
            userId,
            pattern: session.type,
            durationSeconds: session.duration,
            stressBefore: session.stressLevelBefore,
            stressAfter: session.stressLevelAfter,
            moodBefore: session.moodBefore,
            moodAfter: session.moodAfter,
            caloriesBurned: session.caloriesBurned,
            pausedTimes: session.pausedTimes,
            completedAt: new Date(session.completedAt).getTime(),
          });
        } catch (dbErr) {
          console.warn('Failed to save breathing session to SQLite:', dbErr);
        }
      }

      // ✅ INDEX TO RAG VECTOR STORE
      try {
        console.log('📊 Indexing breathing session to RAG...');

        // Convert duration from seconds to minutes
        const durationMinutes = Math.round(session.duration / 60);
        const durationSeconds = session.duration % 60;
        const durationText = durationMinutes > 0
          ? `${durationMinutes} minute${durationMinutes > 1 ? 's' : ''}${durationSeconds > 0 ? ` ${durationSeconds}s` : ''}`
          : `${durationSeconds} seconds`;

        // Calculate improvements
        const stressReduction = (session.stressLevelBefore && session.stressLevelAfter)
          ? session.stressLevelBefore - session.stressLevelAfter
          : 0;
        const moodImprovement = (session.moodBefore && session.moodAfter)
          ? session.moodAfter - session.moodBefore
          : 0;

        // Build comprehensive content
        let ragContent = `Meditation/Breathing Session: ${session.type}
Duration: ${durationText}
Date: ${new Date(session.completedAt).toLocaleDateString()} at ${new Date(session.completedAt).toLocaleTimeString()}`;

        if (session.stressLevelBefore !== undefined) {
          ragContent += `\nStress Level Before: ${session.stressLevelBefore}/10`;
        }
        if (session.stressLevelAfter !== undefined) {
          ragContent += `\nStress Level After: ${session.stressLevelAfter}/10`;
        }
        if (stressReduction !== 0) {
          ragContent += `\nStress Reduction: ${stressReduction} points`;
        }
        if (session.moodBefore !== undefined) {
          ragContent += `\nMood Before: ${session.moodBefore}/10`;
        }
        if (session.moodAfter !== undefined) {
          ragContent += `\nMood After: ${session.moodAfter}/10`;
        }
        if (moodImprovement !== 0) {
          ragContent += `\nMood Improvement: ${moodImprovement > 0 ? '+' : ''}${moodImprovement} points`;
        }
        if (session.caloriesBurned) {
          ragContent += `\nCalories Burned: ${session.caloriesBurned}`;
        }
        if (session.notes) {
          ragContent += `\nNotes: ${session.notes}`;
        }

        await OnDeviceRAGService.addDocument(
          ragContent,
          'meditation',
          `meditation_${session.id}`,
          ['meditation', 'breathing', 'relaxation', session.type],
          true,
          userId || undefined
        );
        RAGIndexManager.queueRebuild(userId || undefined);
        console.log('✅ Breathing session indexed to RAG successfully!');
        console.log(`📄 Indexed: ${session.type} - ${durationText}`);
      } catch (ragError) {
        console.error('⚠️ Failed to index to RAG:', ragError);
        // Don't block the save if RAG indexing fails
      }
    } catch (err) {
      console.error('Error saving breathing session:', err);
      throw err;
    }
  };

  // Update user statistics
  const updateUserStats = async (session: BreathingSession) => {
    try {
      if (!userStats) return;

      const updatedStats: UserStats = {
        ...userStats,
        totalSessions: userStats.totalSessions + 1,
        totalMinutes: userStats.totalMinutes + Math.round(session.duration / 60),
        currentStreak: userStats.currentStreak + 1,
        longestStreak: Math.max(userStats.longestStreak, userStats.currentStreak + 1),
        averageSessionDuration: ((userStats.averageSessionDuration * userStats.totalSessions) + session.duration) / (userStats.totalSessions + 1),
        favoritePattern: session.type, // Could be more sophisticated
        totalCaloriesBurned: userStats.totalCaloriesBurned + (session.caloriesBurned || 0),
        stressReduction: session.stressLevelBefore && session.stressLevelAfter ?
          ((userStats.stressReduction * userStats.totalSessions) + (session.stressLevelBefore - session.stressLevelAfter)) / (userStats.totalSessions + 1) :
          userStats.stressReduction,
        moodImprovement: session.moodBefore && session.moodAfter ?
          ((userStats.moodImprovement * userStats.totalSessions) + (session.moodAfter - session.moodBefore)) / (userStats.totalSessions + 1) :
          userStats.moodImprovement,
        weeklyGoal: userStats.weeklyGoal,
        monthlyGoal: userStats.monthlyGoal,
        achievements: [...userStats.achievements, ...checkForAchievements(userStats.totalSessions + 1)],
      };

      setUserStats(updatedStats);
      await AsyncStorage.setItem('breathingStats', JSON.stringify(updatedStats));
    } catch (error) {
      console.error('Error updating user stats:', error);
    }
  };

  // Achievement system
  const checkForAchievements = (totalSessions: number): string[] => {
    const achievements: string[] = [];

    if (totalSessions === 1) achievements.push('First Steps');
    if (totalSessions === 5) achievements.push('Getting Started');
    if (totalSessions === 10) achievements.push('Committed');
    if (totalSessions === 25) achievements.push('Dedicated');
    if (totalSessions === 50) achievements.push('Mindful Master');
    if (totalSessions === 100) achievements.push('Breathing Expert');

    return achievements;
  };

  // Get breathing circle scale with enhanced animation
  const getCircleScale = () => {
    return breathingAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.6, 1.3],
    });
  };

  // Get breathing circle opacity
  const getCircleOpacity = () => {
    return breathingAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.4, 0.9],
    });
  };

  // Format time display
  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  // Get difficulty color
  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'Beginner': return '#10B981';
      case 'Intermediate': return '#F59E0B';
      case 'Advanced': return '#EF4444';
      default: return '#6B7280';
    }
  };

  // Get category icon
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Relaxation': return 'leaf-outline';
      case 'Focus': return 'radio-button-on-outline';
      case 'Energy': return 'flash-outline';
      case 'Sleep': return 'moon-outline';
      default: return 'ellipse-outline';
    }
  };

  // Share session results
  const shareSession = async () => {
    try {
      const message = `I just completed a ${currentPattern.name} breathing session! 🧘‍♂️\n\n⏱️ Duration: ${formatTime(sessionDuration)}\n🔥 Calories burned: ${Math.round(currentPattern.estimatedCalories * (sessionDuration / 60))}\n🎯 Cycles completed: ${currentPattern.cycles}\n\nJoin me in mindful breathing with Trivana! 🌟`;

      await Share.share({
        message,
        title: 'Breathing Exercise Complete',
      });
    } catch (error) {
      console.error('Error sharing session:', error);
    }
  };

  // ========================================================================
  // iOS RENDER FUNCTIONS
  // ========================================================================

  const renderIOSPatternSelection = () => (
    <ScrollView
      style={iosStyles.scrollView}
      contentContainerStyle={iosStyles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <Text style={iosStyles.sectionTitle}>Choose a Breathing Pattern</Text>
      <View style={iosStyles.patternList}>
        {breathingPatterns.map((pattern, index) => (
          <IOSSessionCard
            key={pattern.id}
            id={pattern.id}
            title={pattern.name}
            description={pattern.description}
            duration={`${Math.round((pattern.inhale + pattern.hold + pattern.exhale + (pattern.holdEmpty || 0)) * pattern.cycles / 60)} min`}
            icon="leaf-outline"
            iconColor={pattern.gradient[0]}
            iconBgColor={`${pattern.gradient[0]}15`}
            isSelected={selectedPattern === index}
            onPress={() => {
              setSelectedPattern(index);
              startBreathing();
            }}
          />
        ))}
      </View>
    </ScrollView>
  );

  const renderIOSBreathingExercise = () => {
    const totalCycles = currentPattern.cycles;
    const totalPhasesPerCycle = currentPattern.holdEmpty
      ? 4
      : currentPattern.hold > 0 ? 3 : 2;
    const progress = isActive
      ? (currentCycle * totalPhasesPerCycle + (currentPhase === 'inhale' ? 0 : currentPhase === 'hold' ? 1 : currentPhase === 'exhale' ? 2 : 3)) / (totalCycles * totalPhasesPerCycle)
      : 0;

    const phaseColorMap: Record<string, string> = {
      'inhale': '#10B981',
      'hold': '#F59E0B',
      'exhale': '#3B82F6',
      'holdEmpty': '#8B5CF6',
      'ready': '#6366F1',
    };

    return (
      <View style={iosStyles.exerciseContainer}>
        {/* Timer Circle */}
        <IOSTimerCircle
          size={280}
          progress={progress}
          duration={Math.max(0, phaseTimeLeft)}
          phase={currentPhase === 'ready' ? 'idle' : currentPhase}
          phaseText={currentPhase === 'ready' ? 'Ready' : currentPhase === 'holdEmpty' ? 'Hold' : currentPhase.charAt(0).toUpperCase() + currentPhase.slice(1)}
          accentColor={phaseColorMap[currentPhase] || '#6366F1'}
          breathingScale={breathingAnim}
          showBreathingAnimation={isActive && !isPaused}
        />

        {/* Guidance */}
        <Text style={iosStyles.guidanceText}>{realTimeGuidance}</Text>

        {/* Pattern Info */}
        <View style={iosStyles.cycleInfo}>
          <Text style={iosStyles.cycleText}>
            Cycle {currentCycle + 1} of {currentPattern.cycles}
          </Text>
        </View>

        {/* Controls */}
        <IOSControlButtons
          isPlaying={isActive}
          isPaused={isPaused}
          onPlayPause={isPaused ? resumeSession : isActive ? pauseSession : startBreathing}
          onStop={isActive ? stopBreathing : undefined}
          accentColor={currentPattern.gradient[0]}
          showStop={isActive}
          size="large"
        />
      </View>
    );
  };

  const renderIOSCompleted = () => (
    <View style={iosStyles.completedContainer}>
      <IOSCompletionCard
        title="Excellent Work!"
        message={`You completed ${currentPattern.name}`}
        stats={[
          { icon: 'time-outline', label: 'Duration', value: formatTime(sessionDuration), color: currentPattern.gradient[0] },
          { icon: 'refresh-outline', label: 'Cycles', value: String(currentPattern.cycles), color: '#8B5CF6' },
          { icon: 'flame-outline', label: 'Calories', value: String(Math.round(currentPattern.estimatedCalories * (sessionDuration / 60))), color: '#F59E0B' },
        ]}
        accentColor={currentPattern.gradient[0]}
        onDone={() => {
          setCurrentView('patterns');
          setIsCompleted(false);
        }}
        onShare={shareSession}
        onRepeat={startBreathing}
        showShare={true}
        showRepeat={true}
      />
    </View>
  );

  const renderIOSContent = () => (
    <View style={iosStyles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={IOS_COLORS.background} />

      {/* iOS Header */}
      <IOSMindfulnessHeader
        title="Breathing Exercise"
        subtitle={currentView === 'patterns' ? 'Choose a pattern' : currentPattern.name}
        accentColor={currentPattern.gradient[0]}
        onBackPress={() => {
          if (currentView === 'exercise' && isActive) {
            stopBreathing();
          } else if (currentView !== 'patterns') {
            setCurrentView('patterns');
          } else {
            navigation.goBack();
          }
        }}
        showSettings={currentView === 'patterns'}
        onSettingsPress={() => setShowSettings(true)}
      />

      {/* Content */}
      <View style={iosStyles.content}>
        {currentView === 'patterns' && renderIOSPatternSelection()}
        {currentView === 'exercise' && renderIOSBreathingExercise()}
        {currentView === 'completed' && renderIOSCompleted()}
      </View>
    </View>
  );

  // ========================================================================
  // PLATFORM-BASED RETURN
  // ========================================================================

  if (isIOS) {
    return renderIOSContent();
  }

  // Android/Default Return
  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={currentView === 'exercise' ? 'light-content' : 'dark-content'}
        backgroundColor={currentView === 'exercise' ? 'transparent' : '#F8FAFC'}
        translucent={currentView === 'exercise'}
      />

      {currentView === 'exercise' ? (
        /* ── IMMERSIVE EXERCISE VIEW ── */
        <LinearGradient
          colors={currentPattern.gradient}
          style={{ flex: 1 }}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.4, y: 1 }}
        >
          {/* Top nav */}
          <View style={[styles.exNav, { paddingTop: insets.top + 8 }]}>
            <TouchableOpacity
              style={styles.exNavBtn}
              onPress={isActive ? stopBreathing : () => setCurrentView('patterns')}
            >
              <Icon name="chevron-back" size={22} color="rgba(255,255,255,0.9)" />
            </TouchableOpacity>
            <Text style={styles.exNavTitle}>{currentPattern.name}</Text>
            <View style={{ width: 44 }} />
          </View>

          {/* Central content */}
          <View style={styles.exBody}>
            <Text style={styles.exPhaseLabel}>
              {currentPhase === 'inhale' ? 'BREATHE IN' :
               currentPhase === 'hold' ? 'HOLD' :
               currentPhase === 'exhale' ? 'BREATHE OUT' :
               currentPhase === 'holdEmpty' ? 'HOLD EMPTY' :
               isPaused ? 'PAUSED' : 'READY'}
            </Text>

            <Text style={styles.exCountdown}>
              {isActive && !isPaused && !isNaN(phaseTimeLeft) && phaseTimeLeft > 0
                ? String(phaseTimeLeft)
                : ''}
            </Text>

            {/* Breathing orb */}
            <View style={styles.exOrbContainer}>
              <Animated.View
                style={[styles.exOrbGlow, {
                  transform: [{ scale: breathingAnim.interpolate({
                    inputRange: [0, 1], outputRange: [0.5, 1.5],
                  }) }],
                }]}
              />
              <Animated.View
                style={[styles.exOrb, {
                  transform: [{ scale: isActive && !isPaused
                    ? breathingAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.3] })
                    : 1,
                  }],
                  opacity: isActive && !isPaused
                    ? breathingAnim.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.9] })
                    : 0.65,
                }]}
              />
            </View>

            {isActive ? (
              <Text style={styles.exCycleText}>
                Cycle {currentCycle + 1} of {currentPattern.cycles}
              </Text>
            ) : (
              <Text style={styles.exHintText}>
                {currentPattern.inhale}s in
                {currentPattern.hold > 0 ? ` · ${currentPattern.hold}s hold` : ''}
                {` · ${currentPattern.exhale}s out`}
                {currentPattern.holdEmpty ? ` · ${currentPattern.holdEmpty}s hold` : ''}
              </Text>
            )}
          </View>

          {/* Controls */}
          <View style={[styles.exControls, { paddingBottom: insets.bottom + 24 }]}>
            {!isActive && !isPaused ? (
              <TouchableOpacity style={styles.exBeginBtn} onPress={startBreathing} activeOpacity={0.7}>
                <Icon name="play" size={30} color="rgba(255,255,255,0.95)" />
              </TouchableOpacity>
            ) : isPaused ? (
              <View style={styles.exPausedRow}>
                <TouchableOpacity style={styles.exIconBtn} onPress={resumeSession} activeOpacity={0.7}>
                  <Icon name="play" size={24} color="rgba(255,255,255,0.9)" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.exIconBtn} onPress={stopBreathing} activeOpacity={0.7}>
                  <Icon name="stop" size={24} color="rgba(255,255,255,0.9)" />
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <TouchableOpacity style={styles.exIconBtn} onPress={pauseSession} activeOpacity={0.7}>
                  <Icon name="pause" size={24} color="rgba(255,255,255,0.9)" />
                </TouchableOpacity>
                <TouchableOpacity onPress={stopBreathing} activeOpacity={0.7} style={{ marginTop: 16 }}>
                  <Text style={styles.exEndLabel}>End session</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </LinearGradient>
      ) : (
        /* ── PATTERNS + COMPLETED VIEWS (light theme) ── */
        <>
          {/* Light header */}
          <Animated.View style={[styles.header, { paddingTop: insets.top + 4 }, { opacity: fadeAnim }]}>
            <TouchableOpacity style={styles.headerBackBtn} onPress={() => navigation.goBack()}>
              <Icon name="arrow-back" size={22} color="#1E293B" />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Text style={styles.headerTitle}>Breathing</Text>
              <Text style={styles.headerSubtitle}>
                {currentView === 'completed' ? 'Session complete' : 'Choose your practice'}
              </Text>
            </View>
            <TouchableOpacity style={styles.headerStatsBtn} onPress={() => setShowStats(true)}>
              <Icon name="stats-chart-outline" size={22} color="#6366F1" />
            </TouchableOpacity>
          </Animated.View>

          {/* Colored accent strip below header */}
          <View style={[styles.accentStrip, { backgroundColor: currentPattern.gradient[0] + '20' }]}>
            <View style={[styles.accentDot, { backgroundColor: currentPattern.gradient[0] }]} />
            <Text style={[styles.accentLabel, { color: currentPattern.gradient[0] }]}>
              {currentPattern.emoji}  {currentPattern.name}
            </Text>
          </View>

          <Animated.View style={[styles.content, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
            {/* PATTERNS VIEW */}
            {currentView === 'patterns' && (
              <ScrollView style={styles.patternsContainer} showsVerticalScrollIndicator={false}>
                <Text style={styles.sectionTitle}>Select a Pattern</Text>
                {breathingPatterns.map((pattern, index) => (
                  <TouchableOpacity
                    key={pattern.id}
                    style={[
                      styles.patternCard,
                      selectedPattern === index && {
                        borderColor: pattern.gradient[0],
                        borderWidth: 2,
                      },
                    ]}
                    onPress={() => setSelectedPattern(index)}
                    activeOpacity={0.7}
                  >
                    {/* Left gradient accent bar */}
                    <View style={[styles.patternAccentBar, { backgroundColor: pattern.gradient[0] }]} />

                    <View style={styles.patternCardInner}>
                      <View style={styles.patternHeader}>
                        <View style={[styles.patternIconBox, { backgroundColor: pattern.gradient[0] + '18' }]}>
                          <Text style={styles.patternEmoji}>{pattern.emoji}</Text>
                        </View>
                        <View style={styles.patternInfo}>
                          <View style={styles.patternTitleRow}>
                            <Text style={styles.patternName}>{pattern.name}</Text>
                            <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyColor(pattern.difficulty) + '18' }]}>
                              <Text style={[styles.difficultyText, { color: getDifficultyColor(pattern.difficulty) }]}>
                                {pattern.difficulty}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.patternDescription}>{pattern.description}</Text>
                        </View>
                      </View>

                      <View style={styles.patternMetrics}>
                        <View style={styles.metricChip}>
                          <Icon name={getCategoryIcon(pattern.category)} size={12} color={pattern.gradient[0]} />
                          <Text style={[styles.metricText, { color: pattern.gradient[0] }]}>{pattern.category}</Text>
                        </View>
                        <View style={styles.metricChip}>
                          <Icon name="time-outline" size={12} color="#64748B" />
                          <Text style={styles.metricText}>
                            {Math.round(pattern.cycles * (pattern.inhale + pattern.hold + pattern.exhale + (pattern.holdEmpty || 0)))}s
                          </Text>
                        </View>
                        <View style={styles.metricChip}>
                          <Icon name="repeat-outline" size={12} color="#64748B" />
                          <Text style={styles.metricText}>{pattern.cycles} cycles</Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
                {/* Bottom padding for scroll */}
                <View style={{ height: 16 }} />
              </ScrollView>
            )}

            {/* COMPLETED VIEW */}
            {currentView === 'completed' && (
              <View style={styles.completedContainer}>
                <View style={[styles.completedIcon, { backgroundColor: currentPattern.gradient[0] + '18' }]}>
                  <Text style={{ fontSize: 44 }}>{currentPattern.emoji}</Text>
                </View>
                <Text style={styles.completedTitle}>Session Complete! 🎉</Text>
                <Text style={styles.completedSubtitle}>
                  {currentPattern.cycles} cycles · {currentPattern.name}
                </Text>
                <View style={styles.completedStats}>
                  <View style={styles.completedStat}>
                    <View style={[styles.completedStatIcon, { backgroundColor: '#10B98118' }]}>
                      <Icon name="time-outline" size={20} color="#10B981" />
                    </View>
                    <Text style={styles.completedStatValue}>{formatTime(sessionDuration)}</Text>
                    <Text style={styles.completedStatLabel}>Duration</Text>
                  </View>
                  <View style={[styles.completedStatDivider]} />
                  <View style={styles.completedStat}>
                    <View style={[styles.completedStatIcon, { backgroundColor: '#6366F118' }]}>
                      <Icon name="refresh-outline" size={20} color="#6366F1" />
                    </View>
                    <Text style={styles.completedStatValue}>{currentPattern.cycles}</Text>
                    <Text style={styles.completedStatLabel}>Cycles</Text>
                  </View>
                  <View style={[styles.completedStatDivider]} />
                  <View style={styles.completedStat}>
                    <View style={[styles.completedStatIcon, { backgroundColor: '#F59E0B18' }]}>
                      <Icon name="flame-outline" size={20} color="#F59E0B" />
                    </View>
                    <Text style={styles.completedStatValue}>
                      {Math.round(currentPattern.estimatedCalories * (sessionDuration / 60))}
                    </Text>
                    <Text style={styles.completedStatLabel}>Cal</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.shareButton} onPress={shareSession}>
                  <Icon name="share-social-outline" size={17} color="#6366F1" />
                  <Text style={styles.shareButtonText}>Share Result</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* CONTROLS */}
            <View style={[styles.controls, { paddingBottom: insets.bottom + 12 }]}>
              {currentView === 'patterns' && (
                <TouchableOpacity style={styles.startButton} onPress={() => setShowPreStressCheck(true)} activeOpacity={0.8}>
                  <LinearGradient
                    colors={currentPattern.gradient}
                    style={styles.buttonGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  >
                    <Icon name="play-circle-outline" size={22} color="#FFF" style={{ marginRight: 8 }} />
                    <Text style={styles.startButtonText}>Start Practice</Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
              {currentView === 'completed' && (
                <TouchableOpacity
                  style={styles.againButton}
                  onPress={() => {
                    setCurrentView('patterns');
                    setIsCompleted(false);
                    setStressLevelBefore(null);
                    setStressLevelAfter(null);
                    setMoodBefore(null);
                    setMoodAfter(null);
                    setSessionNotes('');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.againButtonText}>Practice Again</Text>
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        </>
      )}

      {/* Pre-session stress check modal */}
      <Modal
        visible={showPreStressCheck}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPreStressCheck(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>How stressed do you feel right now?</Text>
            <Text style={styles.modalSubtitle}>Rate your current stress level (1-10)</Text>
            <View style={styles.stressScale}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => (
                <TouchableOpacity
                  key={level}
                  style={[styles.stressButton, stressLevelBefore === level && styles.selectedStressButton]}
                  onPress={() => setStressLevelBefore(level)}
                >
                  <Text style={[styles.stressButtonText, stressLevelBefore === level && styles.selectedStressButtonText]}>
                    {level}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalButton} onPress={() => setShowPreStressCheck(false)}>
                <Text style={styles.modalButtonText}>Skip</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.primaryModalButton]}
                onPress={() => {
                  setShowPreStressCheck(false);
                  startBreathing();
                }}
              >
                <Text style={styles.primaryModalButtonText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Post-session stress check modal */}
      <Modal
        visible={showPostStressCheck}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPostStressCheck(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>How do you feel now?</Text>
            <Text style={styles.modalSubtitle}>Rate your current stress level (1-10)</Text>
            <View style={styles.stressScale}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => (
                <TouchableOpacity
                  key={level}
                  style={[styles.stressButton, stressLevelAfter === level && styles.selectedStressButton]}
                  onPress={() => setStressLevelAfter(level)}
                >
                  <Text style={[styles.stressButtonText, stressLevelAfter === level && styles.selectedStressButtonText]}>
                    {level}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalButton} onPress={() => setShowPostStressCheck(false)}>
                <Text style={styles.modalButtonText}>Skip</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.primaryModalButton]}
                onPress={() => setShowPostStressCheck(false)}
              >
                <Text style={styles.primaryModalButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  // ── IMMERSIVE EXERCISE (gradient view — stays dark/coloured) ──
  exNav: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  exNavBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exNavTitle: {
    flex: 1,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.7)',
    fontSize: 15,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  exBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  exPhaseLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.65)',
    letterSpacing: 4,
    marginBottom: 12,
  },
  exCountdown: {
    fontSize: 80,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 88,
    marginBottom: 32,
    minHeight: 88,
    textAlign: 'center',
  },
  exOrbContainer: {
    width: 200,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
  },
  exOrbGlow: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  exOrb: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  exCycleText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  exHintText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.45)',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  exControls: {
    alignItems: 'center',
    paddingTop: 8,
  },
  exBeginBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exIconBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exPausedRow: {
    flexDirection: 'row',
    gap: 24,
  },
  exEndLabel: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.4)',
    letterSpacing: 0.5,
  },

  // ── LIGHT HEADER (patterns / completed views) ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 1,
  },
  headerStatsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── ACCENT STRIP below header ──
  accentStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 8,
  },
  accentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  accentLabel: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
  },

  // ── CONTENT AREA ──
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  patternsContainer: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 12,
    marginTop: 4,
  },

  // ── PATTERN CARDS ──
  patternCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  patternAccentBar: {
    width: 4,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
  },
  patternCardInner: {
    flex: 1,
    padding: 14,
  },
  patternHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  patternIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  patternEmoji: {
    fontSize: 22,
  },
  patternInfo: {
    flex: 1,
  },
  patternTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  patternName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginLeft: 8,
  },
  difficultyText: {
    fontSize: 11,
    fontWeight: '700',
  },
  patternDescription: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  patternMetrics: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  metricChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metricText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },

  // ── COMPLETED VIEW ──
  completedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  completedIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  completedTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
    textAlign: 'center',
  },
  completedSubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 32,
  },
  completedStats: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 24,
    paddingHorizontal: 16,
    marginBottom: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
    width: '100%',
  },
  completedStat: {
    flex: 1,
    alignItems: 'center',
  },
  completedStatIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  completedStatDivider: {
    width: 1,
    height: 52,
    backgroundColor: '#E2E8F0',
  },
  completedStatValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  completedStatLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#C7D2FE',
  },
  shareButtonText: {
    color: '#6366F1',
    fontSize: 15,
    fontWeight: '600',
  },

  // ── CTA CONTROLS ──
  controls: {
    paddingTop: 8,
  },
  startButton: {
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  buttonGradient: {
    paddingVertical: 17,
    paddingHorizontal: 32,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  startButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  againButton: {
    backgroundColor: '#6366F1',
    borderRadius: 16,
    paddingVertical: 17,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  againButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // ── MODALS ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    margin: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 24,
  },
  stressScale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  stressButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedStressButton: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  stressButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  selectedStressButtonText: {
    color: '#FFFFFF',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  primaryModalButton: {
    backgroundColor: '#6366F1',
  },
  modalButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#64748B',
  },
  primaryModalButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});


// iOS Specific Styles
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  content: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: IOS_COLORS.text,
    marginBottom: 16,
    fontFamily: 'System',
  },
  patternList: {
    gap: 0,
  },
  exerciseContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  guidanceText: {
    fontSize: 16,
    color: IOS_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginTop: 24,
    marginBottom: 16,
    paddingHorizontal: 20,
    fontFamily: 'System',
  },
  cycleInfo: {
    marginBottom: 32,
  },
  cycleText: {
    fontSize: 14,
    color: IOS_COLORS.textMuted,
    fontFamily: 'System',
  },
  completedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
});

export default BreathingExerciseScreen;