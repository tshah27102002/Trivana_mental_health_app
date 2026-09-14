/**
 * IOSLeaderboardItem
 * Clean iOS-style leaderboard entry
 */

import React from 'react';
import {
    View,
    Text,
    StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSLeaderboardItemProps {
    rank: number;
    name: string;
    level: number;
    xp: number;
    isCurrentUser?: boolean;
    rankChange?: 'up' | 'down' | 'same';
    avatar?: string;
}

const RANK_COLORS: Record<number, { bg: string; text: string; icon: string }> = {
    1: { bg: '#FEF3C7', text: '#F59E0B', icon: 'trophy' },
    2: { bg: '#F1F5F9', text: '#64748B', icon: 'medal' },
    3: { bg: '#FED7AA', text: '#EA580C', icon: 'medal-outline' },
};

const IOSLeaderboardItem: React.FC<IOSLeaderboardItemProps> = ({
    rank,
    name,
    level,
    xp,
    isCurrentUser = false,
    rankChange,
    avatar,
}) => {
    const rankStyle = RANK_COLORS[rank];
    const isTopThree = rank <= 3;

    const formatXP = (num: number): string => {
        if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
        if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
        return num.toString();
    };

    return (
        <View style={[
            styles.container,
            isCurrentUser && styles.currentUserContainer
        ]}>
            {/* Rank */}
            <View style={[
                styles.rankCircle,
                isTopThree && rankStyle ? { backgroundColor: rankStyle.bg } : styles.defaultRankBg
            ]}>
                {isTopThree && rankStyle ? (
                    <Icon name={rankStyle.icon} size={18} color={rankStyle.text} />
                ) : (
                    <Text style={styles.rankText}>{rank}</Text>
                )}
            </View>

            {/* User Info */}
            <View style={styles.userInfo}>
                <View style={styles.avatarCircle}>
                    {avatar ? (
                        <Text style={styles.avatarEmoji}>{avatar}</Text>
                    ) : (
                        <Icon name="person" size={18} color="#64748B" />
                    )}
                </View>

                <View style={styles.nameSection}>
                    <Text style={[styles.name, isCurrentUser && styles.currentUserText]} numberOfLines={1}>
                        {name}
                        {isCurrentUser && <Text style={styles.youBadge}> (You)</Text>}
                    </Text>
                    <Text style={styles.level}>Level {level}</Text>
                </View>
            </View>

            {/* XP and Change */}
            <View style={styles.xpSection}>
                <Text style={[styles.xp, isCurrentUser && styles.currentUserText]}>
                    {formatXP(xp)} XP
                </Text>
                {rankChange && rankChange !== 'same' && (
                    <View style={styles.changeIndicator}>
                        <Icon
                            name={rankChange === 'up' ? 'arrow-up' : 'arrow-down'}
                            size={12}
                            color={rankChange === 'up' ? '#10B981' : '#EF4444'}
                        />
                    </View>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 12,
        marginBottom: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
        elevation: 2,
    },
    currentUserContainer: {
        backgroundColor: '#F0F9FF',
        borderWidth: 1,
        borderColor: '#BAE6FD',
    },
    rankCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    defaultRankBg: {
        backgroundColor: '#F8FAFC',
    },
    rankText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#64748B',
        fontFamily: 'System',
    },
    userInfo: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    avatarCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#F1F5F9',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    avatarEmoji: {
        fontSize: 18,
    },
    nameSection: {
        flex: 1,
    },
    name: {
        fontSize: 15,
        fontWeight: '600',
        color: '#0F172A',
        fontFamily: 'System',
    },
    currentUserText: {
        color: '#0369A1',
    },
    youBadge: {
        fontSize: 13,
        fontWeight: '500',
        color: '#0EA5E9',
    },
    level: {
        fontSize: 13,
        color: '#64748B',
        marginTop: 2,
        fontFamily: 'System',
    },
    xpSection: {
        alignItems: 'flex-end',
    },
    xp: {
        fontSize: 14,
        fontWeight: '600',
        color: '#6366F1',
        fontFamily: 'System',
    },
    changeIndicator: {
        marginTop: 4,
    },
});

export default IOSLeaderboardItem;
