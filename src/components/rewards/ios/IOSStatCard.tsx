/**
 * IOSStatCard
 * Clean iOS-style stat display for activity summary
 */

import React from 'react';
import {
    View,
    Text,
    StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface StatItem {
    icon: string;
    value: number | string;
    label: string;
    color: string;
}

interface IOSStatCardProps {
    title: string;
    stats: StatItem[];
    totalLabel?: string;
    totalValue?: number | string;
}

const IOSStatCard: React.FC<IOSStatCardProps> = ({
    title,
    stats,
    totalLabel,
    totalValue,
}) => {
    return (
        <View style={styles.container}>
            <Text style={styles.title}>{title}</Text>

            <View style={styles.statsGrid}>
                {stats.map((stat, index) => (
                    <View key={index} style={styles.statItem}>
                        <View style={[styles.iconCircle, { backgroundColor: `${stat.color}15` }]}>
                            <Icon name={stat.icon} size={20} color={stat.color} />
                        </View>
                        <Text style={styles.statValue}>{stat.value}</Text>
                        <Text style={styles.statLabel}>{stat.label}</Text>
                    </View>
                ))}
            </View>

            {totalLabel && totalValue !== undefined && (
                <View style={styles.totalBar}>
                    <Text style={styles.totalLabel}>{totalLabel}</Text>
                    <Text style={styles.totalValue}>{totalValue}</Text>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 16,
        marginHorizontal: 16,
        marginTop: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    title: {
        fontSize: 18,
        fontWeight: '600',
        color: '#0F172A',
        marginBottom: 16,
        fontFamily: 'System',
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    statItem: {
        width: '50%',
        alignItems: 'center',
        paddingVertical: 12,
    },
    iconCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    statValue: {
        fontSize: 22,
        fontWeight: '700',
        color: '#0F172A',
        marginBottom: 4,
        fontFamily: 'System',
    },
    statLabel: {
        fontSize: 13,
        color: '#64748B',
        fontWeight: '500',
        fontFamily: 'System',
    },
    totalBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 16,
        marginTop: 8,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
    totalLabel: {
        fontSize: 15,
        color: '#64748B',
        fontWeight: '500',
        fontFamily: 'System',
    },
    totalValue: {
        fontSize: 20,
        fontWeight: '700',
        color: '#6366F1',
        fontFamily: 'System',
    },
});

export default IOSStatCard;
