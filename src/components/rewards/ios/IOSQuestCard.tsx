/**
 * IOSQuestCard
 * Clean iOS-style quest display with progress
 */

import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSQuestCardProps {
    id: string;
    name: string;
    description?: string;
    icon: string;
    currentProgress: number;
    target: number;
    progressPercentage: number;
    gemsReward: number;
    xpReward: number;
    canClaim: boolean;
    isCompleted?: boolean;
    questType?: 'daily' | 'weekly';
    onPress?: () => void;
    onClaim?: () => void;
}

const IOSQuestCard: React.FC<IOSQuestCardProps> = ({
    id,
    name,
    description,
    icon,
    currentProgress,
    target,
    progressPercentage,
    gemsReward,
    xpReward,
    canClaim,
    isCompleted = false,
    questType = 'daily',
    onPress,
    onClaim,
}) => {
    const accentColor = questType === 'daily' ? '#6366F1' : '#8B5CF6';

    return (
        <TouchableOpacity
            style={styles.container}
            onPress={onPress}
            activeOpacity={0.7}
            disabled={!onPress}
        >
            {/* Icon and Info */}
            <View style={styles.header}>
                <View style={[styles.iconCircle, { backgroundColor: `${accentColor}15` }]}>
                    <Text style={styles.iconEmoji}>{icon}</Text>
                </View>

                <View style={styles.info}>
                    <Text style={styles.name} numberOfLines={1}>{name}</Text>
                    {description && (
                        <Text style={styles.description} numberOfLines={1}>{description}</Text>
                    )}

                    <View style={styles.rewards}>
                        <View style={styles.rewardBadge}>
                            <Text style={styles.rewardText}>💎 {gemsReward}</Text>
                        </View>
                        <View style={styles.rewardBadge}>
                            <Text style={styles.rewardText}>⭐ {xpReward}</Text>
                        </View>
                    </View>
                </View>

                {canClaim ? (
                    <TouchableOpacity
                        style={[styles.claimButton, { backgroundColor: '#10B981' }]}
                        onPress={onClaim}
                        activeOpacity={0.7}
                    >
                        <Text style={styles.claimText}>Claim</Text>
                    </TouchableOpacity>
                ) : isCompleted ? (
                    <View style={styles.completedBadge}>
                        <Icon name="checkmark-circle" size={24} color="#10B981" />
                    </View>
                ) : null}
            </View>

            {/* Progress Bar */}
            <View style={styles.progressSection}>
                <View style={styles.progressBar}>
                    <View
                        style={[
                            styles.progressFill,
                            { width: `${progressPercentage}%`, backgroundColor: accentColor }
                        ]}
                    />
                </View>
                <Text style={styles.progressText}>
                    {currentProgress} / {target}
                </Text>
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    iconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    iconEmoji: {
        fontSize: 24,
    },
    info: {
        flex: 1,
    },
    name: {
        fontSize: 16,
        fontWeight: '600',
        color: '#0F172A',
        marginBottom: 4,
        fontFamily: 'System',
    },
    description: {
        fontSize: 13,
        color: '#64748B',
        marginBottom: 6,
        fontFamily: 'System',
    },
    rewards: {
        flexDirection: 'row',
        gap: 8,
    },
    rewardBadge: {
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    rewardText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#64748B',
        fontFamily: 'System',
    },
    claimButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
    },
    claimText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#FFFFFF',
        fontFamily: 'System',
    },
    completedBadge: {
        width: 40,
        alignItems: 'center',
    },
    progressSection: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    progressBar: {
        flex: 1,
        height: 6,
        backgroundColor: '#F1F5F9',
        borderRadius: 3,
        overflow: 'hidden',
        marginRight: 12,
    },
    progressFill: {
        height: '100%',
        borderRadius: 3,
    },
    progressText: {
        fontSize: 12,
        color: '#94A3B8',
        fontWeight: '500',
        fontFamily: 'System',
        minWidth: 50,
        textAlign: 'right',
    },
});

export default IOSQuestCard;
