import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Animated,
  ScrollView,
  Alert,
  Platform,
  SafeAreaView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { JournalStackParamList } from '../../types/navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { therapeuticPrompts } from '../../data/therapeuticPrompts';

// New iOS Components
import { IOSJournalReadHeader } from '../../components/journal/read/ios/IOSJournalReadHeader';
import { IOSJournalReadContent } from '../../components/journal/read/ios/IOSJournalReadContent';
import { IOSJournalReadFooter } from '../../components/journal/read/ios/IOSJournalReadFooter';

interface JournalEntry {
  id: string;
  title: string;
  content: string;
  type?: string;
  mood?: number;
  energy?: number;
  weather?: string;
  tags: string[];
  gratitude: string[];
  goals?: string;
  challenges?: string;
  achievements?: string;
  weatherMood?: string;
  aiInsight?: string;
  highlight?: string;
  createdAt: string | Date;
  updatedAt?: string | Date;
  wordCount: number;
}

type NavigationProp = NativeStackNavigationProp<JournalStackParamList>;

// iOS Design Colors
const IOS_COLORS = {
  primary: '#6366F1',
  secondary: '#8B5CF6',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  newentryBg: '#EDE9FE',
  gratitudeBg: '#D1FAE5',
  advancedBg: '#FEF3C7',
};

// iOS theme colors for header
const getIOSThemeColor = (type?: string) => {
  switch (type) {
    case 'newentry':
    case 'demo_newentry':
      return { primary: '#6366F1', bg: IOS_COLORS.newentryBg };
    case 'gratitude':
    case 'demo_gratitude':
      return { primary: '#10B981', bg: IOS_COLORS.gratitudeBg };
    case 'advanced':
    case 'demo_advanced':
      return { primary: '#F59E0B', bg: IOS_COLORS.advancedBg };
    default:
      return { primary: '#6366F1', bg: '#EDE9FE' };
  }
};

const JournalReadScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute();
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const moodEmojis = ['😢', '😔', '😐', '😊', '😄', '🤩', '😍', '🥳', '🚀', '⭐'];

  useEffect(() => {
    loadEntry();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  const loadEntry = async () => {
    try {
      const { entryId } = route.params as { entryId: string };
      console.log('📖 Loading entry for reading:', entryId);

      // Search journalEntries first
      const storedEntries = await AsyncStorage.getItem('journalEntries');
      let foundEntry: any = null;
      if (storedEntries) {
        const entries = JSON.parse(storedEntries);
        foundEntry = entries.find((e: any) => e.id === entryId);
      }

      // Fallback: search therapeutic_journal_entries and build display object
      if (!foundEntry) {
        const therapeuticStored = await AsyncStorage.getItem('therapeutic_journal_entries');
        if (therapeuticStored) {
          const therapeuticEntries = JSON.parse(therapeuticStored);
          const raw = therapeuticEntries.find((e: any) => e.id === entryId);
          if (raw) {
            const prompt = therapeuticPrompts.find(p => p.id === raw.promptId);
            const qaPairs = raw.responses
              ? Object.keys(raw.responses)
                  .sort((a: string, b: string) => parseInt(a) - parseInt(b))
                  .map((key: string, idx: number) => {
                    const question =
                      raw.questions?.[key] ||
                      prompt?.questions[idx] ||
                      `Question ${idx + 1}`;
                    const answer = raw.responses[key] || '';
                    return `Q: ${question}\nA: ${answer}`;
                  })
                  .join('\n\n')
              : '';
            const fullContent = [
              `Therapy Session: ${raw.promptTitle || 'Therapy Session'}`,
              `Category: ${(raw.category || '').replace(/_/g, ' ')}`,
              raw.moodBefore ? `Mood before session: ${raw.moodBefore}/10` : null,
              '',
              qaPairs,
            ].filter(s => s !== null).join('\n');
            foundEntry = {
              id: raw.id,
              title: raw.promptTitle || 'Therapy Session',
              content: fullContent,
              type: 'therapeutic',
              mood: raw.moodBefore,
              tags: raw.category ? [raw.category.replace(/_/g, ' ')] : [],
              gratitude: [],
              createdAt: raw.completedAt || new Date().toISOString(),
              wordCount: fullContent.split(/\s+/).filter(Boolean).length,
            };
          }
        }
      }

      if (foundEntry) {
        setEntry({
          ...foundEntry,
          createdAt: new Date(foundEntry.createdAt),
          updatedAt: foundEntry.updatedAt ? new Date(foundEntry.updatedAt) : new Date(foundEntry.createdAt),
        });
        console.log('✅ Entry loaded for reading');
      } else {
        Alert.alert('Error', 'Journal entry not found');
        navigation.goBack();
      }
    } catch (error) {
      console.error('❌ Failed to load entry:', error);
      Alert.alert('Error', 'Failed to load journal entry');
      navigation.goBack();
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = () => {
    if (!entry) return;

    // Navigate to appropriate edit screen based on entry type
    if (entry.type === 'gratitude') {
      navigation.navigate('GratitudeJournal', { entry, isEditing: true });
    } else if (entry.type === 'advanced') {
      navigation.navigate('AdvancedJournal', { entry, isEditing: true });
    } else {
      navigation.navigate('NewEntryJournal', { entry, isEditing: true });
    }
  };

  const handleDelete = () => {
    if (!entry) return;

    // Use IOSJournalReadFooter's internal alert for iOS, or this one for Android
    if (Platform.OS === 'android') {
      Alert.alert(
        'Delete Entry',
        'Are you sure you want to delete this journal entry? This action cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: confirmDelete
          }
        ]
      );
    } else {
      // For iOS, just trigger the delete action (confirmation is handled in component)
      confirmDelete();
    }
  };

  const confirmDelete = async () => {
    if (!entry) return;

    try {
      // Remove from journalEntries
      const storedEntries = await AsyncStorage.getItem('journalEntries');
      if (storedEntries) {
        const entries = JSON.parse(storedEntries);
        const updatedEntries = entries.filter((e: any) => e.id !== entry.id);
        await AsyncStorage.setItem('journalEntries', JSON.stringify(updatedEntries));
      }

      // Also remove from therapeutic_journal_entries if it's a therapy session
      if (entry.type === 'therapeutic') {
        const therapeuticStored = await AsyncStorage.getItem('therapeutic_journal_entries');
        if (therapeuticStored) {
          const therapeuticEntries = JSON.parse(therapeuticStored);
          const updatedTherapeutic = therapeuticEntries.filter((e: any) => e.id !== entry.id);
          await AsyncStorage.setItem('therapeutic_journal_entries', JSON.stringify(updatedTherapeutic));
        }
      }

      Alert.alert('Deleted', 'Journal entry has been deleted successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (error) {
      console.error('❌ Failed to delete entry:', error);
      Alert.alert('Error', 'Failed to delete journal entry');
    }
  };

  const formatDate = (date: Date | string) => {
    const entryDate = typeof date === 'string' ? new Date(date) : date;
    return entryDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getThemeColor = (type?: string, mood?: number) => {
    // Enhanced app theme colors with 3-color gradients for depth
    if (type === 'newentry') return ['#4F46E5', '#7C3AED', '#EC4899']; // Deep indigo to purple to pink
    if (type === 'gratitude') return ['#059669', '#0891B2', '#6366F1']; // Emerald to cyan to indigo
    if (type === 'advanced') return ['#DC2626', '#EA580C', '#F59E0B']; // Red to orange to amber
    if (type === 'therapeutic') return ['#7C3AED', '#9333EA', '#C026D3']; // Purple to violet to fuchsia

    // Demo entry colors with enhanced gradients
    if (type === 'demo_newentry') return ['#4F46E5', '#7C3AED', '#EC4899']; // Deep indigo to purple to pink
    if (type === 'demo_gratitude') return ['#059669', '#0891B2', '#6366F1']; // Emerald to cyan to indigo
    if (type === 'demo_advanced') return ['#DC2626', '#EA580C', '#F59E0B']; // Red to orange to amber

    // Legacy types with enhanced gradients
    if (type === 'quick') return ['#7C2D12', '#DC2626', '#F97316']; // Brown to red to orange
    if (type === 'simple') return ['#1E40AF', '#3B82F6', '#06B6D4']; // Blue to light blue to cyan
    if (type === 'sample') return ['#BE185D', '#EC4899', '#F472B6']; // Deep pink to pink to light pink
    if (type === 'test') return ['#4F46E5', '#7C3AED', '#EC4899']; // Same as newentry for consistency

    // Enhanced mood-based gradients with more vibrant colors
    if (mood && mood >= 9) return ['#059669', '#10B981', '#34D399']; // Perfect: Vibrant green gradient
    if (mood && mood >= 8) return ['#0891B2', '#06B6D4', '#22D3EE']; // Amazing: Cyan gradient
    if (mood && mood >= 7) return ['#7C3AED', '#A855F7', '#C084FC']; // Great: Purple gradient
    if (mood && mood >= 6) return ['#DC2626', '#EF4444', '#F87171']; // Good: Red gradient
    if (mood && mood >= 5) return ['#EA580C', '#F97316', '#FB923C']; // Okay: Orange gradient
    if (mood && mood >= 4) return ['#CA8A04', '#EAB308', '#FACC15']; // Fair: Yellow gradient
    if (mood && mood >= 3) return ['#65A30D', '#84CC16', '#A3E635']; // Meh: Lime gradient
    if (mood && mood >= 2) return ['#0891B2', '#0EA5E9', '#38BDF8']; // Bad: Blue gradient
    if (mood && mood >= 1) return ['#6B7280', '#9CA3AF', '#D1D5DB']; // Terrible: Gray gradient

    // Default gradient
    return ['#6366F1', '#8B5CF6', '#C084FC']; // Default indigo gradient
  };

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

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!entry) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Entry not found</Text>
      </View>
    );
  }

  // ========== iOS RENDER (NEW) ==========
  if (Platform.OS === 'ios') {
    return (
      <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        <IOSJournalReadHeader
          date={entry.createdAt}
          entryType={entry.type}
        />

        <IOSJournalReadContent
          title={entry.title}
          content={entry.content}
          mood={entry.mood}
          tags={entry.tags}
          gratitude={entry.gratitude}
          aiInsight={entry.aiInsight}
          wordCount={entry.wordCount}
          entryType={entry.type}
        />

        <IOSJournalReadFooter
          onEdit={handleEdit}
          onDelete={confirmDelete}
          entryType={entry.type}
        />
      </View>
    );
  }

  // ========== ANDROID RENDER (EXISTING) ==========
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={getThemeColor(entry.type, entry.mood)[0]} />

      <LinearGradient
        colors={getThemeColor(entry.type, entry.mood)}
        style={[styles.header, { paddingTop: insets.top + 10 }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* Enhanced background shapes for depth */}
        <View style={styles.backgroundShapes}>
          <View style={styles.shape1} />
          <View style={styles.shape2} />
          <View style={styles.shape3} />
        </View>
        <Animated.View style={[styles.headerContent, { opacity: fadeAnim, paddingTop: 8 }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>
              {entry.type === 'gratitude' && '🙏 Reading Gratitude'}
              {entry.type === 'advanced' && '🚀 Reading Advanced'}
              {entry.type === 'newentry' && '📝 Reading Entry'}
              {entry.type === 'therapeutic' && '🧠 Therapy Session'}
              {!entry.type && '📖 Reading Journal'}
            </Text>
            <Text style={styles.headerSubtitle}>{formatDate(entry.createdAt)}</Text>
          </View>

          <View style={styles.headerActions}>
            {entry.type !== 'therapeutic' && (
              <TouchableOpacity style={styles.editButton} onPress={handleEdit}>
                <Text style={styles.editButtonText}>✏️</Text>
                <Text style={styles.actionLabel}>Edit</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
              <Text style={styles.deleteButtonText}>🗑️</Text>
              <Text style={styles.deleteLabel}>Delete</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </LinearGradient>

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>

          {/* Title / Session Banner */}
          {entry.type === 'therapeutic' ? (
            <View style={styles.therapyBanner}>
              <View style={styles.therapyBannerTop}>
                <Text style={styles.therapyBannerIcon}>🧠</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.therapyBannerTitle}>{entry.title}</Text>
                  {entry.tags?.[0] && (
                    <Text style={styles.therapyBannerCategory}>{entry.tags[0]}</Text>
                  )}
                </View>
                {entry.mood !== undefined && (
                  <View style={styles.therapyMoodPill}>
                    <Text style={styles.therapyMoodText}>
                      {['😢','😔','😐','😊','😄','🤩','😍','🥳','🚀','⭐'][entry.mood - 1] || '😐'} {entry.mood}/10
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.section}>
              <Text style={styles.entryTitle}>{entry.title}</Text>
            </View>
          )}

          {/* Content */}
          {entry.type === 'therapeutic' ? (
            <View style={styles.section}>
              {parseTherapeuticQA(entry.content).map((pair, index) => (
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
            <View style={styles.section}>
              <Text style={styles.contentText}>{entry.content}</Text>
            </View>
          )}

          {/* Mood & Energy — hidden for therapeutic (already shown in session banner) */}
          {entry.type !== 'therapeutic' && (entry.mood !== undefined || entry.energy !== undefined) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                Mood & Energy
              </Text>
              <View style={styles.moodEnergyContainer}>
                {entry.mood !== undefined && (
                  <View style={styles.moodItem}>
                    <Text style={styles.moodEmoji}>
                      {moodEmojis[entry.mood - 1]}
                    </Text>
                    <Text style={styles.moodText}>
                      {entry.mood}/10
                    </Text>
                  </View>
                )}
                {entry.energy !== undefined && (
                  <View style={styles.moodItem}>
                    <Text style={styles.energyText}>⚡ Energy: {entry.energy}/10</Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Gratitude (for gratitude journals or entries with gratitude) */}
          {entry.gratitude && entry.gratitude.some(item => item.trim().length > 0) && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                🙏 Gratitude
              </Text>
              {entry.gratitude.filter(item => item.trim().length > 0).map((item, index) => (
                <Text
                  key={index}
                  style={styles.gratitudeItem}
                >
                  • {item}
                </Text>
              ))}
            </View>
          )}

          {/* Highlight (for gratitude journals) */}
          {entry.highlight && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>✨ Today's Highlight</Text>
              <Text style={styles.highlightText}>{entry.highlight}</Text>
            </View>
          )}

          {/* Goals, Challenges, Achievements (for advanced journals) */}
          {entry.goals && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🎯 Goals</Text>
              <Text style={styles.advancedText}>{entry.goals}</Text>
            </View>
          )}

          {entry.challenges && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🧗 Challenges</Text>
              <Text style={styles.advancedText}>{entry.challenges}</Text>
            </View>
          )}

          {entry.achievements && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🏆 Achievements</Text>
              <Text style={styles.advancedText}>{entry.achievements}</Text>
            </View>
          )}

          {/* AI Insight (for advanced journals) */}
          {entry.aiInsight && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                🧠 AI Insight
              </Text>
              <View style={styles.insightContainer}>
                <Text style={styles.insightText}>
                  {entry.aiInsight}
                </Text>
              </View>
            </View>
          )}

          {/* Tags — hidden for therapeutic (category shown in session banner) */}
          {entry.type !== 'therapeutic' && entry.tags && entry.tags.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                🏷️ Tags
              </Text>
              <View style={styles.tagsContainer}>
                {entry.tags.map((tag, index) => (
                  <View key={index} style={styles.tag}>
                    <Text style={styles.tagText}>
                      {tag}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Metadata */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              📊 Details
            </Text>
            <Text style={styles.metadataText}>
              Word Count: {entry.wordCount}
            </Text>
            <Text style={styles.metadataText}>
              Created: {formatDate(entry.createdAt)}
            </Text>
            {entry.updatedAt && (
              <Text style={styles.metadataText}>
                Updated: {formatDate(entry.updatedAt)}
              </Text>
            )}
          </View>

          <View style={styles.bottomSpacing} />
        </ScrollView>
      </Animated.View>
    </View>
  );
};

// Original Styles (Keeping Android Styles, Removing unused iOS styles if needed, or keeping for safety)
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    fontSize: 16,
    color: '#64748B',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    position: 'relative',
    overflow: 'hidden',
  },
  backgroundShapes: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  shape1: {
    position: 'absolute',
    top: -50,
    right: -30,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  shape2: {
    position: 'absolute',
    top: 60,
    left: -40,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  shape3: {
    position: 'absolute',
    bottom: -20,
    right: 50,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    position: 'relative',
    zIndex: 1,
  },
  backButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 12,
  },
  editButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
    minWidth: 40,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  deleteButton: {
    backgroundColor: 'rgba(248, 250, 252, 0.95)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    minWidth: 44,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(220, 38, 38, 0.2)',
  },
  editButtonText: {
    fontSize: 12,
    marginBottom: 1,
  },
  deleteButtonText: {
    fontSize: 13,
    marginBottom: 1,
    transform: [{ scale: 1.1 }],
    opacity: 0.9,
  },
  actionLabel: {
    fontSize: 8,
    color: '#FFFFFF',
    fontWeight: '600',
    opacity: 0.9,
  },
  deleteLabel: {
    fontSize: 8,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  section: {
    marginBottom: 24,
  },
  entryTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1E293B',
    lineHeight: 36,
    marginBottom: 16,
  },
  contentText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 26,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 12,
  },
  moodEnergyContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  moodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 20,
    marginBottom: 8,
  },
  moodEmoji: {
    fontSize: 24,
    marginRight: 8,
  },
  moodText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
  energyText: {
    fontSize: 16,
    color: '#374151',
    fontWeight: '500',
  },
  gratitudeItem: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    marginBottom: 8,
  },
  highlightText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    fontStyle: 'italic',
  },
  advancedText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
  },
  insightContainer: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#8B5CF6',
  },
  insightText: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
    fontStyle: 'italic',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tag: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  tagText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  metadataText: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 4,
  },
  bottomSpacing: {
    height: 50,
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
  },
  therapyBannerCategory: {
    fontSize: 13,
    color: '#7C3AED',
    fontWeight: '500',
    textTransform: 'capitalize',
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
  },
  // Q&A cards
  qaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EDE9FE',
    overflow: 'hidden',
    elevation: 2,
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
  },
  qaQuestionText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#4C1D95',
    lineHeight: 22,
    flex: 1,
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
  },
});

export default JournalReadScreen;