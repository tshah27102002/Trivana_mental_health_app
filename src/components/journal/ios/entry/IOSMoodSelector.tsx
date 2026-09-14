import React from 'react';
import MoodAnimalIcon from '../../../mood/MoodAnimalSVGs';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Dimensions,
} from 'react-native';

const { width } = Dimensions.get('window');

const IOS_COLORS = {
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    border: '#E2E8F0',
};

interface MoodItem {
    emoji: string;
    label: string;
    value: number;
    color: string;
}

interface IOSMoodSelectorProps {
    moods: MoodItem[];
    selectedMood?: number;
    onMoodSelect: (value: number) => void;
}

const IOSMoodSelector: React.FC<IOSMoodSelectorProps> = ({
    moods,
    selectedMood,
    onMoodSelect,
}) => {
    return (
        <View style={styles.container}>
            <View style={styles.moodGrid}>
                {moods.map((mood) => (
                    <TouchableOpacity
                        key={mood.value}
                        style={[
                            styles.moodItem,
                            selectedMood === mood.value && [
                                styles.selectedMoodItem,
                                { borderColor: mood.color, backgroundColor: `${mood.color}15` }
                            ]
                        ]}
                        onPress={() => onMoodSelect(mood.value)}
                    >
                        <MoodAnimalIcon moodValue={mood.value} size={30} />
                        <Text style={[
                            styles.moodLabel,
                            selectedMood === mood.value && { color: mood.color }
                        ]}>
                            {mood.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: IOS_COLORS.surface,
        borderRadius: 16,
        padding: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    moodGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
    },
    moodItem: {
        width: (width - 80) / 5 - 4,
        aspectRatio: 0.9,
        backgroundColor: IOS_COLORS.background,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
        borderWidth: 2,
        borderColor: IOS_COLORS.border,
    },
    selectedMoodItem: {
        borderWidth: 2,
    },
    moodIcon: {
        marginBottom: 4,
        alignItems: 'center',
    },
    moodLabel: {
        fontSize: 9,
        color: IOS_COLORS.textSecondary,
        fontWeight: '500',
        textAlign: 'center',
        fontFamily: 'System',
    },
});

export default IOSMoodSelector;
