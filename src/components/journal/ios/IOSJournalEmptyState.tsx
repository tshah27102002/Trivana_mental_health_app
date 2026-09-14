import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
} from 'react-native';

const IOS_COLORS = {
    primary: '#6366F1',
    secondary: '#8B5CF6',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
};

interface IOSJournalEmptyStateProps {
    isSearching: boolean;
    onCreatePress: () => void;
}

const IOSJournalEmptyState: React.FC<IOSJournalEmptyStateProps> = ({
    isSearching,
    onCreatePress,
}) => {
    return (
        <View style={styles.container}>
            <Text style={styles.emoji}>📝</Text>
            <Text style={styles.title}>
                {isSearching ? 'No matching entries' : 'Start your journal journey'}
            </Text>
            <Text style={styles.subtitle}>
                {isSearching
                    ? 'Try adjusting your search or filter'
                    : 'Capture your thoughts, feelings, and memories'}
            </Text>
            {!isSearching && (
                <TouchableOpacity style={styles.button} onPress={onCreatePress} activeOpacity={0.8}>
                    <Text style={styles.buttonText}>Write your first entry</Text>
                </TouchableOpacity>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 40,
    },
    emoji: {
        fontSize: 64,
        marginBottom: 20,
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
        color: IOS_COLORS.text,
        fontFamily: 'System',
        textAlign: 'center',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
        textAlign: 'center',
        marginBottom: 32,
        lineHeight: 22,
    },
    button: {
        backgroundColor: IOS_COLORS.primary,
        paddingHorizontal: 28,
        paddingVertical: 14,
        borderRadius: 14,
        shadowColor: IOS_COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
    },
    buttonText: {
        fontSize: 17,
        fontWeight: '600',
        color: '#FFFFFF',
        fontFamily: 'System',
    },
});

export default IOSJournalEmptyState;
