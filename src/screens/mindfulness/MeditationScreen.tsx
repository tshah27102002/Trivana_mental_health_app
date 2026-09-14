/**
 * MeditationScreen
 * Timer-based meditation and body scan player
 * Platform-specific designs: iOS (clean) vs Android (gradients)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Dimensions,
    Animated,
    Vibration,
    Platform,
    Alert,
    ScrollView,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/common';
import MindfulnessService, { MindfulnessActivityType } from '../../services/MindfulnessService';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import UnifiedDatabaseService from '../../services/UnifiedDatabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserId } from '../../utils/getUserId';
import { useRewards } from '../../contexts/RewardsContext';
import WellnessProbeService from '../../services/WellnessProbeService';
import { useWellnessCard } from '../../contexts/WellnessCardContext';
import { ToastManager } from '../../components/RewardToast';
import PostSessionReflectionModal, { PostSessionReflectionData } from '../../components/mindfulness/PostSessionReflectionModal';
import type { MindfulnessStackParamList } from '../../navigation/MindfulnessStackNavigator';
import RAGIndexManager from '../../services/RAGIndexManager';

// iOS Components
import {
    IOSMindfulnessHeader,
    IOSSessionCard,
    IOSTimerCircle,
    IOSControlButtons,
    IOSCompletionCard,
} from '../../components/mindfulness/ios';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

// iOS Colors
const IOS_COLORS = {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    primary: '#6366F1',
    meditation: '#8B5CF6',
    bodyScan: '#F59E0B',
};

type MeditationRouteProp = RouteProp<MindfulnessStackParamList, 'Meditation'>;

interface SessionOption {
    id: string;
    title: string;
    duration: number; // seconds
    description: string;
}

const MEDITATION_SESSIONS: SessionOption[] = [
    { id: 'quick', title: 'Quick Calm', duration: 120, description: '2 minute mindfulness' },
    { id: 'standard', title: 'Daily Practice', duration: 300, description: '5 minute meditation' },
    { id: 'deep', title: 'Deep Focus', duration: 600, description: '10 minute session' },
];

const BODY_SCAN_SESSIONS: SessionOption[] = [
    { id: 'quick', title: 'Quick Scan', duration: 180, description: '3 minute awareness' },
    { id: 'standard', title: 'Full Body', duration: 300, description: '5 minute scan' },
    { id: 'deep', title: 'Deep Relaxation', duration: 600, description: '10 minute practice' },
];

const MeditationScreen: React.FC = () => {
    const navigation = useNavigation();
    const route = useRoute<MeditationRouteProp>();
    const insets = useSafeAreaInsets();
    const { awardActivity, refreshRewards } = useRewards();
    const { showCard } = useWellnessCard();

    const mode = route.params?.mode || 'meditation';
    const isMeditation = mode === 'meditation';
    const activityType: MindfulnessActivityType = isMeditation ? 'meditation' : 'body_scan';

    const sessions = isMeditation ? MEDITATION_SESSIONS : BODY_SCAN_SESSIONS;

    // State
    const [selectedSession, setSelectedSession] = useState<SessionOption | null>(null);
    const [isActive, setIsActive] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [timeRemaining, setTimeRemaining] = useState(0);
    const [isCompleted, setIsCompleted] = useState(false);
    const [sessionStartTime, setSessionStartTime] = useState<Date | null>(null);
    const [showReflection, setShowReflection] = useState(false);
    const [sessionDuration, setSessionDuration] = useState(0);
    const sessionIdRef = useRef<string | null>(null);

    // Animation
    const breathAnim = useRef(new Animated.Value(1)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const breathAnimRef = useRef<Animated.CompositeAnimation | null>(null);

    // Breathing animation loop
    useEffect(() => {
        if (isActive && !isPaused) {
            const breathCycle = Animated.sequence([
                Animated.timing(breathAnim, {
                    toValue: 1.15,
                    duration: 4000,
                    useNativeDriver: true,
                }),
                Animated.timing(breathAnim, {
                    toValue: 1,
                    duration: 4000,
                    useNativeDriver: true,
                }),
            ]);

            breathAnimRef.current = Animated.loop(breathCycle);
            breathAnimRef.current.start();

            return () => {
                breathAnimRef.current?.stop();
            };
        } else {
            breathAnim.setValue(1);
        }
    }, [isActive, isPaused, breathAnim]);

    // Timer logic
    useEffect(() => {
        if (isActive && !isPaused && timeRemaining > 0) {
            timerRef.current = setInterval(() => {
                setTimeRemaining(prev => {
                    if (prev <= 1) {
                        completeSession();
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);

            return () => {
                if (timerRef.current) clearInterval(timerRef.current);
            };
        }
    }, [isActive, isPaused, timeRemaining]);

    const formatTime = (seconds: number): string => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const startSession = useCallback((session: SessionOption) => {
        setSelectedSession(session);
        setTimeRemaining(session.duration);
        setSessionStartTime(new Date());
        setIsActive(true);
        setIsPaused(false);
        setIsCompleted(false);

        if (Platform.OS !== 'web') {
            Vibration.vibrate(100);
        }
    }, []);

    const pauseSession = useCallback(() => {
        setIsPaused(true);
        if (timerRef.current) clearInterval(timerRef.current);
    }, []);

    const resumeSession = useCallback(() => {
        setIsPaused(false);
    }, []);

    const stopSession = useCallback(() => {
        Alert.alert(
            'End Session',
            'Are you sure you want to end this session?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'End',
                    style: 'destructive',
                    onPress: () => {
                        setIsActive(false);
                        setIsPaused(false);
                        setSelectedSession(null);
                        if (timerRef.current) clearInterval(timerRef.current);
                    },
                },
            ]
        );
    }, []);

    const completeSession = useCallback(async () => {
        setIsActive(false);
        setIsPaused(false);
        setIsCompleted(true);

        if (timerRef.current) clearInterval(timerRef.current);

        // Record completion
        if (selectedSession) {
            const duration = selectedSession.duration - timeRemaining;
            setSessionDuration(duration);
            sessionIdRef.current = await MindfulnessService.markCompleted(activityType, duration);

            // Award rewards (mindfulness type - separate from breathing)
            try {
                const result = await awardActivity(
                    'mindfulness',
                    `${activityType}_${Date.now()}`,
                    25,
                    40
                );

                if (result) {
                    ToastManager.showReward(
                        `${isMeditation ? 'Meditation' : 'Body Scan'} Complete!`,
                        `+${result.gemsEarned} gems, +${result.xpEarned} XP`,
                        result.gemsEarned || 0,
                        result.xpEarned || 0
                    );
                }

                await refreshRewards();
            } catch (error: any) {
                console.error('Failed to award reward:', error);
            }
        }

        if (Platform.OS !== 'web') {
            Vibration.vibrate([100, 50, 100]);
        }

        // Show reflection modal after brief delay
        setTimeout(() => {
            setShowReflection(true);
        }, 500);
    }, [selectedSession, timeRemaining, activityType, isMeditation, awardActivity, refreshRewards]);

    const handleReflectionSubmit = useCallback(async (data: PostSessionReflectionData) => {
        if (!selectedSession) return;

        const userId = await getUserId();
        const durationMin = Math.round(sessionDuration / 60);
        const exerciseName = selectedSession.title;
        const sid = sessionIdRef.current || `${activityType}_${Date.now()}`;

        // Update existing SQLite record with mood + pattern data (same ID → INSERT OR REPLACE)
        if (userId) {
            try {
                await UnifiedDatabaseService.saveMindfulnessSession({
                    id: sid,
                    userId,
                    type: activityType,
                    durationSeconds: sessionDuration,
                    patternName: exerciseName,
                    moodBefore: data.moodBefore,
                    moodAfter: data.moodAfter,
                    notes: data.note,
                    completedAt: Date.now(),
                });
                RAGIndexManager.queueRebuild(userId);
                setTimeout(() => {
                    WellnessProbeService.checkAndRecommend(userId, 'mindfulness', showCard);
                }, 3000);
            } catch (e) {
                console.warn('Failed to update mindfulness session with mood:', e);
            }
        }

        // Index to RAG vector store
        try {
            const now = new Date();
            const dateStr = `${now.toLocaleDateString()} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
            const parts = [`${exerciseName} ${activityType === 'body_scan' ? 'body scan' : 'meditation'}`, `${durationMin}min`, dateStr];
            if (data.moodBefore != null && data.moodAfter != null) {
                parts.push(`mood ${data.moodBefore}→${data.moodAfter}`);
            } else if (data.moodAfter != null) {
                parts.push(`mood after: ${data.moodAfter}/5`);
            }
            if (data.note) parts.push(`note: ${data.note}`);

            await OnDeviceRAGService.addDocument(
                parts.join(', '),
                'meditation',
                `${activityType}_${sid}`,
                [activityType, 'mindfulness', exerciseName.toLowerCase()],
                true,
                userId || undefined
            );
        } catch (ragErr) {
            console.warn('Failed to index meditation to RAG:', ragErr);
        }
    }, [selectedSession, sessionDuration, activityType, showCard]);

    const handleReflectionClose = useCallback(() => {
        setShowReflection(false);
    }, []);

    const renderSessionSelection = () => (
        <View style={styles.sessionSelection}>
            <Text style={styles.selectTitle}>Choose Duration</Text>
            <View style={styles.sessionOptions}>
                {sessions.map(session => (
                    <TouchableOpacity
                        key={session.id}
                        style={styles.sessionCard}
                        onPress={() => startSession(session)}
                        activeOpacity={0.8}
                    >
                        <LinearGradient
                            colors={isMeditation ? ['#8B5CF6', '#7C3AED'] : ['#F59E0B', '#D97706']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.sessionCardGradient}
                        >
                            <Text style={styles.sessionDuration}>{formatTime(session.duration)}</Text>
                            <Text style={styles.sessionTitle}>{session.title}</Text>
                            <Text style={styles.sessionDescription}>{session.description}</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );

    const renderActiveSession = () => (
        <View style={styles.activeSession}>
            {/* Timer Circle */}
            <Animated.View
                style={[
                    styles.timerCircle,
                    { transform: [{ scale: breathAnim }] },
                ]}
            >
                <LinearGradient
                    colors={isMeditation
                        ? ['rgba(139, 92, 246, 0.2)', 'rgba(124, 58, 237, 0.1)']
                        : ['rgba(245, 158, 11, 0.2)', 'rgba(217, 119, 6, 0.1)']
                    }
                    style={styles.timerCircleGradient}
                >
                    <View style={styles.timerInner}>
                        <Text style={styles.timerText}>{formatTime(timeRemaining)}</Text>
                        <Text style={styles.timerLabel}>
                            {isPaused ? 'Paused' : isMeditation ? 'Breathe' : 'Feel'}
                        </Text>
                    </View>
                </LinearGradient>
            </Animated.View>

            {/* Guidance Text */}
            <Text style={styles.guidanceText}>
                {isPaused
                    ? 'Take a moment, then continue when ready'
                    : isMeditation
                        ? 'Focus on your breath. Let thoughts pass like clouds.'
                        : 'Scan your body from head to toe. Notice any sensations.'}
            </Text>

            {/* Controls */}
            <View style={styles.controls}>
                <TouchableOpacity style={styles.stopButton} onPress={stopSession}>
                    <Icon name="stop" size={24} color="#EF4444" />
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.mainButton, isPaused && styles.mainButtonResume]}
                    onPress={isPaused ? resumeSession : pauseSession}
                >
                    <LinearGradient
                        colors={isPaused ? ['#10B981', '#059669'] : ['#6B7280', '#4B5563']}
                        style={styles.mainButtonGradient}
                    >
                        <Icon name={isPaused ? 'play' : 'pause'} size={32} color="#FFFFFF" />
                    </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity style={styles.skipButton} onPress={completeSession}>
                    <Icon name="checkmark" size={24} color="#10B981" />
                </TouchableOpacity>
            </View>
        </View>
    );

    const renderCompleted = () => (
        <View style={styles.completedContainer}>
            <View style={styles.completedIcon}>
                <LinearGradient
                    colors={['#10B981', '#059669']}
                    style={styles.completedIconGradient}
                >
                    <Icon name="checkmark" size={48} color="#FFFFFF" />
                </LinearGradient>
            </View>

            <Text style={styles.completedTitle}>Well Done!</Text>
            <Text style={styles.completedSubtitle}>
                You completed your {isMeditation ? 'meditation' : 'body scan'} session
            </Text>

            <TouchableOpacity
                style={styles.doneButton}
                onPress={() => navigation.goBack()}
            >
                <LinearGradient
                    colors={['#6366F1', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.doneButtonGradient}
                >
                    <Text style={styles.doneButtonText}>Done</Text>
                </LinearGradient>
            </TouchableOpacity>
        </View>
    );

    // ========================================================================
    // iOS RENDER FUNCTIONS
    // ========================================================================

    const accentColor = isMeditation ? IOS_COLORS.meditation : IOS_COLORS.bodyScan;

    const renderIOSSessionSelection = () => (
        <ScrollView
            style={iosStyles.scrollView}
            contentContainerStyle={iosStyles.scrollContent}
            showsVerticalScrollIndicator={false}
        >
            <Text style={iosStyles.sectionTitle}>Choose Duration</Text>
            <View style={iosStyles.sessionList}>
                {sessions.map(session => (
                    <IOSSessionCard
                        key={session.id}
                        id={session.id}
                        title={session.title}
                        description={session.description}
                        duration={formatTime(session.duration)}
                        icon={isMeditation ? 'sunny-outline' : 'body-outline'}
                        iconColor={accentColor}
                        iconBgColor={isMeditation ? '#EDE9FE' : '#FEF3C7'}
                        onPress={() => startSession(session)}
                    />
                ))}
            </View>
        </ScrollView>
    );

    const renderIOSActiveSession = () => {
        const totalDuration = selectedSession?.duration || 0;
        const progress = totalDuration > 0 ? 1 - (timeRemaining / totalDuration) : 0;

        return (
            <View style={iosStyles.activeContainer}>
                {/* Timer Circle */}
                <IOSTimerCircle
                    size={280}
                    progress={progress}
                    duration={timeRemaining}
                    phase={isPaused ? 'idle' : 'inhale'}
                    phaseText={isPaused ? 'Paused' : isMeditation ? 'Breathe' : 'Feel'}
                    accentColor={accentColor}
                    breathingScale={breathAnim}
                    showBreathingAnimation={!isPaused}
                />

                {/* Guidance */}
                <Text style={iosStyles.guidanceText}>
                    {isPaused
                        ? 'Take a moment, then continue when ready'
                        : isMeditation
                            ? 'Focus on your breath. Let thoughts pass like clouds.'
                            : 'Scan your body from head to toe. Notice any sensations.'}
                </Text>

                {/* Controls */}
                <IOSControlButtons
                    isPlaying={isActive}
                    isPaused={isPaused}
                    onPlayPause={isPaused ? resumeSession : pauseSession}
                    onStop={stopSession}
                    accentColor={accentColor}
                    showStop={true}
                    size="large"
                />
            </View>
        );
    };

    const renderIOSCompleted = () => (
        <View style={iosStyles.completedContainer}>
            <IOSCompletionCard
                title="Well Done!"
                message={`You completed your ${isMeditation ? 'meditation' : 'body scan'} session`}
                stats={[
                    { icon: 'time-outline', label: 'Duration', value: formatTime(sessionDuration), color: accentColor },
                    { icon: 'checkmark-circle', label: 'Completed', value: '100%', color: '#10B981' },
                ]}
                accentColor={accentColor}
                onDone={() => navigation.goBack()}
                showShare={false}
                showRepeat={true}
                onRepeat={() => {
                    setIsCompleted(false);
                    setSelectedSession(null);
                }}
            />
        </View>
    );

    const renderIOSContent = () => (
        <View style={iosStyles.container}>
            {/* iOS Header */}
            <IOSMindfulnessHeader
                title={isMeditation ? 'Meditation' : 'Body Scan'}
                subtitle={isMeditation ? 'Calm your mind' : 'Awareness practice'}
                accentColor={accentColor}
                onBackPress={() => {
                    if (isActive) {
                        stopSession();
                    } else {
                        navigation.goBack();
                    }
                }}
            />

            {/* Content */}
            <View style={iosStyles.content}>
                {isCompleted
                    ? renderIOSCompleted()
                    : isActive
                        ? renderIOSActiveSession()
                        : renderIOSSessionSelection()}
            </View>

            {/* Post-Session Reflection Modal */}
            <PostSessionReflectionModal
                visible={showReflection}
                onClose={handleReflectionClose}
                onSubmit={handleReflectionSubmit}
                sessionType={activityType}
                sessionDuration={sessionDuration}
            />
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
        <SafeScreen
            backgroundColor="#F8FAFC"
            statusBarStyle="light-content"
            excludeBottom={true}
            edges={['top']}
        >
            {/* Header */}
            <View style={styles.headerContainer}>
                <LinearGradient
                    colors={isMeditation ? ['#8B5CF6', '#7C3AED'] : ['#F59E0B', '#D97706']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.headerGradient}
                >
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => {
                            if (isActive) {
                                stopSession();
                            } else {
                                navigation.goBack();
                            }
                        }}
                    >
                        <Icon name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    <View style={styles.headerContent}>
                        <Icon
                            name={isMeditation ? 'sunny' : 'body'}
                            size={32}
                            color="#FFFFFF"
                            style={styles.headerIcon}
                        />
                        <Text style={styles.headerTitle}>
                            {isMeditation ? 'Meditation' : 'Body Scan'}
                        </Text>
                        <Text style={styles.headerSubtitle}>
                            {isMeditation ? 'Calm your mind' : 'Awareness practice'}
                        </Text>
                    </View>
                </LinearGradient>
            </View>

            {/* Content */}
            <View style={styles.content}>
                {isCompleted
                    ? renderCompleted()
                    : isActive
                        ? renderActiveSession()
                        : renderSessionSelection()}
            </View>

            {/* Post-Session Reflection Modal */}
            <PostSessionReflectionModal
                visible={showReflection}
                onClose={handleReflectionClose}
                onSubmit={handleReflectionSubmit}
                sessionType={activityType}
                sessionDuration={sessionDuration}
            />
        </SafeScreen>
    );
};

const styles = StyleSheet.create({
    headerContainer: {
        overflow: 'hidden',
    },
    headerGradient: {
        paddingTop: 20,
        paddingBottom: 30,
        paddingHorizontal: 20,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    headerContent: {
        alignItems: 'center',
    },
    headerIcon: {
        marginBottom: 8,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 4,
    },
    headerSubtitle: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.8)',
    },
    content: {
        flex: 1,
        padding: 20,
    },
    sessionSelection: {
        flex: 1,
    },
    selectTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: 20,
        textAlign: 'center',
    },
    sessionOptions: {
        gap: 16,
    },
    sessionCard: {
        borderRadius: 16,
        overflow: 'hidden',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 8,
            },
            android: {
                elevation: 4,
            },
        }),
    },
    sessionCardGradient: {
        padding: 20,
        alignItems: 'center',
    },
    sessionDuration: {
        fontSize: 32,
        fontWeight: '800',
        color: '#FFFFFF',
        marginBottom: 4,
    },
    sessionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#FFFFFF',
        marginBottom: 4,
    },
    sessionDescription: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.8)',
    },
    activeSession: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    timerCircle: {
        marginBottom: 40,
    },
    timerCircleGradient: {
        width: SCREEN_WIDTH * 0.65,
        height: SCREEN_WIDTH * 0.65,
        borderRadius: SCREEN_WIDTH * 0.325,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: 'rgba(139, 92, 246, 0.3)',
    },
    timerInner: {
        alignItems: 'center',
    },
    timerText: {
        fontSize: 56,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: 8,
    },
    timerLabel: {
        fontSize: 18,
        color: '#6B7280',
        fontWeight: '500',
    },
    guidanceText: {
        fontSize: 16,
        color: '#6B7280',
        textAlign: 'center',
        lineHeight: 24,
        marginBottom: 40,
        paddingHorizontal: 20,
    },
    controls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 24,
    },
    stopButton: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#FEE2E2',
        alignItems: 'center',
        justifyContent: 'center',
    },
    mainButton: {
        width: 80,
        height: 80,
        borderRadius: 40,
        overflow: 'hidden',
    },
    mainButtonResume: {},
    mainButtonGradient: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    skipButton: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#D1FAE5',
        alignItems: 'center',
        justifyContent: 'center',
    },
    completedContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    completedIcon: {
        marginBottom: 24,
    },
    completedIconGradient: {
        width: 100,
        height: 100,
        borderRadius: 50,
        alignItems: 'center',
        justifyContent: 'center',
    },
    completedTitle: {
        fontSize: 28,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: 8,
    },
    completedSubtitle: {
        fontSize: 16,
        color: '#6B7280',
        textAlign: 'center',
        marginBottom: 40,
    },
    doneButton: {
        borderRadius: 16,
        overflow: 'hidden',
    },
    doneButtonGradient: {
        paddingHorizontal: 48,
        paddingVertical: 16,
    },
    doneButtonText: {
        fontSize: 18,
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
    sessionList: {
        gap: 0,
    },
    activeContainer: {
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
        marginTop: 32,
        marginBottom: 40,
        paddingHorizontal: 20,
        fontFamily: 'System',
    },
    completedContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
});

export default MeditationScreen;

