import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';

interface IOSJournalReadContentProps {
    title: string;
    content: string;
    mood?: number;
    tags?: string[];
    gratitude?: string[];
    aiInsight?: string;
    wordCount?: number;
    entryType?: string;
}

const parseTherapeuticQA = (content: string): Array<{ question: string; answer: string }> => {
    const pairs: Array<{ question: string; answer: string }> = [];
    const lines = content.split('\n');
    let currentQ = '';
    let currentA: string[] = [];
    let state: 'none' | 'q' | 'a' = 'none';
    for (const line of lines) {
        if (line.startsWith('Q: ')) {
            if (currentQ && state === 'a') pairs.push({ question: currentQ, answer: currentA.join('\n').trim() });
            currentQ = line.slice(3);
            currentA = [];
            state = 'q';
        } else if (line.startsWith('A: ')) {
            currentA = [line.slice(3)];
            state = 'a';
        } else if (state === 'a' && line.trim()) {
            currentA.push(line);
        }
    }
    if (currentQ && state === 'a') pairs.push({ question: currentQ, answer: currentA.join('\n').trim() });
    return pairs;
};

export const IOSJournalReadContent: React.FC<IOSJournalReadContentProps> = ({
    title,
    content,
    mood,
    tags,
    gratitude,
    aiInsight,
    wordCount,
    entryType,
}) => {
    const moodEmojis = ['😢', '😔', '😐', '😊', '😄', '🤩', '😍', '🥳', '🚀', '⭐'];
    const isTherapeutic = entryType === 'therapeutic';
    const qaPairs = isTherapeutic ? parseTherapeuticQA(content) : [];

    return (
        <ScrollView
            style={styles.container}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
        >
            {/* Therapeutic session banner */}
            {isTherapeutic ? (
                <View style={styles.therapyBanner}>
                    <View style={styles.therapyBannerTop}>
                        <Text style={styles.therapyBannerIcon}>🧠</Text>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.therapyBannerTitle}>{title}</Text>
                            {tags?.[0] && (
                                <Text style={styles.therapyBannerCategory}>{tags[0]}</Text>
                            )}
                        </View>
                        {mood !== undefined && (
                            <View style={styles.therapyMoodPill}>
                                <Text style={styles.therapyMoodText}>
                                    {moodEmojis[mood - 1] || '😐'} {mood}/10
                                </Text>
                            </View>
                        )}
                    </View>
                </View>
            ) : (
                <>
                    {/* Title */}
                    <Text style={styles.title}>{title}</Text>

                    {/* Mood Badge */}
                    {mood !== undefined && (
                        <View style={styles.moodContainer}>
                            <View style={styles.moodBadge}>
                                <Text style={styles.moodEmoji}>{moodEmojis[mood - 1] || '😐'}</Text>
                                <Text style={styles.moodText}>Mood: {mood}/10</Text>
                            </View>
                        </View>
                    )}
                </>
            )}

            {/* Main Content or Q&A cards */}
            {isTherapeutic ? (
                <View>
                    {qaPairs.map((pair, index) => (
                        <View key={index} style={styles.qaCard}>
                            <View style={styles.qaQuestionRow}>
                                <View style={styles.qaBadge}>
                                    <Text style={styles.qaBadgeText}>{index + 1}</Text>
                                </View>
                                <Text style={styles.qaQuestionText}>{pair.question}</Text>
                            </View>
                            <View style={styles.qaAnswerRow}>
                                <Text style={styles.qaAnswerText}>{pair.answer || '—'}</Text>
                            </View>
                        </View>
                    ))}
                </View>
            ) : (
                <Text style={styles.content}>{content}</Text>
            )}

            {/* Gratitude Section */}
            {gratitude && gratitude.length > 0 && gratitude.some(g => g.trim().length > 0) && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Gratitude</Text>
                    {gratitude.filter(g => g.trim().length > 0).map((item, index) => (
                        <View key={index} style={styles.gratitudeItem}>
                            <Text style={styles.bulletPoint}>•</Text>
                            <Text style={styles.gratitudeText}>{item}</Text>
                        </View>
                    ))}
                </View>
            )}

            {/* AI Insight */}
            {aiInsight && (
                <View style={styles.insightContainer}>
                    <Text style={styles.insightTitle}>✨ Insight</Text>
                    <Text style={styles.insightText}>{aiInsight}</Text>
                </View>
            )}

            {/* Tags */}
            {tags && tags.length > 0 && (
                <View style={styles.tagsContainer}>
                    {tags.map((tag, index) => (
                        <View key={index} style={styles.tag}>
                            <Text style={styles.tagText}>#{tag}</Text>
                        </View>
                    ))}
                </View>
            )}

            {/* Metadata */}
            {wordCount !== undefined && (
                <Text style={styles.metaText}>{wordCount} words</Text>
            )}

            <View style={styles.bottomSpacer} />
        </ScrollView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    scrollContent: {
        padding: 24,
        paddingBottom: 40,
    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        color: '#1E293B',
        lineHeight: 36,
        marginBottom: 16,
        fontFamily: 'System',
        letterSpacing: -0.5,
    },
    moodContainer: {
        flexDirection: 'row',
        marginBottom: 24,
    },
    moodBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    moodEmoji: {
        fontSize: 16,
        marginRight: 6,
    },
    moodText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#64748B',
    },
    content: {
        fontSize: 17,
        lineHeight: 28, // High readability line-height
        color: '#334155',
        fontFamily: 'System',
        marginBottom: 32,
    },
    section: {
        marginBottom: 24,
        backgroundColor: '#F8FAFC',
        padding: 16,
        borderRadius: 16,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#94A3B8',
        textTransform: 'uppercase',
        letterSpacing: 1,
        marginBottom: 12,
    },
    gratitudeItem: {
        flexDirection: 'row',
        marginBottom: 8,
    },
    bulletPoint: {
        fontSize: 16,
        color: '#6366F1', // Primary color bullet
        marginRight: 8,
        marginTop: -2,
    },
    gratitudeText: {
        fontSize: 16,
        color: '#475569',
        lineHeight: 24,
        flex: 1,
    },
    insightContainer: {
        backgroundColor: '#F5F3FF', // Very light purple
        padding: 20,
        borderRadius: 16,
        marginBottom: 24,
        borderLeftWidth: 3,
        borderLeftColor: '#8B5CF6',
    },
    insightTitle: {
        fontSize: 14,
        fontWeight: '700',
        color: '#7C3AED',
        marginBottom: 8,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    insightText: {
        fontSize: 15,
        fontStyle: 'italic',
        color: '#5B21B6',
        lineHeight: 22,
    },
    tagsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginBottom: 24,
    },
    tag: {
        backgroundColor: '#F1F5F9',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        marginRight: 8,
        marginBottom: 8,
    },
    tagText: {
        fontSize: 13,
        color: '#64748B',
        fontWeight: '500',
    },
    metaText: {
        fontSize: 13,
        color: '#CBD5E1',
        textAlign: 'center',
        marginBottom: 20,
    },
    bottomSpacer: {
        height: 80,
    },
    // Therapeutic session banner
    therapyBanner: {
        backgroundColor: '#FAF8FF',
        borderRadius: 16,
        padding: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#EDE9FE',
    },
    therapyBannerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    therapyBannerIcon: {
        fontSize: 28,
    },
    therapyBannerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#4C1D95',
        marginBottom: 2,
        fontFamily: 'System',
    },
    therapyBannerCategory: {
        fontSize: 13,
        color: '#7C3AED',
        fontWeight: '500',
        textTransform: 'capitalize',
        fontFamily: 'System',
    },
    therapyMoodPill: {
        backgroundColor: '#EDE9FE',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 20,
    },
    therapyMoodText: {
        fontSize: 13,
        color: '#6D28D9',
        fontWeight: '600',
        fontFamily: 'System',
    },
    // Q&A cards
    qaCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 14,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: '#EDE9FE',
        overflow: 'hidden',
        shadowColor: '#7C3AED',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 8,
    },
    qaQuestionRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: '#FAF8FF',
        padding: 14,
        gap: 10,
    },
    qaBadge: {
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: '#7C3AED',
        justifyContent: 'center',
        alignItems: 'center',
        flexShrink: 0,
        marginTop: 1,
    },
    qaBadgeText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#FFFFFF',
        fontFamily: 'System',
    },
    qaQuestionText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#4C1D95',
        lineHeight: 22,
        flex: 1,
        fontFamily: 'System',
    },
    qaAnswerRow: {
        padding: 14,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#EDE9FE',
    },
    qaAnswerText: {
        fontSize: 16,
        color: '#374151',
        lineHeight: 26,
        fontFamily: 'System',
    },
});
