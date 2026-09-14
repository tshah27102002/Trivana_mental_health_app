/**
 * IOSAchievementCard
 * Clean iOS-style achievement display
 */

import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSAchievementCardProps {
    id: string;
    name: string;
    description: string;
    icon?: string;
    emoji?: string;
    rarity: string;
    isUnlocked: boolean;
    progress?: number;
    target?: number;
    progressPercentage?: number;
    gemsReward?: number;
    xpReward?: number;
    unlockedAt?: string;
    onPress?: () => void;
}

const RARITY_COLORS: Record<string, string> = {
    common: '#64748B',
    uncommon: '#10B981',
    rare: '#3B82F6',
    epic: '#8B5CF6',
    legendary: '#F59E0B',
};

const IOSAchievementCard: React.FC<IOSAchievementCardProps> = ({
    id,
    name,
    description,
    icon,
    emoji,
    rarity,
    isUnlocked,
    progress = 0,
    target = 1,
    progressPercentage = 0,
    gemsReward,
    xpReward,
    unlockedAt,
    onPress,
}) => {
    const rarityColor = RARITY_COLORS[rarity.toLowerCase()] || RARITY_COLORS.common;

    return (
        <TouchableOpacity
            style={[styles.container, !isUnlocked && styles.lockedContainer]}
            onPress={onPress}
            activeOpacity={0.7}
            disabled={!onPress}
        >
            {/* Icon */}
            <View style={[styles.iconCircle, { backgroundColor: isUnlocked ? `${rarityColor}20` : '#F1F5F9' }]}>
                {emoji ? (
                    <Text style={[styles.emoji, !isUnlocked && styles.lockedEmoji]}>{emoji}</Text>
                ) : icon ? (
                    <Icon name={icon} size={24} color={isUnlocked ? rarityColor : '#94A3B8'} />
                ) : (
                    <Icon name="trophy" size={24} color={isUnlocked ? rarityColor : '#94A3B8'} />
                )}
                {!isUnlocked && (
                    <View style={styles.lockOverlay}>
                        <Icon name="lock-closed" size={12} color="#64748B" />
                    </View>
                )}
            </View>

            {/* Content */}
            <View style={styles.content}>
                <View style={styles.header}>
                    <Text style={[styles.name, !isUnlocked && styles.lockedText]} numberOfLines={1}>
                        {name}
                    </Text>
                    <View style={[styles.rarityBadge, { backgroundColor: `${rarityColor}15` }]}>
                        <Text style={[styles.rarityText, { color: rarityColor }]}>
                            {rarity.charAt(0).toUpperCase() + rarity.slice(1)}
                        </Text>
                    </View>
                </View>

                <Text style={[styles.description, !isUnlocked && styles.lockedText]} numberOfLines={2}>
                    {description}
                </Text>

                {/* Rewards or Progress */}
                {isUnlocked ? (
                    <View style={styles.rewards}>
                        {gemsReward ? (
                            <View style={styles.rewardBadge}>
                                <Text style={styles.rewardText}>💎 {gemsReward}</Text>
                            </View>
                        ) : null}
                        {xpReward ? (
                            <View style={styles.rewardBadge}>
                                <Text style={styles.rewardText}>⭐ {xpReward}</Text>
                            </View>
                        ) : null}
                        <View style={styles.checkBadge}>
                            <Icon name="checkmark-circle" size={16} color="#10B981" />
                        </View>
                    </View>
                ) : (
                    <View style={styles.progressSection}>
                        <View style={styles.progressBar}>
                            <View
                                style={[styles.progressFill, { width: `${progressPercentage}%` }]}
                            />
                        </View>
                        <Text style={styles.progressText}>
                            {progress} / {target}
                        </Text>
                    </View>
                )}
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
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
    lockedContainer: {
        opacity: 0.85,
    },
    iconCircle: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    emoji: {
        fontSize: 28,
    },
    lockedEmoji: {
        opacity: 0.5,
    },
    lockOverlay: {
        position: 'absolute',
        bottom: -2,
        right: -2,
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
    },
    content: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    name: {
        fontSize: 16,
        fontWeight: '600',
        color: '#0F172A',
        flex: 1,
        marginRight: 8,
        fontFamily: 'System',
    },
    lockedText: {
        color: '#94A3B8',
    },
    rarityBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    rarityText: {
        fontSize: 11,
        fontWeight: '600',
        fontFamily: 'System',
    },
    description: {
        fontSize: 13,
        color: '#64748B',
        lineHeight: 18,
        marginBottom: 8,
        fontFamily: 'System',
    },
    rewards: {
        flexDirection: 'row',
        alignItems: 'center',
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
    checkBadge: {
        marginLeft: 'auto',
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
        marginRight: 10,
    },
    progressFill: {
        height: '100%',
        backgroundColor: '#6366F1',
        borderRadius: 3,
    },
    progressText: {
        fontSize: 12,
        color: '#94A3B8',
        fontWeight: '500',
        fontFamily: 'System',
    },
});

export default IOSAchievementCard;
