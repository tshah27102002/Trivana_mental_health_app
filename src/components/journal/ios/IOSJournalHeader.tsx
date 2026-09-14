import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    TextInput,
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

interface IOSJournalHeaderProps {
    entryCount: number;
    searchQuery: string;
    onSearchChange: (text: string) => void;
    onSwipePress: () => void;
    onFavoritesPress: () => void;
    onAnalyticsPress: () => void;
    onTherapyPress: () => void;
}

const IOSJournalHeader: React.FC<IOSJournalHeaderProps> = ({
    entryCount,
    searchQuery,
    onSearchChange,
    onSwipePress,
    onFavoritesPress,
    onAnalyticsPress,
    onTherapyPress,
}) => {
    const insets = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
            {/* Title Row */}
            <View style={styles.titleRow}>
                <View style={styles.titleContainer}>
                    <Text style={styles.title}>My Journal</Text>
                    <Text style={styles.subtitle}>
                        {entryCount} {entryCount === 1 ? 'entry' : 'entries'}
                    </Text>
                </View>

                <View style={styles.actionsRow}>
                    <TouchableOpacity style={styles.actionButton} onPress={onSwipePress}>
                        <Icon name="sparkles-outline" size={18} color={IOS_COLORS.primary} />
                        <Text style={styles.actionButtonText}>Swipe</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionButton} onPress={onFavoritesPress}>
                        <Icon name="heart-outline" size={18} color={IOS_COLORS.primary} />
                        <Text style={styles.actionButtonText}>Favs</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Secondary Actions */}
            <View style={styles.secondaryRow}>
                <TouchableOpacity style={styles.secondaryButton} onPress={onAnalyticsPress}>
                    <Icon name="stats-chart-outline" size={16} color={IOS_COLORS.textSecondary} />
                    <Text style={styles.secondaryButtonText}>Stats</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.secondaryButton} onPress={onTherapyPress}>
                    <Icon name="fitness-outline" size={16} color={IOS_COLORS.textSecondary} />
                    <Text style={styles.secondaryButtonText}>Therapy</Text>
                </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={styles.searchContainer}>
                <Icon name="search-outline" size={18} color={IOS_COLORS.textMuted} />
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search your thoughts..."
                    placeholderTextColor={IOS_COLORS.textMuted}
                    value={searchQuery}
                    onChangeText={onSearchChange}
                />
                {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => onSearchChange('')}>
                        <Icon name="close-circle" size={18} color={IOS_COLORS.textMuted} />
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: IOS_COLORS.surface,
        paddingHorizontal: 20,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: IOS_COLORS.border,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    titleContainer: {
        flex: 1,
    },
    title: {
        fontSize: 32,
        fontWeight: '700',
        color: IOS_COLORS.text,
        fontFamily: 'System',
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 15,
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
        marginTop: 2,
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#EEF2FF',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        gap: 4,
    },
    actionButtonText: {
        fontSize: 13,
        fontWeight: '600',
        color: IOS_COLORS.primary,
        fontFamily: 'System',
    },
    secondaryRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 14,
    },
    secondaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    secondaryButtonText: {
        fontSize: 13,
        fontWeight: '500',
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F1F5F9',
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 10,
        gap: 10,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: IOS_COLORS.text,
        fontFamily: 'System',
        padding: 0,
    },
});

export default IOSJournalHeader;
