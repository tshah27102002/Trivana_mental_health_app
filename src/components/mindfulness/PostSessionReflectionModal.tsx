/**
 * PostSessionReflectionModal
 * A premium modal that appears after mindfulness sessions to capture how the user feels.
 * Features:
 * - Emoji-based mood selection (1-5 scale)
 * - Optional note input
 * - Beautiful animated UI with glassmorphism
 * - Integrates with mood tracking service
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    TextInput,
    Animated,
    Dimensions,
    Platform,
    KeyboardAvoidingView,
    ScrollView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import MindfulnessService from '../../services/MindfulnessService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Mood options with emojis and labels
const MOOD_OPTIONS = [
    { value: 1, emoji: '😔', label: 'Not Great', color: '#EF4444' },
    { value: 2, emoji: '😕', label: 'Low', color: '#F97316' },
    { value: 3, emoji: '😐', label: 'Neutral', color: '#F59E0B' },
    { value: 4, emoji: '🙂', label: 'Good', color: '#10B981' },
    { value: 5, emoji: '😊', label: 'Great', color: '#06B6D4' },
];

// Helpful prompts based on session type
const SESSION_PROMPTS: Record<string, string> = {
    meditation: 'How do you feel after your meditation?',
    body_scan: 'How does your body feel now?',
    mindful_walking: 'How do you feel after your mindful walk?',
    breathing: 'How do you feel after breathing exercises?',
    default: 'How are you feeling right now?',
};

export interface PostSessionReflectionData {
    sessionType: string;
    sessionDuration: number;
    moodBefore?: number;
    moodAfter: number;
    note?: string;
    timestamp: string;
}

interface PostSessionReflectionModalProps {
    visible: boolean;
    onClose: () => void;
    onSubmit: (data: PostSessionReflectionData) => void;
    sessionType: string;
    sessionDuration: number; // in seconds
    moodBefore?: number;
}

const PostSessionReflectionModal: React.FC<PostSessionReflectionModalProps> = ({
    visible,
    onClose,
    onSubmit,
    sessionType,
    sessionDuration,
    moodBefore,
}) => {
    // State
    const [selectedMood, setSelectedMood] = useState<number | null>(null);
    const [note, setNote] = useState('');
    const [showNote, setShowNote] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Animations
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
    const scaleAnims = useRef(MOOD_OPTIONS.map(() => new Animated.Value(1))).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    // Reset state when modal opens
    useEffect(() => {
        if (visible) {
            setSelectedMood(null);
            setNote('');
            setShowNote(false);
            setIsSubmitting(false);

            // Entrance animation
            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: true,
                }),
                Animated.spring(slideAnim, {
                    toValue: 0,
                    tension: 65,
                    friction: 10,
                    useNativeDriver: true,
                }),
            ]).start();
        } else {
            fadeAnim.setValue(0);
            slideAnim.setValue(SCREEN_HEIGHT);
        }
    }, [visible, fadeAnim, slideAnim]);

    // Pulse animation for selected mood
    useEffect(() => {
        if (selectedMood !== null) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, {
                        toValue: 1.1,
                        duration: 800,
                        useNativeDriver: true,
                    }),
                    Animated.timing(pulseAnim, {
                        toValue: 1,
                        duration: 800,
                        useNativeDriver: true,
                    }),
                ])
            ).start();
        } else {
            pulseAnim.setValue(1);
        }
    }, [selectedMood, pulseAnim]);

    const handleMoodSelect = useCallback((value: number, index: number) => {
        setSelectedMood(value);

        // Bounce animation
        Animated.sequence([
            Animated.timing(scaleAnims[index], {
                toValue: 1.3,
                duration: 100,
                useNativeDriver: true,
            }),
            Animated.spring(scaleAnims[index], {
                toValue: 1,
                tension: 300,
                friction: 10,
                useNativeDriver: true,
            }),
        ]).start();
    }, [scaleAnims]);

    const handleClose = useCallback(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 0,
                duration: 200,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: SCREEN_HEIGHT,
                duration: 250,
                useNativeDriver: true,
            }),
        ]).start(() => {
            onClose();
        });
    }, [fadeAnim, slideAnim, onClose]);

    const handleSubmit = useCallback(async () => {
        if (selectedMood === null || isSubmitting) return;

        setIsSubmitting(true);

        const data: PostSessionReflectionData = {
            sessionType,
            sessionDuration,
            moodBefore,
            moodAfter: selectedMood,
            note: note.trim() || undefined,
            timestamp: new Date().toISOString(),
        };

        try {
            // Save reflection to MindfulnessService
            await MindfulnessService.saveReflection(data);

            // Call parent handler
            onSubmit(data);

            // Close with animation
            handleClose();
        } catch (error) {
            console.error('Failed to save reflection:', error);
            setIsSubmitting(false);
        }
    }, [selectedMood, note, sessionType, sessionDuration, moodBefore, isSubmitting, onSubmit, handleClose]);

    const formatDuration = (seconds: number): string => {
        const mins = Math.floor(seconds / 60);
        if (mins < 1) return 'less than a minute';
        if (mins === 1) return '1 minute';
        return `${mins} minutes`;
    };

    const getPrompt = (): string => {
        return SESSION_PROMPTS[sessionType] || SESSION_PROMPTS.default;
    };

    const getSelectedMoodOption = () => {
        return MOOD_OPTIONS.find(m => m.value === selectedMood);
    };

    if (!visible) return null;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="none"
            statusBarTranslucent
            onRequestClose={handleClose}
        >
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                {/* Backdrop */}
                <Animated.View
                    style={[
                        styles.backdrop,
                        { opacity: fadeAnim },
                    ]}
                >
                    <TouchableOpacity
                        style={StyleSheet.absoluteFill}
                        onPress={handleClose}
                        activeOpacity={1}
                    />
                </Animated.View>

                {/* Modal Content */}
                <Animated.View
                    style={[
                        styles.modalContainer,
                        {
                            transform: [{ translateY: slideAnim }],
                        },
                    ]}
                >
                    <View style={styles.modal}>
                        {/* Handle */}
                        <View style={styles.handle} />

                        {/* Header */}
                        <View style={styles.header}>
                            <View style={styles.headerIconContainer}>
                                <LinearGradient
                                    colors={['#8B5CF6', '#6366F1']}
                                    style={styles.headerIconGradient}
                                >
                                    <Icon name="heart" size={24} color="#FFFFFF" />
                                </LinearGradient>
                            </View>
                            <Text style={styles.title}>Session Complete</Text>
                            <Text style={styles.subtitle}>
                                {formatDuration(sessionDuration)} of mindfulness
                            </Text>
                        </View>

                        {/* Prompt */}
                        <Text style={styles.prompt}>{getPrompt()}</Text>

                        {/* Mood Selection */}
                        <View style={styles.moodContainer}>
                            {MOOD_OPTIONS.map((mood, index) => {
                                const isSelected = selectedMood === mood.value;
                                return (
                                    <TouchableOpacity
                                        key={mood.value}
                                        onPress={() => handleMoodSelect(mood.value, index)}
                                        activeOpacity={0.7}
                                        style={styles.moodButton}
                                    >
                                        <Animated.View
                                            style={[
                                                styles.moodCircle,
                                                isSelected && styles.moodCircleSelected,
                                                isSelected && { borderColor: mood.color },
                                                {
                                                    transform: [
                                                        { scale: isSelected ? pulseAnim : scaleAnims[index] },
                                                    ],
                                                },
                                            ]}
                                        >
                                            <Text style={styles.moodEmoji}>{mood.emoji}</Text>
                                        </Animated.View>
                                        <Text
                                            style={[
                                                styles.moodLabel,
                                                isSelected && { color: mood.color, fontWeight: '600' },
                                            ]}
                                        >
                                            {mood.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Add Note Toggle */}
                        {selectedMood !== null && !showNote && (
                            <TouchableOpacity
                                style={styles.addNoteButton}
                                onPress={() => setShowNote(true)}
                            >
                                <Icon name="add-circle-outline" size={20} color="#6366F1" />
                                <Text style={styles.addNoteText}>Add a note (optional)</Text>
                            </TouchableOpacity>
                        )}

                        {/* Note Input */}
                        {showNote && (
                            <View style={styles.noteContainer}>
                                <TextInput
                                    style={styles.noteInput}
                                    placeholder="How are you feeling? Any thoughts..."
                                    placeholderTextColor="#9CA3AF"
                                    value={note}
                                    onChangeText={setNote}
                                    multiline
                                    maxLength={200}
                                    autoFocus
                                />
                                <Text style={styles.charCount}>{note.length}/200</Text>
                            </View>
                        )}

                        {/* Submit Button */}
                        <TouchableOpacity
                            style={[
                                styles.submitButton,
                                selectedMood === null && styles.submitButtonDisabled,
                            ]}
                            onPress={handleSubmit}
                            disabled={selectedMood === null || isSubmitting}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={
                                    selectedMood !== null
                                        ? [getSelectedMoodOption()?.color || '#6366F1', '#8B5CF6']
                                        : ['#D1D5DB', '#9CA3AF']
                                }
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.submitButtonGradient}
                            >
                                {isSubmitting ? (
                                    <Icon name="hourglass" size={20} color="#FFFFFF" />
                                ) : (
                                    <>
                                        <Icon name="checkmark" size={20} color="#FFFFFF" />
                                        <Text style={styles.submitButtonText}>Done</Text>
                                    </>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>

                        {/* Skip Button */}
                        <TouchableOpacity
                            style={styles.skipButton}
                            onPress={handleClose}
                        >
                            <Text style={styles.skipButtonText}>Skip for now</Text>
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    modalContainer: {
        maxHeight: SCREEN_HEIGHT * 0.85,
    },
    modal: {
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingHorizontal: 24,
        paddingBottom: Platform.OS === 'ios' ? 40 : 24,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: -4 },
                shadowOpacity: 0.15,
                shadowRadius: 16,
            },
            android: {
                elevation: 8,
            },
        }),
    },
    handle: {
        width: 40,
        height: 4,
        backgroundColor: '#E5E7EB',
        borderRadius: 2,
        alignSelf: 'center',
        marginTop: 12,
        marginBottom: 20,
    },
    header: {
        alignItems: 'center',
        marginBottom: 24,
    },
    headerIconContainer: {
        marginBottom: 12,
    },
    headerIconGradient: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: '#1F2937',
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 14,
        color: '#6B7280',
    },
    prompt: {
        fontSize: 18,
        fontWeight: '600',
        color: '#374151',
        textAlign: 'center',
        marginBottom: 24,
    },
    moodContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 24,
        paddingHorizontal: 8,
    },
    moodButton: {
        alignItems: 'center',
        flex: 1,
    },
    moodCircle: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#F3F4F6',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: 'transparent',
    },
    moodCircleSelected: {
        backgroundColor: '#FFFFFF',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.15,
                shadowRadius: 8,
            },
            android: {
                elevation: 6,
            },
        }),
    },
    moodEmoji: {
        fontSize: 28,
    },
    moodLabel: {
        fontSize: 11,
        color: '#6B7280',
        marginTop: 6,
        fontWeight: '500',
    },
    addNoteButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        gap: 6,
    },
    addNoteText: {
        fontSize: 14,
        color: '#6366F1',
        fontWeight: '500',
    },
    noteContainer: {
        marginBottom: 16,
    },
    noteInput: {
        backgroundColor: '#F9FAFB',
        borderRadius: 12,
        padding: 16,
        fontSize: 16,
        color: '#1F2937',
        minHeight: 100,
        textAlignVertical: 'top',
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    charCount: {
        fontSize: 12,
        color: '#9CA3AF',
        textAlign: 'right',
        marginTop: 4,
    },
    submitButton: {
        borderRadius: 16,
        overflow: 'hidden',
        marginBottom: 12,
    },
    submitButtonDisabled: {
        opacity: 0.6,
    },
    submitButtonGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        gap: 8,
    },
    submitButtonText: {
        fontSize: 18,
        fontWeight: '600',
        color: '#FFFFFF',
    },
    skipButton: {
        paddingVertical: 12,
        alignItems: 'center',
    },
    skipButtonText: {
        fontSize: 14,
        color: '#9CA3AF',
        fontWeight: '500',
    },
});

export default PostSessionReflectionModal;
