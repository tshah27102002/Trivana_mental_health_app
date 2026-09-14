/**
 * MindfulnessHomeScreen
 * Hub screen for all mindfulness activities
 * Platform-specific designs: iOS (clean cards) vs Android (gradients)
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Platform,
    RefreshControl,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeScreen } from '../../components/common';
import MindfulnessService, { MindfulnessStats, MindfulnessActivityType } from '../../services/MindfulnessService';
import type { MindfulnessStackParamList } from '../../navigation/MindfulnessStackNavigator';

type NavigationProp = NativeStackNavigationProp<MindfulnessStackParamList>;

// ============================================================================
// THEME CONSTANTS
// ============================================================================

const COLORS = {
    primary: '#6366F1',
    primaryLight: '#818CF8',
    secondary: '#8B5CF6',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
    success: '#10B981',
    successLight: '#D1FAE5',

    // iOS pastel backgrounds
    breathingBg: '#D1FAE5',
    meditationBg: '#EDE9FE',
    bodyScanBg: '#FEF3C7',
    walkingBg: '#DBEAFE',

    // Icon colors
    breathingIcon: '#10B981',
    meditationIcon: '#8B5CF6',
    bodyScanIcon: '#F59E0B',
    walkingIcon: '#3B82F6',
};

interface ActivityCard {
    id: MindfulnessActivityType;
    title: string;
    subtitle: string;
    icon: string;
    gradient: string[];
    duration: string;
    screen: keyof MindfulnessStackParamList;
    params?: any;
    // iOS-specific colors
    iosBgColor: string;
    iosIconColor: string;
}

const MOTIVATIONAL_QUOTES = [
    { text: 'Breathe in peace, breathe out stress.', author: 'Unknown' },
    { text: 'The present moment is filled with joy and happiness.', author: 'Thich Nhat Hanh' },
    { text: 'Almost everything works again if you unplug it for a while.', author: 'Anne Lamott' },
    { text: 'In the midst of movement, find stillness.', author: 'Bruce Lee' },
    { text: 'Be where you are, not where you think you should be.', author: 'Unknown' },
];

const MindfulnessHomeScreen: React.FC = () => {
    const navigation = useNavigation<NavigationProp>();
    const insets = useSafeAreaInsets();

    const [stats, setStats] = useState<MindfulnessStats | null>(null);
    const [todayCompleted, setTodayCompleted] = useState<MindfulnessActivityType[]>([]);
    const [refreshing, setRefreshing] = useState(false);
    const [quote] = useState(() => MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)]);

    const loadData = useCallback(async () => {
        try {
            const [statsData, todayStatus] = await Promise.all([
                MindfulnessService.getStats(),
                MindfulnessService.getTodayStatus(),
            ]);
            setStats(statsData);
            setTodayCompleted(todayStatus.completedTypes);
        } catch (error) {
            console.error('Failed to load mindfulness data:', error);
        }
    }, []);

    useEffect(() => {
        loadData();
        const unsubscribe = MindfulnessService.subscribe(loadData);
        return unsubscribe;
    }, [loadData]);

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [loadData])
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadData();
        setRefreshing(false);
    }, [loadData]);

    const activityCards: ActivityCard[] = [
        {
            id: 'breathing',
            title: 'Breathing',
            subtitle: 'Guided breathing exercises',
            icon: 'leaf',
            gradient: ['#10B981', '#059669'],
            duration: '2-10 min',
            screen: 'BreathingExercise',
            iosBgColor: COLORS.breathingBg,
            iosIconColor: COLORS.breathingIcon,
        },
        {
            id: 'meditation',
            title: 'Meditation',
            subtitle: 'Guided audio sessions',
            icon: 'headset',
            gradient: ['#8B5CF6', '#7C3AED'],
            duration: '4–45 min',
            screen: 'GuidedMeditation',
            iosBgColor: COLORS.meditationBg,
            iosIconColor: COLORS.meditationIcon,
        },
        {
            id: 'body_scan',
            title: 'Body Scan',
            subtitle: 'Awareness exercise',
            icon: 'body',
            gradient: ['#F59E0B', '#D97706'],
            duration: '3-5 min',
            screen: 'Meditation',
            params: { mode: 'body_scan' },
            iosBgColor: COLORS.bodyScanBg,
            iosIconColor: COLORS.bodyScanIcon,
        },
        {
            id: 'mindful_walking',
            title: 'Mindful Walking',
            subtitle: 'Walking meditation',
            icon: 'walk',
            gradient: ['#3B82F6', '#2563EB'],
            duration: '5-15 min',
            screen: 'MindfulWalking',
            iosBgColor: COLORS.walkingBg,
            iosIconColor: COLORS.walkingIcon,
        },
    ];

    // ============================================================================
    // iOS ACTIVITY CARD RENDER
    // ============================================================================
    const renderIOSActivityCard = (card: ActivityCard) => {
        const isCompleted = todayCompleted.includes(card.id);

        return (
            <TouchableOpacity
                key={card.id}
                style={styles.iosActivityCard}
                onPress={() => navigation.navigate(card.screen, card.params)}
                activeOpacity={0.7}
            >
                <View style={[
                    styles.iosActivityIcon,
                    { backgroundColor: isCompleted ? COLORS.successLight : card.iosBgColor }
                ]}>
                    <Icon
                        name={isCompleted ? 'checkmark-circle' : card.icon}
                        size={26}
                        color={isCompleted ? COLORS.success : card.iosIconColor}
                    />
                </View>
                <View style={styles.iosActivityContent}>
                    <Text style={styles.iosActivityTitle}>{card.title}</Text>
                    <Text style={styles.iosActivitySubtitle}>{card.subtitle}</Text>
                </View>
                <View style={styles.iosActivityMeta}>
                    <Text style={styles.iosActivityDuration}>{card.duration}</Text>
                    <Icon name="chevron-forward" size={18} color={COLORS.textMuted} />
                </View>
                {isCompleted && (
                    <View style={styles.iosCompletedBadge}>
                        <Text style={styles.iosCompletedText}>Done</Text>
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    // ============================================================================
    // ANDROID ACTIVITY CARD RENDER (Original)
    // ============================================================================
    const renderAndroidActivityCard = (card: ActivityCard) => {
        const isCompleted = todayCompleted.includes(card.id);

        return (
            <TouchableOpacity
                key={card.id}
                style={styles.activityCard}
                onPress={() => navigation.navigate(card.screen, card.params)}
                activeOpacity={0.8}
            >
                <LinearGradient
                    colors={isCompleted ? ['#10B981', '#059669'] : card.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.activityCardGradient}
                >
                    <View style={styles.activityCardContent}>
                        <View style={styles.activityIconContainer}>
                            <Icon
                                name={isCompleted ? 'checkmark-circle' : card.icon}
                                size={32}
                                color="#FFFFFF"
                            />
                        </View>
                        <View style={styles.activityTextContainer}>
                            <Text style={styles.activityTitle}>{card.title}</Text>
                            <Text style={styles.activitySubtitle}>{card.subtitle}</Text>
                        </View>
                        <View style={styles.activityMeta}>
                            {isCompleted ? (
                                <View style={styles.completedBadge}>
                                    <Text style={styles.completedBadgeText}>Done Today</Text>
                                </View>
                            ) : (
                                <Text style={styles.activityDuration}>{card.duration}</Text>
                            )}
                            <Icon name="chevron-forward" size={20} color="rgba(255,255,255,0.7)" />
                        </View>
                    </View>
                </LinearGradient>
            </TouchableOpacity>
        );
    };

    // ============================================================================
    // iOS STREAK CARD
    // ============================================================================
    const renderIOSStreakCard = () => (
        <View style={styles.iosStreakCard}>
            <View style={styles.iosStreakContent}>
                <View style={styles.iosStreakLeft}>
                    <View style={styles.iosStreakIconContainer}>
                        <Text style={styles.iosStreakEmoji}>🧘</Text>
                    </View>
                    <View style={styles.iosStreakInfo}>
                        <View style={styles.iosStreakRow}>
                            <Text style={styles.iosStreakNumber}>{stats?.currentStreak || 0}</Text>
                            <Text style={styles.iosStreakLabel}>day streak</Text>
                        </View>
                        <Text style={styles.iosStreakMotivation}>
                            {(stats?.currentStreak || 0) === 0
                                ? 'Start your mindfulness journey'
                                : (stats?.currentStreak || 0) < 7
                                    ? 'Keep going!'
                                    : 'Amazing consistency!'}
                        </Text>
                    </View>
                </View>

                <View style={styles.iosStatsRight}>
                    <View style={styles.iosStatItem}>
                        <Text style={styles.iosStatValue}>{stats?.totalSessions || 0}</Text>
                        <Text style={styles.iosStatLabel}>Sessions</Text>
                    </View>
                    <View style={styles.iosStatDivider} />
                    <View style={styles.iosStatItem}>
                        <Text style={styles.iosStatValue}>{stats?.totalMinutes || 0}</Text>
                        <Text style={styles.iosStatLabel}>Minutes</Text>
                    </View>
                </View>
            </View>
        </View>
    );

    // ============================================================================
    // ANDROID STREAK CARD (Original)
    // ============================================================================
    const renderAndroidStreakCard = () => (
        <View style={styles.streakCard}>
            <LinearGradient
                colors={['#FFFFFF', '#FAFBFF']}
                style={styles.streakCardGradient}
            >
                <View style={styles.streakContent}>
                    <View style={styles.streakLeft}>
                        <View style={styles.streakIconContainer}>
                            <LinearGradient
                                colors={['#FEF3C7', '#FDE68A']}
                                style={styles.streakIconGradient}
                            >
                                <Text style={styles.streakEmoji}>🧘</Text>
                            </LinearGradient>
                        </View>
                        <View style={styles.streakInfo}>
                            <View style={styles.streakRow}>
                                <Text style={styles.streakNumber}>{stats?.currentStreak || 0}</Text>
                                <Text style={styles.streakLabel}>day streak</Text>
                            </View>
                            <Text style={styles.streakMotivation}>
                                {(stats?.currentStreak || 0) === 0
                                    ? 'Start your mindfulness journey'
                                    : (stats?.currentStreak || 0) < 7
                                        ? 'Keep going!'
                                        : 'Amazing consistency!'}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.statsRight}>
                        <View style={styles.statItem}>
                            <Text style={styles.statValue}>{stats?.totalSessions || 0}</Text>
                            <Text style={styles.statLabel}>Sessions</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Text style={styles.statValue}>{stats?.totalMinutes || 0}</Text>
                            <Text style={styles.statLabel}>Minutes</Text>
                        </View>
                    </View>
                </View>
            </LinearGradient>
        </View>
    );

    // ============================================================================
    // iOS QUOTE CARD
    // ============================================================================
    const renderIOSQuoteCard = () => (
        <View style={styles.iosQuoteCard}>
            <View style={styles.iosQuoteIconContainer}>
                <Icon name="chatbubble-ellipses" size={18} color={COLORS.secondary} />
            </View>
            <View style={styles.iosQuoteContent}>
                <Text style={styles.iosQuoteText}>"{quote.text}"</Text>
                <Text style={styles.iosQuoteAuthor}>— {quote.author}</Text>
            </View>
        </View>
    );

    // ============================================================================
    // ANDROID QUOTE CARD (Original)
    // ============================================================================
    const renderAndroidQuoteCard = () => (
        <View style={styles.quoteCard}>
            <Text style={styles.quoteText}>"{quote.text}"</Text>
            <Text style={styles.quoteAuthor}>— {quote.author}</Text>
        </View>
    );

    // ============================================================================
    // MAIN RENDER
    // ============================================================================
    return (
        <SafeScreen
            backgroundColor="#6366F1"
            statusBarStyle="light-content"
            excludeTop={true}
            excludeBottom={true}
        >
            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor="#6366F1"
                        colors={['#6366F1']}
                    />
                }
            >
                {/* Scrollable gradient header — scrolls with content so text never straddles the color boundary */}
                <LinearGradient
                    colors={['#6366F1', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.headerGradient, { paddingTop: insets.top }]}
                >
                    {/* Header */}
                    <View style={styles.header}>
                        <Text style={styles.headerTitle}>Mindfulness</Text>
                        <Text style={styles.headerSubtitle}>Take a moment for yourself</Text>
                    </View>

                    {/* Streak Card - Platform specific */}
                    {Platform.OS === 'ios' ? renderIOSStreakCard() : renderAndroidStreakCard()}

                    {/* Quote Card - Platform specific */}
                    {Platform.OS === 'ios' ? renderIOSQuoteCard() : renderAndroidQuoteCard()}
                </LinearGradient>

                {/* Activities Section */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={Platform.OS === 'ios' ? styles.iosSectionTitle : styles.sectionTitle}>
                            Practices
                        </Text>
                        <View style={Platform.OS === 'ios' ? styles.iosTodayProgress : styles.todayProgress}>
                            <Text style={Platform.OS === 'ios' ? styles.iosTodayProgressText : styles.todayProgressText}>
                                {todayCompleted.length}/4 today
                            </Text>
                        </View>
                    </View>

                    <View style={Platform.OS === 'ios' ? styles.iosActivitiesContainer : styles.activitiesContainer}>
                        {Platform.OS === 'ios'
                            ? activityCards.map(renderIOSActivityCard)
                            : activityCards.map(renderAndroidActivityCard)
                        }
                    </View>
                </View>

                {/* Bottom Spacer */}
                <View style={styles.bottomSpacer} />
            </ScrollView>
        </SafeScreen>
    );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
    // ========== COMMON STYLES ==========
    headerGradient: {
        paddingBottom: 8,
    },
    scrollView: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    scrollContent: {
        paddingBottom: 40,
    },
    header: {
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 24,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 4,
        ...Platform.select({
            ios: { fontFamily: 'System' },
            android: { fontFamily: 'sans-serif-medium' },
        }),
    },
    headerSubtitle: {
        fontSize: 16,
        fontWeight: '500',
        color: 'rgba(255, 255, 255, 0.85)',
        ...Platform.select({
            ios: { fontFamily: 'System' },
            android: { fontFamily: 'sans-serif' },
        }),
    },
    section: {
        marginHorizontal: 20,
        marginTop: 24,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    bottomSpacer: {
        height: 40,
    },

    // ========== iOS STREAK CARD ==========
    iosStreakCard: {
        marginHorizontal: 20,
        marginBottom: 16,
        backgroundColor: COLORS.surface,
        borderRadius: 20,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
    },
    iosStreakContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    iosStreakLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    iosStreakIconContainer: {
        width: 52,
        height: 52,
        borderRadius: 14,
        backgroundColor: '#FEF3C7',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    iosStreakEmoji: {
        fontSize: 26,
    },
    iosStreakInfo: {
        flex: 1,
    },
    iosStreakRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        marginBottom: 2,
    },
    iosStreakNumber: {
        fontSize: 28,
        fontWeight: '800',
        color: COLORS.text,
        fontFamily: 'System',
        marginRight: 6,
    },
    iosStreakLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: COLORS.textSecondary,
        fontFamily: 'System',
    },
    iosStreakMotivation: {
        fontSize: 12,
        color: COLORS.textMuted,
        fontWeight: '500',
        fontFamily: 'System',
    },
    iosStatsRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iosStatItem: {
        alignItems: 'center',
        paddingHorizontal: 12,
    },
    iosStatValue: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
        fontFamily: 'System',
    },
    iosStatLabel: {
        fontSize: 11,
        color: COLORS.textMuted,
        fontWeight: '500',
        marginTop: 2,
        fontFamily: 'System',
    },
    iosStatDivider: {
        width: 1,
        height: 32,
        backgroundColor: COLORS.border,
    },

    // ========== iOS QUOTE CARD ==========
    iosQuoteCard: {
        marginHorizontal: 20,
        marginBottom: 24,
        backgroundColor: COLORS.surface,
        borderRadius: 16,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'flex-start',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    iosQuoteIconContainer: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: '#EDE9FE',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    iosQuoteContent: {
        flex: 1,
    },
    iosQuoteText: {
        fontSize: 14,
        fontStyle: 'italic',
        color: COLORS.textSecondary,
        lineHeight: 22,
        marginBottom: 6,
        fontFamily: 'System',
    },
    iosQuoteAuthor: {
        fontSize: 12,
        color: COLORS.secondary,
        fontWeight: '600',
        fontFamily: 'System',
    },

    // ========== iOS SECTION ==========
    iosSectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
        fontFamily: 'System',
    },
    iosTodayProgress: {
        backgroundColor: COLORS.successLight,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    iosTodayProgressText: {
        fontSize: 12,
        fontWeight: '600',
        color: COLORS.success,
        fontFamily: 'System',
    },
    iosActivitiesContainer: {
        // Using marginBottom for each card instead of gap for iOS compatibility
    },

    // ========== iOS ACTIVITY CARD ==========
    iosActivityCard: {
        backgroundColor: COLORS.surface,
        borderRadius: 16,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        position: 'relative',
    },
    iosActivityIcon: {
        width: 52,
        height: 52,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    iosActivityContent: {
        flex: 1,
    },
    iosActivityTitle: {
        fontSize: 17,
        fontWeight: '600',
        color: COLORS.text,
        fontFamily: 'System',
        marginBottom: 2,
    },
    iosActivitySubtitle: {
        fontSize: 14,
        color: COLORS.textSecondary,
        fontFamily: 'System',
    },
    iosActivityMeta: {
        alignItems: 'flex-end',
    },
    iosActivityDuration: {
        fontSize: 13,
        color: COLORS.textMuted,
        fontFamily: 'System',
        marginBottom: 4,
    },
    iosCompletedBadge: {
        position: 'absolute',
        top: 8,
        right: 8,
        backgroundColor: COLORS.successLight,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    iosCompletedText: {
        fontSize: 11,
        fontWeight: '600',
        color: COLORS.success,
        fontFamily: 'System',
    },

    // ========== ANDROID STREAK CARD (Original) ==========
    streakCard: {
        marginHorizontal: 20,
        marginBottom: 16,
        borderRadius: 20,
        overflow: 'hidden',
        elevation: 8,
    },
    streakCardGradient: {
        padding: 20,
    },
    streakContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    streakLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    streakIconContainer: {
        marginRight: 14,
    },
    streakIconGradient: {
        width: 52,
        height: 52,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    streakEmoji: {
        fontSize: 26,
    },
    streakInfo: {
        flex: 1,
    },
    streakRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        marginBottom: 2,
    },
    streakNumber: {
        fontSize: 28,
        fontWeight: '800',
        color: '#1F2937',
        fontFamily: 'sans-serif-medium',
        marginRight: 6,
    },
    streakLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#6B7280',
        fontFamily: 'sans-serif',
    },
    streakMotivation: {
        fontSize: 12,
        color: '#9CA3AF',
        fontWeight: '500',
        fontFamily: 'sans-serif',
    },
    statsRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    statItem: {
        alignItems: 'center',
        paddingHorizontal: 12,
    },
    statValue: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1F2937',
        fontFamily: 'sans-serif-medium',
    },
    statLabel: {
        fontSize: 11,
        color: '#9CA3AF',
        fontWeight: '500',
        marginTop: 2,
        fontFamily: 'sans-serif',
    },
    statDivider: {
        width: 1,
        height: 32,
        backgroundColor: '#E5E7EB',
    },

    // ========== ANDROID QUOTE CARD (glass card on gradient) ==========
    quoteCard: {
        marginHorizontal: 20,
        marginBottom: 24,
        padding: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.18)',
        borderRadius: 16,
        borderLeftWidth: 3,
        borderLeftColor: 'rgba(255, 255, 255, 0.55)',
    },
    quoteText: {
        fontSize: 14,
        fontStyle: 'italic',
        color: 'rgba(255, 255, 255, 0.92)',
        lineHeight: 22,
        marginBottom: 6,
        fontFamily: 'sans-serif',
    },
    quoteAuthor: {
        fontSize: 12,
        color: 'rgba(255, 255, 255, 0.65)',
        fontWeight: '600',
        fontFamily: 'sans-serif-medium',
    },

    // ========== ANDROID SECTION (Original) ==========
    sectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1F2937',
        fontFamily: 'sans-serif-medium',
    },
    todayProgress: {
        backgroundColor: '#E0E7FF',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    todayProgressText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#6366F1',
        fontFamily: 'sans-serif-medium',
    },
    activitiesContainer: {
        // gap property for Android
    },

    // ========== ANDROID ACTIVITY CARD (Original) ==========
    activityCard: {
        borderRadius: 16,
        overflow: 'hidden',
        marginBottom: 12,
        elevation: 4,
    },
    activityCardGradient: {
        padding: 16,
        position: 'relative',
    },
    activityCardContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    activityIconContainer: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    activityTextContainer: {
        flex: 1,
    },
    activityTitle: {
        fontSize: 17,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 2,
        fontFamily: 'sans-serif-medium',
    },
    activitySubtitle: {
        fontSize: 13,
        color: 'rgba(255, 255, 255, 0.8)',
        fontFamily: 'sans-serif',
    },
    activityMeta: {
        alignItems: 'flex-end',
    },
    activityDuration: {
        fontSize: 12,
        color: 'rgba(255, 255, 255, 0.8)',
        fontWeight: '600',
        marginBottom: 4,
        fontFamily: 'sans-serif-medium',
    },
    completedBadge: {
        backgroundColor: 'rgba(255, 255, 255, 0.25)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
        marginBottom: 4,
    },
    completedBadgeText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#FFFFFF',
        fontFamily: 'sans-serif-medium',
    },
});

export default MindfulnessHomeScreen;
