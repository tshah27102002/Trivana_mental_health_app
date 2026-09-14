/**
 * IOSRewardsHeader
 * Clean iOS-style header for reward screens
 */

import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSRewardsHeaderProps {
    title: string;
    subtitle?: string;
    onBackPress?: () => void;
    showBack?: boolean;
    showSettings?: boolean;
    onSettingsPress?: () => void;
    rightIcon?: string;
    onRightPress?: () => void;
    accentColor?: string;
}

const IOSRewardsHeader: React.FC<IOSRewardsHeaderProps> = ({
    title,
    subtitle,
    onBackPress,
    showBack = true,
    showSettings = false,
    onSettingsPress,
    rightIcon,
    onRightPress,
    accentColor = '#6366F1',
}) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
            {/* Left Section */}
            <View style={styles.leftSection}>
                {showBack && onBackPress && (
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={onBackPress}
                        activeOpacity={0.7}
                    >
                        <Icon name="chevron-back" size={28} color={accentColor} />
                    </TouchableOpacity>
                )}
            </View>

            {/* Center Section */}
            <View style={styles.centerSection}>
                <Text style={styles.title}>{title}</Text>
                {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            </View>

            {/* Right Section */}
            <View style={styles.rightSection}>
                {showSettings && onSettingsPress && (
                    <TouchableOpacity
                        style={styles.iconButton}
                        onPress={onSettingsPress}
                        activeOpacity={0.7}
                    >
                        <Icon name="settings-outline" size={24} color="#64748B" />
                    </TouchableOpacity>
                )}
                {rightIcon && onRightPress && (
                    <TouchableOpacity
                        style={styles.iconButton}
                        onPress={onRightPress}
                        activeOpacity={0.7}
                    >
                        <Icon name={rightIcon} size={24} color="#64748B" />
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingBottom: 12,
        backgroundColor: '#F8FAFC',
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
    },
    leftSection: {
        width: 44,
        alignItems: 'flex-start',
    },
    centerSection: {
        flex: 1,
        alignItems: 'center',
    },
    rightSection: {
        width: 44,
        alignItems: 'flex-end',
        flexDirection: 'row',
        justifyContent: 'flex-end',
    },
    backButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 18,
        fontWeight: '600',
        color: '#0F172A',
        fontFamily: 'System',
    },
    subtitle: {
        fontSize: 13,
        color: '#64748B',
        marginTop: 2,
        fontFamily: 'System',
    },
});

export default IOSRewardsHeader;
