import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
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
    border: '#E2E8F0',
};

interface IOSJournalFiltersProps {
    filters: string[];
    selectedFilter: string;
    onFilterSelect: (filter: string) => void;
}

const IOSJournalFilters: React.FC<IOSJournalFiltersProps> = ({
    filters,
    selectedFilter,
    onFilterSelect,
}) => {
    return (
        <View style={styles.container}>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {filters.map((filter) => {
                    const isSelected = selectedFilter === filter;
                    return (
                        <TouchableOpacity
                            key={filter}
                            style={[
                                styles.filterButton,
                                isSelected && styles.filterButtonActive,
                            ]}
                            onPress={() => onFilterSelect(filter)}
                            activeOpacity={0.7}
                        >
                            <Text
                                style={[
                                    styles.filterText,
                                    isSelected && styles.filterTextActive,
                                ]}
                            >
                                {filter}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: IOS_COLORS.surface,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: IOS_COLORS.border,
    },
    scrollContent: {
        paddingHorizontal: 16,
        gap: 8,
    },
    filterButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: '#F1F5F9',
        marginRight: 2,
    },
    filterButtonActive: {
        backgroundColor: IOS_COLORS.primary,
    },
    filterText: {
        fontSize: 14,
        fontWeight: '500',
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
    },
    filterTextActive: {
        color: '#FFFFFF',
    },
});

export default IOSJournalFilters;
