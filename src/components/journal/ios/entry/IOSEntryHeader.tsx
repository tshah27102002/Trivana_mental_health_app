import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';

const IOS_COLORS = {
    primary: '#6366F1',
    secondary: '#8B5CF6',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
    green: '#10B981',
    purple: '#8B5CF6',
};

interface IOSEntryHeaderProps {
    title: string;
    subtitle?: string;
    accentColor?: string;
    onBackPress: () => void;
    rightElement?: React.ReactNode;
}

const IOSEntryHeader: React.FC<IOSEntryHeaderProps> = ({
    title,
    subtitle,
    accentColor = IOS_COLORS.primary,
    onBackPress,
    rightElement,
}) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
            <View style={styles.topRow}>
                <TouchableOpacity style={styles.backButton} onPress={onBackPress}>
                    <Icon name="chevron-back" size={24} color={accentColor} />
                </TouchableOpacity>

                <View style={styles.titleContainer}>
                    <Text style={[styles.title, { color: IOS_COLORS.text }]}>{title}</Text>
                    {subtitle && (
                        <Text style={styles.subtitle}>{subtitle}</Text>
                    )}
                </View>

                <View style={styles.rightContainer}>
                    {rightElement}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: IOS_COLORS.surface,
        paddingHorizontal: 16,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: IOS_COLORS.border,
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        width: 40,
        height: 40,
        alignItems: 'flex-start',
        justifyContent: 'center',
    },
    titleContainer: {
        flex: 1,
        alignItems: 'center',
    },
    title: {
        fontSize: 18,
        fontWeight: '600',
        fontFamily: 'System',
    },
    subtitle: {
        fontSize: 13,
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
        marginTop: 2,
    },
    rightContainer: {
        width: 40,
        alignItems: 'flex-end',
    },
});

export default IOSEntryHeader;
