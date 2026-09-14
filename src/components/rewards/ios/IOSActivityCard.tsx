/**
 * IOSActivityCard
 * Clean iOS-style activity history item
 */

import React from 'react';
import {
    View,
    Text,
    StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

type ActivityType = 'journal' | 'breathing' | 'mood' | 'chat' | 'meditation' | 'walking' | 'assessment' | 'quest';

interface IOSActivityCardProps {
    id: string;
    type: ActivityType;
    title: string;
    timestamp: string;
    formattedDate: string;
    formattedTime: string;
    gemsAwarded: number;
    xpAwarded: number;
    bonusMultiplier?: number;
    streakBonus?: number;
    leveledUp?: boolean;
    newLevel?: number;
}

const ACTIVITY_CONFIG: Record<ActivityType, { icon: string; color: string; label: string }> = {
    journal: { icon: 'document-text', color: '#6366F1', label: 'Journal Entry' },
    breathing: { icon: 'leaf', color: '#10B981', label: 'Breathing' },
    mood: { icon: 'happy', color: '#F59E0B', label: 'Mood Log' },
    chat: { icon: 'chatbubbles', color: '#8B5CF6', label: 'Chat Session' },
    meditation: { icon: 'flower', color: '#EC4899', label: 'Meditation' },
    walking: { icon: 'walk', color: '#3B82F6', label: 'Mindful Walk' },
    assessment: { icon: 'clipboard', color: '#EF4444', label: 'Assessment' },
    quest: { icon: 'flag', color: '#14B8A6', label: 'Quest Completed' },
};

const IOSActivityCard: React.FC<IOSActivityCardProps> = ({
    id,
    type,
    title,
    timestamp,
    formattedDate,
    formattedTime,
    gemsAwarded,
    xpAwarded,
    bonusMultiplier,
    streakBonus,
    leveledUp,
    newLevel,
}) => {
    const config = ACTIVITY_CONFIG[type] || ACTIVITY_CONFIG.journal;

    return (
        <View style={styles.container}>
            {/* Icon */}
            <View style={[styles.iconCircle, { backgroundColor: `${config.color}15` }]}>
                <Icon name={config.icon} size={20} color={config.color} />
            </View>

            {/* Content */}
            <View style={styles.content}>
                <View style={styles.header}>
                    <Text style={styles.title} numberOfLines={1}>{title || config.label}</Text>
                    <Text style={styles.time}>{formattedTime}</Text>
                </View>

                <Text style={styles.date}>{formattedDate}</Text>

                {/* Rewards */}
                <View style={styles.rewards}>
                    <View style={styles.rewardBadge}>
                        <Text style={styles.rewardText}>💎 +{gemsAwarded}</Text>
                    </View>
                    <View style={styles.rewardBadge}>
                        <Text style={styles.rewardText}>⭐ +{xpAwarded}</Text>
                    </View>

                    {bonusMultiplier && bonusMultiplier > 1 && (
                        <View style={[styles.bonusBadge, { backgroundColor: '#FEF3C7' }]}>
                            <Text style={styles.bonusText}>{bonusMultiplier}x</Text>
                        </View>
                    )}

                    {streakBonus && streakBonus > 0 && (
                        <View style={[styles.bonusBadge, { backgroundColor: '#FEE2E2' }]}>
                            <Text style={[styles.bonusText, { color: '#EF4444' }]}>🔥 +{streakBonus}</Text>
                        </View>
                    )}

                    {leveledUp && (
                        <View style={[styles.levelUpBadge, { backgroundColor: '#DCFCE7' }]}>
                            <Icon name="arrow-up-circle" size={12} color="#16A34A" />
                            <Text style={styles.levelUpText}>Level {newLevel}!</Text>
                        </View>
                    )}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 14,
        marginBottom: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    iconCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    content: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 2,
    },
    title: {
        fontSize: 15,
        fontWeight: '600',
        color: '#0F172A',
        flex: 1,
        marginRight: 8,
        fontFamily: 'System',
    },
    time: {
        fontSize: 13,
        color: '#94A3B8',
        fontFamily: 'System',
    },
    date: {
        fontSize: 13,
        color: '#64748B',
        marginBottom: 8,
        fontFamily: 'System',
    },
    rewards: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    rewardBadge: {
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    rewardText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#64748B',
        fontFamily: 'System',
    },
    bonusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    bonusText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#D97706',
        fontFamily: 'System',
    },
    levelUpBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        gap: 4,
    },
    levelUpText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#16A34A',
        fontFamily: 'System',
    },
});

export default IOSActivityCard;
