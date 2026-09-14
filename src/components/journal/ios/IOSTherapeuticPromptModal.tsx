import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    Modal,
    ScrollView,
    StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import AdvancedSpeechInput from '../../speech/AdvancedSpeechInput';

const IOS_COLORS = {
    primary: '#6366F1',
    secondary: '#8B5CF6',
    warning: '#F59E0B',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
};

interface IOSTherapeuticPromptModalProps {
    visible: boolean;
    promptTitle: string;
    promptColor: string[];
    currentQuestionIndex: number;
    totalQuestions: number;
    currentQuestion: string;
    tips?: string[];
    response: string;
    onResponseChange: (text: string) => void;
    onClose: () => void;
    onPrevious: () => void;
    onNext: () => void;
    onComplete: () => void;
    isPreviousDisabled: boolean;
    isNextDisabled: boolean;
    isLastQuestion: boolean;
}

const IOSTherapeuticPromptModal: React.FC<IOSTherapeuticPromptModalProps> = ({
    visible,
    promptTitle,
    promptColor,
    currentQuestionIndex,
    totalQuestions,
    currentQuestion,
    tips,
    response,
    onResponseChange,
    onClose,
    onPrevious,
    onNext,
    onComplete,
    isPreviousDisabled,
    isNextDisabled,
    isLastQuestion,
}) => {
    const insets = useSafeAreaInsets();
    const progress = ((currentQuestionIndex + 1) / totalQuestions) * 100;

    return (
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="pageSheet"
        >
            <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                        <Icon name="close" size={24} color={IOS_COLORS.text} />
                    </TouchableOpacity>

                    <View style={styles.headerCenter}>
                        <Text style={styles.headerTitle} numberOfLines={1}>{promptTitle}</Text>
                        <Text style={styles.headerSubtitle}>
                            Question {currentQuestionIndex + 1} of {totalQuestions}
                        </Text>
                    </View>

                    <View style={styles.headerSpacer} />
                </View>

                {/* Progress Bar */}
                <View style={styles.progressContainer}>
                    <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: promptColor[0] || IOS_COLORS.primary }]} />
                    </View>
                </View>

                {/* Content */}
                <ScrollView
                    style={styles.content}
                    contentContainerStyle={styles.contentContainer}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Question */}
                    <Text style={styles.questionText}>{currentQuestion}</Text>

                    {/* Tips - only show on first question */}
                    {tips && currentQuestionIndex === 0 && (
                        <View style={styles.tipsContainer}>
                            <View style={styles.tipsHeader}>
                                <Icon name="bulb-outline" size={18} color={IOS_COLORS.warning} />
                                <Text style={styles.tipsTitle}>Tips</Text>
                            </View>
                            {tips.map((tip, index) => (
                                <Text key={index} style={styles.tipText}>• {tip}</Text>
                            ))}
                        </View>
                    )}

                    {/* Response Input */}
                    <View style={styles.inputContainer}>
                        <AdvancedSpeechInput
                            value={response}
                            onChangeText={onResponseChange}
                            placeholder="Write or speak your thoughts here..."
                            multiline={true}
                            style={styles.inputWrapper}
                            inputId={`ios-therapeutic-q${currentQuestionIndex}`}
                        />
                    </View>
                </ScrollView>

                {/* Navigation */}
                <View style={[styles.navigation, { paddingBottom: insets.bottom + 16 }]}>
                    <TouchableOpacity
                        style={[styles.navButton, styles.navButtonSecondary, isPreviousDisabled && styles.navButtonDisabled]}
                        onPress={onPrevious}
                        disabled={isPreviousDisabled}
                    >
                        <Icon name="chevron-back" size={20} color={isPreviousDisabled ? IOS_COLORS.textMuted : IOS_COLORS.textSecondary} />
                        <Text style={[styles.navButtonText, styles.navButtonTextSecondary, isPreviousDisabled && styles.navButtonTextDisabled]}>
                            Previous
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            styles.navButton,
                            styles.navButtonPrimary,
                            { backgroundColor: isNextDisabled ? '#E5E7EB' : (promptColor[0] || IOS_COLORS.primary) }
                        ]}
                        onPress={isLastQuestion ? onComplete : onNext}
                        disabled={isNextDisabled}
                    >
                        <Text style={[styles.navButtonText, styles.navButtonTextPrimary]}>
                            {isLastQuestion ? 'Complete' : 'Next'}
                        </Text>
                        <Icon
                            name={isLastQuestion ? 'checkmark' : 'chevron-forward'}
                            size={20}
                            color="#FFFFFF"
                        />
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: IOS_COLORS.surface,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: IOS_COLORS.border,
    },
    closeButton: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerCenter: {
        flex: 1,
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 17,
        fontWeight: '600',
        color: IOS_COLORS.text,
        fontFamily: 'System',
    },
    headerSubtitle: {
        fontSize: 13,
        color: IOS_COLORS.textMuted,
        fontFamily: 'System',
        marginTop: 2,
    },
    headerSpacer: {
        width: 44,
    },
    progressContainer: {
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    progressTrack: {
        height: 4,
        backgroundColor: '#E5E7EB',
        borderRadius: 2,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 2,
    },
    content: {
        flex: 1,
    },
    contentContainer: {
        padding: 20,
    },
    questionText: {
        fontSize: 20,
        fontWeight: '600',
        color: IOS_COLORS.text,
        fontFamily: 'System',
        lineHeight: 28,
        marginBottom: 20,
    },
    tipsContainer: {
        backgroundColor: '#FFFBEB',
        borderRadius: 14,
        padding: 16,
        marginBottom: 20,
    },
    tipsHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 10,
    },
    tipsTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: IOS_COLORS.warning,
        fontFamily: 'System',
    },
    tipText: {
        fontSize: 14,
        color: IOS_COLORS.textSecondary,
        fontFamily: 'System',
        lineHeight: 20,
        marginBottom: 4,
    },
    inputContainer: {
        marginBottom: 20,
    },
    inputWrapper: {
        backgroundColor: IOS_COLORS.background,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: IOS_COLORS.border,
        padding: 0,
        margin: 0,
        elevation: 0,
    },
    navigation: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        paddingTop: 16,
        gap: 12,
        borderTopWidth: 1,
        borderTopColor: IOS_COLORS.border,
        backgroundColor: IOS_COLORS.surface,
    },
    navButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        borderRadius: 14,
        gap: 4,
    },
    navButtonSecondary: {
        backgroundColor: IOS_COLORS.background,
    },
    navButtonPrimary: {
        backgroundColor: IOS_COLORS.primary,
    },
    navButtonDisabled: {
        opacity: 0.5,
    },
    navButtonText: {
        fontSize: 17,
        fontWeight: '600',
        fontFamily: 'System',
    },
    navButtonTextSecondary: {
        color: IOS_COLORS.textSecondary,
    },
    navButtonTextPrimary: {
        color: '#FFFFFF',
    },
    navButtonTextDisabled: {
        color: IOS_COLORS.textMuted,
    },
});

export default IOSTherapeuticPromptModal;
