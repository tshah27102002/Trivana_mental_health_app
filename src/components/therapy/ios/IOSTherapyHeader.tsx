import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSTherapyHeaderProps {
    title: string;
    subtitle?: string;
    accentColor?: string;
    onBackPress: () => void;
    rightElement?: React.ReactNode;
    actions?: Array<{
        icon: string;
        onPress: () => void;
        badge?: number;
    }>;
}

const IOS_COLORS = {
    background: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    border: '#E2E8F0',
};

const IOSTherapyHeader: React.FC<IOSTherapyHeaderProps> = ({
    title,
    subtitle,
    accentColor = '#6366F1',
    onBackPress,
    rightElement,
    actions,
}) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
            <View style={styles.content}>
                {/* Back Button */}
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={onBackPress}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                    <Icon name="chevron-back" size={24} color={accentColor} />
                </TouchableOpacity>

                {/* Title */}
                <View style={styles.titleContainer}>
                    <Text style={styles.title} numberOfLines={1}>{title}</Text>
                    {subtitle && (
                        <Text style={styles.subtitle}>{subtitle}</Text>
                    )}
                </View>

                {/* Right Element or Actions */}
                <View style={styles.rightContainer}>
                    {rightElement}
                    {actions && actions.map((action, index) => (
                        <TouchableOpacity
                            key={index}
                            style={styles.actionButton}
                            onPress={action.onPress}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Icon name={action.icon} size={22} color={accentColor} />
                            {action.badge && action.badge > 0 && (
                                <View style={[styles.badge, { backgroundColor: accentColor }]}>
                                    <Text style={styles.badgeText}>{action.badge}</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    ))}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: IOS_COLORS.background,
        borderBottomWidth: 1,
        borderBottomColor: IOS_COLORS.border,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingBottom: 12,
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    titleContainer: {
        flex: 1,
        alignItems: 'center',
        marginHorizontal: 12,
    },
    title: {
        fontSize: 17,
        fontWeight: '600',
        color: IOS_COLORS.text,
        fontFamily: 'System',
    },
    subtitle: {
        fontSize: 12,
        color: IOS_COLORS.textSecondary,
        marginTop: 2,
        fontFamily: 'System',
    },
    rightContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        minWidth: 36,
        justifyContent: 'flex-end',
    },
    actionButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 4,
    },
    badge: {
        position: 'absolute',
        top: 2,
        right: 2,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#FFFFFF',
    },
});

export default IOSTherapyHeader;
