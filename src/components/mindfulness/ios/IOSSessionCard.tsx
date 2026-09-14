import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSSessionCardProps {
    id: string;
    title: string;
    description: string;
    duration?: string;
    icon: string;
    iconColor?: string;
    iconBgColor?: string;
    isSelected?: boolean;
    accentColor?: string;
    onPress: () => void;
    disabled?: boolean;
}

const IOS_COLORS = {
    background: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
    primary: '#6366F1',
};

const IOSSessionCard: React.FC<IOSSessionCardProps> = ({
    title,
    description,
    duration,
    icon,
    iconColor = '#6366F1',
    iconBgColor = '#EEF2FF',
    isSelected = false,
    accentColor = '#6366F1',
    onPress,
    disabled = false,
}) => {
    return (
        <TouchableOpacity
            style={[
                styles.container,
                isSelected && { borderColor: accentColor, borderWidth: 2 },
                disabled && styles.disabled,
            ]}
            onPress={onPress}
            activeOpacity={0.7}
            disabled={disabled}
        >
            {/* Icon */}
            <View style={[styles.iconContainer, { backgroundColor: iconBgColor }]}>
                <Icon name={icon} size={24} color={iconColor} />
            </View>

            {/* Content */}
            <View style={styles.content}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.description}>{description}</Text>
            </View>

            {/* Duration / Chevron */}
            <View style={styles.rightSection}>
                {duration && (
                    <Text style={[styles.duration, isSelected && { color: accentColor }]}>
                        {duration}
                    </Text>
                )}
                <Icon
                    name={isSelected ? 'checkmark-circle' : 'chevron-forward'}
                    size={isSelected ? 22 : 18}
                    color={isSelected ? accentColor : IOS_COLORS.textMuted}
                />
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: IOS_COLORS.background,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
        elevation: 3,
        borderWidth: 1,
        borderColor: IOS_COLORS.border,
    },
    disabled: {
        opacity: 0.5,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    content: {
        flex: 1,
    },
    title: {
        fontSize: 16,
        fontWeight: '600',
        color: IOS_COLORS.text,
        marginBottom: 4,
        fontFamily: 'System',
    },
    description: {
        fontSize: 13,
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
    },
    rightSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    duration: {
        fontSize: 14,
        fontWeight: '500',
        color: IOS_COLORS.textMuted,
        fontFamily: 'System',
    },
});

export default IOSSessionCard;
