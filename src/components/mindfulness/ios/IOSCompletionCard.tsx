import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface StatItem {
    icon: string;
    label: string;
    value: string | number;
    color?: string;
}

interface IOSCompletionCardProps {
    title?: string;
    message?: string;
    stats: StatItem[];
    accentColor?: string;
    onDone: () => void;
    onShare?: () => void;
    onRepeat?: () => void;
    doneButtonText?: string;
    showShare?: boolean;
    showRepeat?: boolean;
}

const IOS_COLORS = {
    background: '#FFFFFF',
    surface: '#F8FAFC',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
    primary: '#6366F1',
    success: '#10B981',
};

const IOSCompletionCard: React.FC<IOSCompletionCardProps> = ({
    title = 'Great Job!',
    message = 'You completed your session',
    stats,
    accentColor = '#6366F1',
    onDone,
    onShare,
    onRepeat,
    doneButtonText = 'Done',
    showShare = true,
    showRepeat = true,
}) => {
    return (
        <View style={styles.container}>
            {/* Success Icon */}
            <View style={[styles.successIcon, { backgroundColor: `${IOS_COLORS.success}15` }]}>
                <Icon name="checkmark-circle" size={64} color={IOS_COLORS.success} />
            </View>

            {/* Title & Message */}
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.message}>{message}</Text>

            {/* Stats Grid */}
            <View style={styles.statsGrid}>
                {stats.map((stat, index) => (
                    <View key={index} style={styles.statItem}>
                        <View style={[styles.statIcon, { backgroundColor: `${stat.color || accentColor}15` }]}>
                            <Icon name={stat.icon} size={20} color={stat.color || accentColor} />
                        </View>
                        <Text style={styles.statValue}>{stat.value}</Text>
                        <Text style={styles.statLabel}>{stat.label}</Text>
                    </View>
                ))}
            </View>

            {/* Action Buttons */}
            <View style={styles.buttonContainer}>
                {/* Secondary Actions */}
                <View style={styles.secondaryButtons}>
                    {showRepeat && onRepeat && (
                        <TouchableOpacity
                            style={styles.secondaryButton}
                            onPress={onRepeat}
                            activeOpacity={0.7}
                        >
                            <Icon name="refresh" size={20} color={accentColor} />
                            <Text style={[styles.secondaryButtonText, { color: accentColor }]}>
                                Repeat
                            </Text>
                        </TouchableOpacity>
                    )}
                    {showShare && onShare && (
                        <TouchableOpacity
                            style={styles.secondaryButton}
                            onPress={onShare}
                            activeOpacity={0.7}
                        >
                            <Icon name="share-outline" size={20} color={accentColor} />
                            <Text style={[styles.secondaryButtonText, { color: accentColor }]}>
                                Share
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Primary Done Button */}
                <TouchableOpacity
                    style={[styles.doneButton, { backgroundColor: accentColor }]}
                    onPress={onDone}
                    activeOpacity={0.8}
                >
                    <Text style={styles.doneButtonText}>{doneButtonText}</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: IOS_COLORS.background,
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
        marginHorizontal: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
        elevation: 8,
    },
    successIcon: {
        width: 100,
        height: 100,
        borderRadius: 50,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: IOS_COLORS.text,
        marginBottom: 8,
        fontFamily: 'System',
    },
    message: {
        fontSize: 15,
        color: IOS_COLORS.textSecondary,
        textAlign: 'center',
        marginBottom: 24,
        fontFamily: 'System',
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 16,
        marginBottom: 28,
    },
    statItem: {
        alignItems: 'center',
        minWidth: 80,
        padding: 12,
        backgroundColor: IOS_COLORS.surface,
        borderRadius: 16,
    },
    statIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    statValue: {
        fontSize: 18,
        fontWeight: '700',
        color: IOS_COLORS.text,
        fontFamily: 'System',
    },
    statLabel: {
        fontSize: 12,
        color: IOS_COLORS.textMuted,
        marginTop: 2,
        fontFamily: 'System',
    },
    buttonContainer: {
        width: '100%',
        gap: 16,
    },
    secondaryButtons: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 24,
    },
    secondaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 8,
        paddingHorizontal: 12,
    },
    secondaryButtonText: {
        fontSize: 15,
        fontWeight: '600',
        fontFamily: 'System',
    },
    doneButton: {
        width: '100%',
        paddingVertical: 16,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    doneButtonText: {
        fontSize: 17,
        fontWeight: '600',
        color: '#FFFFFF',
        fontFamily: 'System',
    },
});

export default IOSCompletionCard;
