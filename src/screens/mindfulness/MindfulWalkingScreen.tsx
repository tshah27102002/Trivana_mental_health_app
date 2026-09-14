/**
 * MindfulWalkingScreen
 * Timer-based mindful walking exercise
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
import { useNavigation } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/common';
import MindfulnessService from '../../services/MindfulnessService';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import UnifiedDatabaseService from '../../services/UnifiedDatabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserId } from '../../utils/getUserId';
import { useRewards } from '../../contexts/RewardsContext';
import WellnessProbeService from '../../services/WellnessProbeService';
import { useWellnessCard } from '../../contexts/WellnessCardContext';
import { ToastManager } from '../../components/RewardToast';
import PostSessionReflectionModal, { PostSessionReflectionData } from '../../components/mindfulness/PostSessionReflectionModal';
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
    walking: '#3B82F6',
};

interface DurationOption {
    id: string;
    minutes: number;
    label: string;
}

const DURATION_OPTIONS: DurationOption[] = [
    { id: '5min', minutes: 5, label: '5 min' },
    { id: '10min', minutes: 10, label: '10 min' },
    { id: '15min', minutes: 15, label: '15 min' },
    { id: '20min', minutes: 20, label: '20 min' },
];

const WALKING_PROMPTS = [
    'Feel each step as your foot meets the ground.',
    'Notice the movement of your legs and arms.',
    'Breathe naturally and stay present.',
    'Observe your surroundings without judgment.',
    'Feel the air on your skin as you move.',
    'Let your pace be natural and relaxed.',
    'Notice any sounds around you.',
    'Feel gratitude for your ability to walk.',
];

const MindfulWalkingScreen: React.FC = () => {
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const { awardActivity, refreshRewards } = useRewards();
    const { showCard } = useWellnessCard();

    // State
    const [selectedDuration, setSelectedDuration] = useState<DurationOption | null>(null);
    const [isActive, setIsActive] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [timeRemaining, setTimeRemaining] = useState(0);
    const [isCompleted, setIsCompleted] = useState(false);
    const [currentPrompt, setCurrentPrompt] = useState(0);
    const [showReflection, setShowReflection] = useState(false);
    const [sessionDuration, setSessionDuration] = useState(0);
    const sessionIdRef = useRef<string | null>(null);

    // Animation
    const stepAnim = useRef(new Animated.Value(0)).current;
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const promptTimerRef = useRef<NodeJS.Timeout | null>(null);

    // Walking animation
    useEffect(() => {
        if (isActive && !isPaused) {
            const walkCycle = Animated.loop(
                Animated.sequence([
                    Animated.timing(stepAnim, {
                        toValue: 1,
                        duration: 600,
                        useNativeDriver: true,
                    }),
                    Animated.timing(stepAnim, {
                        toValue: 0,
                        duration: 600,
                        useNativeDriver: true,
                    }),
                ])
            );
            walkCycle.start();

            // Rotate prompts every 30 seconds
            promptTimerRef.current = setInterval(() => {
                setCurrentPrompt(prev => (prev + 1) % WALKING_PROMPTS.length);
            }, 30000);

            return () => {
                walkCycle.stop();
                if (promptTimerRef.current) clearInterval(promptTimerRef.current);
            };
        }
    }, [isActive, isPaused, stepAnim]);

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

    const startWalk = useCallback((duration: DurationOption) => {
        setSelectedDuration(duration);
        setTimeRemaining(duration.minutes * 60);
        setIsActive(true);
        setIsPaused(false);
        setIsCompleted(false);
        setCurrentPrompt(0);

        if (Platform.OS !== 'web') {
            Vibration.vibrate(100);
        }
    }, []);

    const pauseWalk = useCallback(() => {
        setIsPaused(true);
        if (timerRef.current) clearInterval(timerRef.current);
    }, []);

    const resumeWalk = useCallback(() => {
        setIsPaused(false);
    }, []);

    const stopWalk = useCallback(() => {
        Alert.alert(
            'End Walk',
            'Are you sure you want to end your mindful walk?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'End',
                    style: 'destructive',
                    onPress: () => {
                        setIsActive(false);
                        setIsPaused(false);
                        setSelectedDuration(null);
                        if (timerRef.current) clearInterval(timerRef.current);
                        if (promptTimerRef.current) clearInterval(promptTimerRef.current);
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
        if (promptTimerRef.current) clearInterval(promptTimerRef.current);

        // Record completion
        if (selectedDuration) {
            const duration = selectedDuration.minutes * 60 - timeRemaining;
            setSessionDuration(duration);
            sessionIdRef.current = await MindfulnessService.markCompleted('mindful_walking', duration);

            // Award rewards (mindfulness type - separate from breathing)
            try {
                const result = await awardActivity(
                    'mindfulness',
                    `mindful_walking_${Date.now()}`,
                    30,
                    50
                );

                if (result) {
                    ToastManager.showReward(
                        'Mindful Walk Complete!',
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
    }, [selectedDuration, timeRemaining, awardActivity, refreshRewards]);

    const handleReflectionSubmit = useCallback(async (data: PostSessionReflectionData) => {
        if (!selectedDuration) return;

        const userId = await getUserId();
        const durationMin = selectedDuration.minutes;
        const sid = sessionIdRef.current || `mindful_walking_${Date.now()}`;

        // Update existing SQLite record with mood data (same ID → INSERT OR REPLACE)
        if (userId) {
            try {
                await UnifiedDatabaseService.saveMindfulnessSession({
                    id: sid,
                    userId,
                    type: 'mindful_walking',
                    durationSeconds: sessionDuration,
                    patternName: 'Mindful Walking',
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
                console.warn('Failed to update walking session with mood:', e);
            }
        }

        // Index to RAG vector store
        try {
            const now = new Date();
            const dateStr = `${now.toLocaleDateString()} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
            const parts = [`Mindful Walking`, `${durationMin}min`, dateStr];
            if (data.moodBefore != null && data.moodAfter != null) {
                parts.push(`mood ${data.moodBefore}→${data.moodAfter}`);
            } else if (data.moodAfter != null) {
                parts.push(`mood after: ${data.moodAfter}/5`);
            }
            if (data.note) parts.push(`note: ${data.note}`);

            await OnDeviceRAGService.addDocument(
                parts.join(', '),
                'meditation',
                `mindful_walking_${sid}`,
                ['mindful_walking', 'mindfulness', 'walking'],
                true,
                userId || undefined
            );
        } catch (ragErr) {
            console.warn('Failed to index walking to RAG:', ragErr);
        }
    }, [selectedDuration, sessionDuration, showCard]);

    const handleReflectionClose = useCallback(() => {
        setShowReflection(false);
    }, []);

    const translateY = stepAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -10],
    });

    const renderDurationSelection = () => (
        <View style={styles.durationSelection}>
            <Text style={styles.selectTitle}>Choose Duration</Text>
            <View style={styles.durationGrid}>
                {DURATION_OPTIONS.map(option => (
                    <TouchableOpacity
                        key={option.id}
                        style={styles.durationCard}
                        onPress={() => startWalk(option)}
                        activeOpacity={0.8}
                    >
                        <LinearGradient
                            colors={['#3B82F6', '#2563EB']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.durationCardGradient}
                        >
                            <Icon name="walk" size={28} color="rgba(255,255,255,0.8)" />
                            <Text style={styles.durationValue}>{option.minutes}</Text>
                            <Text style={styles.durationUnit}>minutes</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                ))}
            </View>

            <View style={styles.tipsCard}>
                <Icon name="bulb" size={20} color="#F59E0B" />
                <Text style={styles.tipsText}>
                    Find a quiet place to walk. Focus on each step and your surroundings.
                </Text>
            </View>
        </View>
    );

    const renderActiveWalk = () => (
        <View style={styles.activeWalk}>
            {/* Walking Icon Animation */}
            <Animated.View
                style={[
                    styles.walkingIconContainer,
                    { transform: [{ translateY }] },
                ]}
            >
                <LinearGradient
                    colors={['rgba(59, 130, 246, 0.15)', 'rgba(37, 99, 235, 0.1)']}
                    style={styles.walkingIconGradient}
                >
                    <Icon name="walk" size={64} color="#3B82F6" />
                </LinearGradient>
            </Animated.View>

            {/* Timer */}
            <Text style={styles.timerText}>{formatTime(timeRemaining)}</Text>
            <Text style={styles.timerLabel}>
                {isPaused ? 'Paused' : 'Time Remaining'}
            </Text>

            {/* Prompt */}
            <View style={styles.promptCard}>
                <Text style={styles.promptText}>{WALKING_PROMPTS[currentPrompt]}</Text>
            </View>

            {/* Controls */}
            <View style={styles.controls}>
                <TouchableOpacity style={styles.stopButton} onPress={stopWalk}>
                    <Icon name="stop" size={24} color="#EF4444" />
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.mainButton}
                    onPress={isPaused ? resumeWalk : pauseWalk}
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
                    <Icon name="footsteps" size={48} color="#FFFFFF" />
                </LinearGradient>
            </View>

            <Text style={styles.completedTitle}>Great Walk!</Text>
            <Text style={styles.completedSubtitle}>
                You completed your mindful walking session
            </Text>

            <TouchableOpacity
                style={styles.doneButton}
                onPress={() => navigation.goBack()}
            >
                <LinearGradient
                    colors={['#3B82F6', '#2563EB']}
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

    const accentColor = IOS_COLORS.walking;

    const renderIOSDurationSelection = () => (
        <ScrollView
            style={iosStyles.scrollView}
            contentContainerStyle={iosStyles.scrollContent}
            showsVerticalScrollIndicator={false}
        >
            <Text style={iosStyles.sectionTitle}>Choose Duration</Text>
            <View style={iosStyles.durationList}>
                {DURATION_OPTIONS.map(option => (
                    <IOSSessionCard
                        key={option.id}
                        id={option.id}
                        title={`${option.minutes} Minutes`}
                        description={`${option.minutes} minute mindful walk`}
                        duration={option.label}
                        icon="walk-outline"
                        iconColor={accentColor}
                        iconBgColor="#DBEAFE"
                        onPress={() => startWalk(option)}
                    />
                ))}
            </View>

            <View style={iosStyles.tipsCard}>
                <Icon name="bulb-outline" size={20} color="#F59E0B" />
                <Text style={iosStyles.tipsText}>
                    Find a quiet place to walk. Focus on each step and your surroundings.
                </Text>
            </View>
        </ScrollView>
    );

    const renderIOSActiveWalk = () => {
        const totalDuration = selectedDuration ? selectedDuration.minutes * 60 : 0;
        const progress = totalDuration > 0 ? 1 - (timeRemaining / totalDuration) : 0;

        return (
            <View style={iosStyles.activeContainer}>
                {/* Timer Circle */}
                <IOSTimerCircle
                    size={280}
                    progress={progress}
                    duration={timeRemaining}
                    phase={isPaused ? 'idle' : 'inhale'}
                    phaseText={isPaused ? 'Paused' : 'Walking'}
                    accentColor={accentColor}
                    breathingScale={stepAnim}
                    showBreathingAnimation={!isPaused}
                />

                {/* Prompt */}
                <View style={iosStyles.promptCard}>
                    <Text style={iosStyles.promptText}>{WALKING_PROMPTS[currentPrompt]}</Text>
                </View>

                {/* Controls */}
                <IOSControlButtons
                    isPlaying={isActive}
                    isPaused={isPaused}
                    onPlayPause={isPaused ? resumeWalk : pauseWalk}
                    onStop={stopWalk}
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
                title="Great Walk!"
                message="You completed your mindful walking session"
                stats={[
                    { icon: 'time-outline', label: 'Duration', value: formatTime(sessionDuration), color: accentColor },
                    { icon: 'footsteps-outline', label: 'Status', value: 'Complete', color: '#10B981' },
                ]}
                accentColor={accentColor}
                onDone={() => navigation.goBack()}
                showShare={false}
                showRepeat={true}
                onRepeat={() => {
                    setIsCompleted(false);
                    setSelectedDuration(null);
                }}
            />
        </View>
    );

    const renderIOSContent = () => (
        <View style={iosStyles.container}>
            {/* iOS Header */}
            <IOSMindfulnessHeader
                title="Mindful Walking"
                subtitle="Walking meditation"
                accentColor={accentColor}
                onBackPress={() => {
                    if (isActive) {
                        stopWalk();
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
                        ? renderIOSActiveWalk()
                        : renderIOSDurationSelection()}
            </View>

            {/* Post-Session Reflection Modal */}
            <PostSessionReflectionModal
                visible={showReflection}
                onClose={handleReflectionClose}
                onSubmit={handleReflectionSubmit}
                sessionType="mindful_walking"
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
                    colors={['#3B82F6', '#2563EB']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.headerGradient}
                >
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => {
                            if (isActive) {
                                stopWalk();
                            } else {
                                navigation.goBack();
                            }
                        }}
                    >
                        <Icon name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    <View style={styles.headerContent}>
                        <Icon name="walk" size={32} color="#FFFFFF" style={styles.headerIcon} />
                        <Text style={styles.headerTitle}>Mindful Walking</Text>
                        <Text style={styles.headerSubtitle}>Walking meditation</Text>
                    </View>
                </LinearGradient>
            </View>

            {/* Content */}
            <View style={styles.content}>
                {isCompleted
                    ? renderCompleted()
                    : isActive
                        ? renderActiveWalk()
                        : renderDurationSelection()}
            </View>

            {/* Post-Session Reflection Modal */}
            <PostSessionReflectionModal
                visible={showReflection}
                onClose={handleReflectionClose}
                onSubmit={handleReflectionSubmit}
                sessionType="mindful_walking"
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
    durationSelection: {
        flex: 1,
    },
    selectTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: 20,
        textAlign: 'center',
    },
    durationGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        justifyContent: 'center',
    },
    durationCard: {
        width: (SCREEN_WIDTH - 60) / 2,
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
    durationCardGradient: {
        padding: 24,
        alignItems: 'center',
    },
    durationValue: {
        fontSize: 36,
        fontWeight: '800',
        color: '#FFFFFF',
        marginTop: 8,
    },
    durationUnit: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.8)',
        marginTop: 2,
    },
    tipsCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FEF3C7',
        padding: 16,
        borderRadius: 12,
        marginTop: 24,
        gap: 12,
    },
    tipsText: {
        flex: 1,
        fontSize: 14,
        color: '#92400E',
        lineHeight: 20,
    },
    activeWalk: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    walkingIconContainer: {
        marginBottom: 24,
    },
    walkingIconGradient: {
        width: 140,
        height: 140,
        borderRadius: 70,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: 'rgba(59, 130, 246, 0.2)',
    },
    timerText: {
        fontSize: 56,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: 4,
    },
    timerLabel: {
        fontSize: 16,
        color: '#6B7280',
        fontWeight: '500',
        marginBottom: 32,
    },
    promptCard: {
        backgroundColor: 'rgba(59, 130, 246, 0.08)',
        paddingHorizontal: 24,
        paddingVertical: 16,
        borderRadius: 16,
        marginBottom: 40,
        maxWidth: SCREEN_WIDTH - 60,
    },
    promptText: {
        fontSize: 16,
        color: '#3B82F6',
        textAlign: 'center',
        lineHeight: 24,
        fontWeight: '500',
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
    durationList: {
        gap: 0,
    },
    tipsCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FEF3C7',
        padding: 16,
        borderRadius: 16,
        marginTop: 20,
        gap: 12,
    },
    tipsText: {
        flex: 1,
        fontSize: 14,
        color: '#92400E',
        lineHeight: 20,
        fontFamily: 'System',
    },
    activeContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
    promptCard: {
        backgroundColor: 'rgba(59, 130, 246, 0.08)',
        paddingHorizontal: 24,
        paddingVertical: 16,
        borderRadius: 16,
        marginTop: 24,
        marginBottom: 40,
        maxWidth: SCREEN_WIDTH - 60,
    },
    promptText: {
        fontSize: 16,
        color: '#3B82F6',
        textAlign: 'center',
        lineHeight: 24,
        fontWeight: '500',
        fontFamily: 'System',
    },
    completedContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
    },
});

export default MindfulWalkingScreen;

