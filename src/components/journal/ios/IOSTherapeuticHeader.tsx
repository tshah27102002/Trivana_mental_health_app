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
};

interface IOSTherapeuticHeaderProps {
    onBackPress: () => void;
    onHistoryPress: () => void;
}

const IOSTherapeuticHeader: React.FC<IOSTherapeuticHeaderProps> = ({
    onBackPress,
    onHistoryPress,
}) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
            <View style={styles.topRow}>
                <TouchableOpacity style={styles.backButton} onPress={onBackPress}>
                    <Icon name="chevron-back" size={24} color={IOS_COLORS.primary} />
                </TouchableOpacity>

                <TouchableOpacity style={styles.historyButton} onPress={onHistoryPress}>
                    <Icon name="library-outline" size={20} color={IOS_COLORS.primary} />
                    <Text style={styles.historyText}>History</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.titleContainer}>
                <Text style={styles.title}>Therapeutic Journaling</Text>
                <Text style={styles.subtitle}>Evidence-based prompts for emotional wellness</Text>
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
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    backButton: {
        width: 40,
        height: 40,
        alignItems: 'flex-start',
        justifyContent: 'center',
    },
    historyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#EEF2FF',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        gap: 4,
    },
    historyText: {
        fontSize: 14,
        fontWeight: '600',
        color: IOS_COLORS.primary,
        fontFamily: 'System',
    },
    titleContainer: {
        paddingHorizontal: 4,
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: IOS_COLORS.text,
        fontFamily: 'System',
        letterSpacing: -0.5,
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 15,
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
    },
});

export default IOSTherapeuticHeader;
