import React from 'react';
import {
    View,
    Text,
    StyleSheet,
} from 'react-native';

interface IOSStatsCardProps {
    emoji: string;
    value: string | number;
    label: string;
    subtitle?: string;
    backgroundColor?: string;
    accentColor?: string;
}

const IOSStatsCard: React.FC<IOSStatsCardProps> = ({
    emoji,
    value,
    label,
    subtitle,
    backgroundColor = '#F1F5F9',
    accentColor = '#6366F1',
}) => {
    return (
        <View style={[styles.container, { backgroundColor }]}>
            <Text style={styles.emoji}>{emoji}</Text>
            <Text style={[styles.value, { color: accentColor }]}>{value}</Text>
            <Text style={styles.label}>{label}</Text>
            {subtitle && (
                <Text style={styles.subtitle}>{subtitle}</Text>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        borderRadius: 14,
        padding: 14,
        alignItems: 'center',
        marginHorizontal: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
    },
    emoji: {
        fontSize: 24,
        marginBottom: 6,
    },
    value: {
        fontSize: 20,
        fontWeight: '700',
        fontFamily: 'System',
        marginBottom: 2,
    },
    label: {
        fontSize: 12,
        color: '#64748B',
        fontWeight: '500',
        fontFamily: 'System',
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 10,
        color: '#94A3B8',
        marginTop: 2,
        fontFamily: 'System',
    },
});

export default IOSStatsCard;
