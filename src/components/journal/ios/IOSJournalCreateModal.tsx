import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    Modal,
    StyleSheet,
    Animated,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

const IOS_COLORS = {
    primary: '#6366F1',
    secondary: '#8B5CF6',
    success: '#10B981',
    warning: '#F59E0B',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
};

interface JournalOption {
    type: 'newentry' | 'gratitude' | 'advanced';
    title: string;
    description: string;
    icon: string;
    iconColor: string;
    bgColor: string;
}

const journalOptions: JournalOption[] = [
    {
        type: 'newentry',
        title: 'New Entry',
        description: 'Simple and clean - title, description, and mood',
        icon: 'document-text-outline',
        iconColor: IOS_COLORS.primary,
        bgColor: '#EEF2FF',
    },
    {
        type: 'gratitude',
        title: 'Gratitude Journal',
        description: 'Daily gratitude practice with mindful reflection',
        icon: 'heart-outline',
        iconColor: IOS_COLORS.success,
        bgColor: '#D1FAE5',
    },
    {
        type: 'advanced',
        title: 'Advanced Journal',
        description: 'AI insights, voice notes, analytics, and premium features',
        icon: 'rocket-outline',
        iconColor: IOS_COLORS.secondary,
        bgColor: '#EDE9FE',
    },
];

interface IOSJournalCreateModalProps {
    visible: boolean;
    onClose: () => void;
    onSelectType: (type: 'newentry' | 'gratitude' | 'advanced') => void;
}

const IOSJournalCreateModal: React.FC<IOSJournalCreateModalProps> = ({
    visible,
    onClose,
    onSelectType,
}) => {
    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <TouchableOpacity
                style={styles.overlay}
                activeOpacity={1}
                onPress={onClose}
            >
                <View style={styles.container}>
                    <TouchableOpacity activeOpacity={1}>
                        <View style={styles.content}>
                            {/* Handle */}
                            <View style={styles.handle} />

                            {/* Title */}
                            <Text style={styles.title}>Create New Entry</Text>
                            <Text style={styles.subtitle}>Choose your journaling experience</Text>

                            {/* Options */}
                            <View style={styles.optionsContainer}>
                                {journalOptions.map((option) => (
                                    <TouchableOpacity
                                        key={option.type}
                                        style={styles.optionCard}
                                        onPress={() => onSelectType(option.type)}
                                        activeOpacity={0.7}
                                    >
                                        <View style={[styles.iconContainer, { backgroundColor: option.bgColor }]}>
                                            <Icon name={option.icon} size={24} color={option.iconColor} />
                                        </View>
                                        <View style={styles.optionText}>
                                            <Text style={styles.optionTitle}>{option.title}</Text>
                                            <Text style={styles.optionDescription}>{option.description}</Text>
                                        </View>
                                        <Icon name="chevron-forward" size={20} color={IOS_COLORS.textMuted} />
                                    </TouchableOpacity>
                                ))}
                            </View>

                            {/* Cancel Button */}
                            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
                                <Text style={styles.cancelText}>Cancel</Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        justifyContent: 'flex-end',
    },
    container: {
        width: '100%',
    },
    content: {
        backgroundColor: IOS_COLORS.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingTop: 12,
        paddingHorizontal: 20,
        paddingBottom: 40,
    },
    handle: {
        width: 36,
        height: 5,
        backgroundColor: '#E5E7EB',
        borderRadius: 3,
        alignSelf: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
        color: IOS_COLORS.text,
        textAlign: 'center',
        fontFamily: 'System',
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 15,
        color: IOS_COLORS.textSecondary,
        textAlign: 'center',
        fontFamily: 'System',
        marginBottom: 24,
    },
    optionsContainer: {
        gap: 12,
    },
    optionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: IOS_COLORS.background,
        borderRadius: 16,
        padding: 16,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    optionText: {
        flex: 1,
        marginRight: 8,
    },
    optionTitle: {
        fontSize: 17,
        fontWeight: '600',
        color: IOS_COLORS.text,
        fontFamily: 'System',
        marginBottom: 2,
    },
    optionDescription: {
        fontSize: 13,
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
        lineHeight: 18,
    },
    cancelButton: {
        backgroundColor: '#F1F5F9',
        borderRadius: 14,
        paddingVertical: 14,
        marginTop: 20,
        alignItems: 'center',
    },
    cancelText: {
        fontSize: 17,
        fontWeight: '500',
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
    },
});

export default IOSJournalCreateModal;
