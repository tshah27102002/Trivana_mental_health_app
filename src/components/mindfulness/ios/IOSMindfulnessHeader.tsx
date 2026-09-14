import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSMindfulnessHeaderProps {
    title: string;
    subtitle?: string;
    accentColor?: string;
    onBackPress: () => void;
    rightElement?: React.ReactNode;
    showSettings?: boolean;
    onSettingsPress?: () => void;
}

const IOS_COLORS = {
    background: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    border: '#E2E8F0',
};

const IOSMindfulnessHeader: React.FC<IOSMindfulnessHeaderProps> = ({
    title,
    subtitle,
    accentColor = '#6366F1',
    onBackPress,
    rightElement,
    showSettings,
    onSettingsPress,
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

                {/* Right Element */}
                <View style={styles.rightContainer}>
                    {rightElement}
                    {showSettings && onSettingsPress && (
                        <TouchableOpacity
                            style={styles.settingsButton}
                            onPress={onSettingsPress}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Icon name="settings-outline" size={22} color={accentColor} />
                        </TouchableOpacity>
                    )}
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
    settingsButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default IOSMindfulnessHeader;
