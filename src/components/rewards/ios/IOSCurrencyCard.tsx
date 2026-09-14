/**
 * IOSCurrencyCard
 * Clean iOS-style currency display (gems, streak, etc.)
 */

import React from 'react';
import {
    View,
    Text,
    StyleSheet,
} from 'react-native';

interface IOSCurrencyCardProps {
    value: number | string;
    label: string;
    emoji: string;
    color: string;
    badgeText?: string;
}

const IOSCurrencyCard: React.FC<IOSCurrencyCardProps> = ({
    value,
    label,
    emoji,
    color,
    badgeText,
}) => {
    return (
        <View style={styles.container}>
            <View style={[styles.iconCircle, { backgroundColor: `${color}15` }]}>
                <Text style={styles.emoji}>{emoji}</Text>
            </View>

            <Text style={[styles.value, { color }]}>{value}</Text>
            <Text style={styles.label}>{label}</Text>

            {badgeText && (
                <View style={[styles.badge, { backgroundColor: `${color}15` }]}>
                    <Text style={[styles.badgeText, { color }]}>{badgeText}</Text>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 16,
        alignItems: 'center',
        marginHorizontal: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
    },
    iconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    emoji: {
        fontSize: 24,
    },
    value: {
        fontSize: 24,
        fontWeight: '700',
        marginBottom: 4,
        fontFamily: 'System',
    },
    label: {
        fontSize: 13,
        color: '#64748B',
        fontWeight: '500',
        fontFamily: 'System',
    },
    badge: {
        marginTop: 8,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    badgeText: {
        fontSize: 12,
        fontWeight: '600',
        fontFamily: 'System',
    },
});

export default IOSCurrencyCard;
