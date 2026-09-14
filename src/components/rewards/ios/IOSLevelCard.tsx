/**
 * IOSLevelCard
 * Clean iOS-style level and XP progress card
 */

import React from 'react';
import {
    View,
    Text,
    StyleSheet,
} from 'react-native';

interface IOSLevelCardProps {
    level: number;
    tier: string;
    tierIcon: string;
    xp: number;
    xpForNextLevel: number;
    xpProgress: number;
    accentColor?: string;
}

const IOSLevelCard: React.FC<IOSLevelCardProps> = ({
    level,
    tier,
    tierIcon,
    xp,
    xpForNextLevel,
    xpProgress,
    accentColor = '#6366F1',
}) => {
    const formatNumber = (num: number): string => {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
        return num.toString();
    };

    return (
        <View style={styles.container}>
            {/* Level Badge */}
            <View style={styles.levelBadge}>
                <Text style={styles.tierIcon}>{tierIcon}</Text>
                <View style={styles.levelInfo}>
                    <Text style={styles.levelLabel}>LEVEL</Text>
                    <Text style={[styles.levelValue, { color: accentColor }]}>{level}</Text>
                </View>
            </View>

            {/* Tier Name */}
            <View style={styles.tierContainer}>
                <Text style={styles.tierName}>{tier} Tier</Text>
            </View>

            {/* XP Progress */}
            <View style={styles.xpContainer}>
                <View style={styles.xpHeader}>
                    <Text style={styles.xpLabel}>Experience Points</Text>
                    <Text style={styles.xpValue}>
                        {formatNumber(xp)} / {formatNumber(xpForNextLevel)}
                    </Text>
                </View>

                <View style={styles.progressBar}>
                    <View
                        style={[
                            styles.progressFill,
                            { width: `${Math.max(Math.min(xpProgress, 100), 2)}%`, backgroundColor: accentColor }
                        ]}
                    />
                </View>

                <Text style={styles.xpRemaining}>
                    {formatNumber(xpForNextLevel - xp)} XP to Level {level + 1}
                </Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 20,
        marginHorizontal: 16,
        marginTop: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    levelBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    tierIcon: {
        fontSize: 40,
        marginRight: 12,
    },
    levelInfo: {
        alignItems: 'flex-start',
    },
    levelLabel: {
        fontSize: 11,
        fontWeight: '600',
        color: '#94A3B8',
        letterSpacing: 1,
        fontFamily: 'System',
    },
    levelValue: {
        fontSize: 32,
        fontWeight: '700',
        fontFamily: 'System',
    },
    tierContainer: {
        marginBottom: 16,
    },
    tierName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#475569',
        fontFamily: 'System',
    },
    xpContainer: {
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
    xpHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    xpLabel: {
        fontSize: 14,
        color: '#64748B',
        fontWeight: '500',
        fontFamily: 'System',
    },
    xpValue: {
        fontSize: 14,
        fontWeight: '600',
        color: '#0F172A',
        fontFamily: 'System',
    },
    progressBar: {
        height: 8,
        backgroundColor: '#F1F5F9',
        borderRadius: 4,
        overflow: 'hidden',
        marginBottom: 10,
    },
    progressFill: {
        height: '100%',
        borderRadius: 4,
    },
    xpRemaining: {
        fontSize: 13,
        color: '#94A3B8',
        fontFamily: 'System',
    },
});

export default IOSLevelCard;
