import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface IOSJournalReadHeaderProps {
    date: string | Date;
    onBack?: () => void;
    entryType?: string;
}

export const IOSJournalReadHeader: React.FC<IOSJournalReadHeaderProps> = ({
    date,
    onBack,
    entryType
}) => {
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();

    const handleBack = () => {
        if (onBack) {
            onBack();
        } else {
            navigation.goBack();
        }
    };

    const formatDate = (dateInput: string | Date) => {
        const d = new Date(dateInput);
        return {
            weekday: d.toLocaleDateString('en-US', { weekday: 'long' }),
            fullDate: d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
        };
    };

    const { weekday, fullDate } = formatDate(date);

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.content}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={handleBack}
                    activeOpacity={0.7}
                >
                    <Icon name="chevron-back" size={28} color="#6366F1" />
                    <Text style={styles.backText}>Back</Text>
                </TouchableOpacity>

                <View style={styles.dateContainer}>
                    <Text style={styles.weekday}>{weekday}</Text>
                    <Text style={styles.fullDate}>{fullDate}</Text>
                </View>

                {/* Empty view for balance */}
                <View style={styles.placeholder} />
            </View>
            <View style={styles.divider} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#FFFFFF',
        zIndex: 10,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingBottom: 12,
        paddingTop: 8,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        minWidth: 80,
    },
    backText: {
        fontSize: 17,
        color: '#6366F1',
        marginLeft: -4, // Tighten spacing between chevron and text
    },
    dateContainer: {
        alignItems: 'center',
    },
    weekday: {
        fontSize: 12,
        fontWeight: '600',
        color: '#94A3B8',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    fullDate: {
        fontSize: 15,
        fontWeight: '600',
        color: '#0F172A',
    },
    placeholder: {
        minWidth: 80,
    },
    divider: {
        height: 1,
        backgroundColor: '#F1F5F9',
    }
});
