import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  Platform,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';
import UnifiedDatabaseService from '../../services/UnifiedDatabaseService';
import OnDeviceRAGService from '../../services/onDeviceRAGService';
import RAGIndexManager from '../../services/RAGIndexManager';
import { getUserId } from '../../utils/getUserId';
import WellnessProbeService from '../../services/WellnessProbeService';
import { useWellnessCard } from '../../contexts/WellnessCardContext';

// iOS Entry Components  
import { IOSEntryHeader, IOSSaveFooter } from '../../components/journal/ios/entry';

const { width } = Dimensions.get('window');

// iOS Design Colors
const IOS_COLORS = {
  primary: '#10B981',
  secondary: '#059669',
  background: '#F0FDF4',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#D1FAE5',
};

const GratitudeJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const { showCard } = useWellnessCard();

  console.log('🙏 GratitudeJournalScreen - Mindful Reflection');

  const [entry, setEntry] = useState({
    gratitude1: '',
    gratitude2: '',
    gratitude3: '',
    reflection: '',
    highlight: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [currentStreak, setCurrentStreak] = useState(5); // Mock streak
  const [isEditing, setIsEditing] = useState(false);
  const [originalEntryId, setOriginalEntryId] = useState<string | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Check if we're editing an existing entry
    const params = route.params as any;
    if (params?.entry && params?.isEditing) {
      console.log('🙏 Loading gratitude entry for editing:', params.entry.id);
      setIsEditing(true);
      setOriginalEntryId(params.entry.id);

      // Parse gratitude array back to individual fields
      const gratitudeList = params.entry.gratitude || [];
      setEntry({
        gratitude1: gratitudeList[0] || '',
        gratitude2: gratitudeList[1] || '',
        gratitude3: gratitudeList[2] || '',
        reflection: params.entry.content || '',
        highlight: params.entry.highlight || '',
      });
    }

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    // Gentle pulse animation for mindfulness
    const pulse = () => {
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.02,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
      ]).start(() => pulse());
    };
    pulse();
  }, []);

  const gratitudePrompts = [
    "Something that made me smile today...",
    "A person I'm thankful for...",
    "A simple pleasure I enjoyed...",
    "An opportunity I had today...",
    "Something beautiful I noticed...",
    "A moment of peace I experienced...",
  ];

  const updateGratitude = (index: number, text: string) => {
    if (index === 1) setEntry(prev => ({ ...prev, gratitude1: text }));
    if (index === 2) setEntry(prev => ({ ...prev, gratitude2: text }));
    if (index === 3) setEntry(prev => ({ ...prev, gratitude3: text }));
  };

  const handleSave = async () => {
    if (!entry.gratitude1.trim() && !entry.gratitude2.trim() && !entry.gratitude3.trim()) {
      Alert.alert('Share Your Gratitude', 'Please add at least one thing you\'re grateful for.');
      return;
    }

    setIsLoading(true);
    try {
      const gratitudeList = [
        entry.gratitude1.trim(),
        entry.gratitude2.trim(),
        entry.gratitude3.trim(),
      ].filter(item => item.length > 0);

      const existingEntries = await AsyncStorage.getItem('journalEntries');
      const entries = existingEntries ? JSON.parse(existingEntries) : [];

      if (isEditing && originalEntryId) {
        // Update existing entry
        const entryIndex = entries.findIndex((e: any) => e.id === originalEntryId);
        if (entryIndex !== -1) {
          entries[entryIndex] = {
            ...entries[entryIndex],
            content: entry.reflection.trim() || 'Daily gratitude reflection',
            gratitude: gratitudeList,
            highlight: entry.highlight.trim(),
            updatedAt: new Date().toISOString(),
            wordCount: gratitudeList.join(' ').split(' ').length,
          };
        }
      } else {
        // Create new entry
        const journalEntry = {
          id: Date.now().toString(),
          title: 'Gratitude Practice',
          content: entry.reflection.trim() || 'Daily gratitude reflection',
          type: 'gratitude',
          mood: undefined,
          energy: undefined,
          tags: ['Gratitude', 'Mindfulness'],
          gratitude: gratitudeList,
          highlight: entry.highlight.trim(),
          weather: undefined,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          wordCount: gratitudeList.join(' ').split(' ').length,
          isFavorite: false,
        };
        entries.unshift(journalEntry);
      }

      await AsyncStorage.setItem('journalEntries', JSON.stringify(entries));

      // Save to SQLite journal_index for DataSummarizationService + DataContextBuilder
      try {
        const userId = await getUserId();
        if (userId) {
          const entryId = isEditing && originalEntryId ? originalEntryId : entries[0].id;
          const contentText = gratitudeList.join('. ');
          await UnifiedDatabaseService.saveJournalIndex({
            id: entryId,
            userId,
            journalType: 'gratitude',
            title: 'Gratitude Practice',
            contentPreview: contentText?.substring(0, 500) || '',
            wordCount: gratitudeList.join(' ').split(' ').length,
            createdAt: Date.now(),
          });

          // Index full gratitude content including highlight and reflection
          const fullContentParts = [
            `Gratitude Journal`,
            `Date: ${new Date().toLocaleDateString()}`,
            ``,
            `Things I'm grateful for:`,
            ...gratitudeList.map((g, i) => `${i + 1}. ${g}`),
          ];
          if (entry.highlight.trim()) {
            fullContentParts.push(``, `Today's highlight: ${entry.highlight.trim()}`);
          }
          if (entry.reflection.trim()) {
            fullContentParts.push(``, `Reflection: ${entry.reflection.trim()}`);
          }
          const fullContent = fullContentParts.join('\n');
          OnDeviceRAGService.addDocument(
            fullContent,
            'gratitude_journal',
            `gratitude_journal_${entryId}`,
            ['gratitude_journal', 'gratitude', 'mindfulness'],
            true,
            userId
          ).catch(e => console.warn('[GratitudeJournal] RAG index failed:', e));
          RAGIndexManager.queueRebuild(userId);
          setTimeout(() => {
            WellnessProbeService.checkAndRecommend(userId, 'journal', showCard, fullContent);
          }, 2000);
        }
      } catch (dbError) {
        console.warn('Failed to save journal to SQLite:', dbError);
      }

      Alert.alert(
        isEditing ? '🙏 Gratitude Updated!' : '🙏 Gratitude Saved!',
        isEditing
          ? 'Your gratitude practice has been updated successfully.'
          : `Beautiful! Your daily gratitude practice has been saved. Current streak: ${currentStreak + 1} days!`,
        [
          { text: isEditing ? 'Continue Editing' : 'Continue Practice', onPress: () => isEditing ? null : resetForm() },
          { text: 'View All Entries', onPress: () => navigation.goBack() },
        ]
      );
    } catch (error) {
      Alert.alert('Error', isEditing ? 'Failed to update gratitude entry' : 'Failed to save gratitude entry');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEntry({
      gratitude1: '',
      gratitude2: '',
      gratitude3: '',
      reflection: '',
      highlight: '',
    });
    setCurrentStreak(prev => prev + 1);
  };

  // ===== iOS RENDER =====
  if (Platform.OS === 'ios') {
    return (
      <SpeechProvider>
        <KeyboardAvoidingView
          style={iosStyles.container}
          behavior="padding"
        >
          <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

          {/* iOS Header */}
          <IOSEntryHeader
            title={isEditing ? 'Edit Gratitude' : 'Gratitude Journal'}
            subtitle="Mindful Daily Practice"
            accentColor={IOS_COLORS.primary}
            onBackPress={() => navigation.goBack()}
            rightElement={
              <View style={iosStyles.streakBadge}>
                <Text style={iosStyles.streakNumber}>{currentStreak}</Text>
                <Text style={iosStyles.streakLabel}>days</Text>
              </View>
            }
          />

          <Animated.View style={[iosStyles.content, { opacity: fadeAnim }]}>
            <ScrollView
              style={iosStyles.scrollContainer}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Introduction */}
              <View style={iosStyles.introCard}>
                <Text style={iosStyles.introIcon}>✨</Text>
                <Text style={iosStyles.introText}>
                  Take a moment to reflect on the good in your life.
                </Text>
              </View>

              {/* Three Things Section */}
              <View style={iosStyles.section}>
                <Text style={iosStyles.sectionTitle}>Three Things I'm Grateful For</Text>

                {[1, 2, 3].map((index) => (
                  <View key={index} style={iosStyles.gratitudeItem}>
                    <View style={iosStyles.gratitudeHeader}>
                      <View style={iosStyles.numberBadge}>
                        <Text style={iosStyles.numberText}>{index}</Text>
                      </View>
                      <Text style={iosStyles.gratitudePrompt}>
                        {gratitudePrompts[(index - 1) % gratitudePrompts.length]}
                      </Text>
                    </View>
                    <AdvancedSpeechInput
                      value={index === 1 ? entry.gratitude1 : index === 2 ? entry.gratitude2 : entry.gratitude3}
                      onChangeText={(text) => {
                        const field = index === 1 ? 'gratitude1' : index === 2 ? 'gratitude2' : 'gratitude3';
                        setEntry(prev => ({ ...prev, [field]: text }));
                      }}
                      placeholder="Type or speak your gratitude..."
                      multiline={true}
                      style={iosStyles.inputContainer}
                      inputId={`gratitude-${index}`}
                    />
                  </View>
                ))}
              </View>

              {/* Today's Highlight */}
              <View style={iosStyles.section}>
                <Text style={iosStyles.sectionTitle}>Today's Highlight</Text>
                <Text style={iosStyles.sectionDescription}>
                  What was the best part of your day?
                </Text>
                <AdvancedSpeechInput
                  value={entry.highlight}
                  onChangeText={(text) => setEntry(prev => ({ ...prev, highlight: text }))}
                  placeholder="The moment that made today special..."
                  multiline={true}
                  style={iosStyles.inputContainer}
                  inputId="gratitude-highlight"
                />
              </View>

              {/* Reflection */}
              <View style={iosStyles.section}>
                <Text style={iosStyles.sectionTitle}>Reflection (Optional)</Text>
                <Text style={iosStyles.sectionDescription}>
                  How do you feel after writing these gratitudes?
                </Text>
                <AdvancedSpeechInput
                  value={entry.reflection}
                  onChangeText={(text) => setEntry(prev => ({ ...prev, reflection: text }))}
                  placeholder="I feel grateful because..."
                  multiline={true}
                  style={iosStyles.inputContainer}
                  inputId="gratitude-reflection"
                />
              </View>

              <View style={iosStyles.bottomSpacing} />
            </ScrollView>
          </Animated.View>

          {/* iOS Save Footer */}
          <IOSSaveFooter
            onSave={handleSave}
            isLoading={isLoading}
            buttonText={isEditing ? 'Update Gratitude' : 'Save Gratitude Practice'}
            loadingText="Saving..."
            accentColor={IOS_COLORS.primary}
          />
        </KeyboardAvoidingView>
      </SpeechProvider>
    );
  }

  // ===== ANDROID RENDER =====
  return (
    <SpeechProvider>
      <KeyboardAvoidingView
        style={styles.container}
        behavior="height"
      >
        <StatusBar barStyle="light-content" backgroundColor="#10B981" />

        <LinearGradient
          colors={['#10B981', '#059669']}
          style={[styles.header, { paddingTop: insets.top + 10 }]}
        >
          <Animated.View style={[styles.headerContent, { opacity: fadeAnim, transform: [{ scale: pulseAnim }], paddingTop: 8 }]}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.backButtonText}>← Back</Text>
            </TouchableOpacity>

            <View style={styles.headerCenter}>
              <Text style={styles.headerTitle}>{isEditing ? '✏️ Edit Gratitude' : '🙏 Gratitude Journal'}</Text>
              <Text style={styles.headerSubtitle}>Mindful Daily Practice</Text>
            </View>

            <View style={styles.headerRight}>
              <View style={styles.streakContainer}>
                <Text style={styles.streakNumber}>{currentStreak}</Text>
                <Text style={styles.streakLabel}>day streak</Text>
              </View>
            </View>
          </Animated.View>
        </LinearGradient>

        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          <ScrollView
            style={styles.scrollContainer}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Introduction */}
            <View style={styles.introCard}>
              <Text style={styles.introIcon}>✨</Text>
              <Text style={styles.introText}>
                Take a moment to reflect on the good in your life. Gratitude practice has been shown to improve mood and overall well-being.
              </Text>
            </View>

            {/* Three Things Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Three Things I'm Grateful For Today</Text>

              {[1, 2, 3].map((index) => (
                <View key={index} style={styles.gratitudeItem}>
                  <View style={styles.gratitudeHeader}>
                    <Text style={styles.gratitudeNumber}>{index}.</Text>
                    <Text style={styles.gratitudePrompt}>
                      {gratitudePrompts[(index - 1) % gratitudePrompts.length]}
                    </Text>
                  </View>
                  <AdvancedSpeechInput
                    value={index === 1 ? entry.gratitude1 : index === 2 ? entry.gratitude2 : entry.gratitude3}
                    onChangeText={(text) => {
                      const field = index === 1 ? 'gratitude1' : index === 2 ? 'gratitude2' : 'gratitude3';
                      setEntry(prev => ({ ...prev, [field]: text }));
                    }}
                    placeholder="Type or speak your gratitude here..."
                    multiline={true}
                    style={styles.gratitudeInputContainer}
                    inputId={`gratitude-${index}`}
                  />
                </View>
              ))}
            </View>

            {/* Today's Highlight */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>✨ Today's Highlight</Text>
              <Text style={styles.sectionDescription}>
                What was the best part of your day?
              </Text>
              <AdvancedSpeechInput
                value={entry.highlight}
                onChangeText={(text) => setEntry(prev => ({ ...prev, highlight: text }))}
                placeholder="The moment that made today special..."
                multiline={true}
                style={styles.highlightInput}
                inputId="gratitude-highlight"
              />
            </View>

            {/* Reflection */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>💭 Reflection (Optional)</Text>
              <Text style={styles.sectionDescription}>
                How do you feel after writing these gratitudes?
              </Text>
              <AdvancedSpeechInput
                value={entry.reflection}
                onChangeText={(text) => setEntry(prev => ({ ...prev, reflection: text }))}
                placeholder="I feel grateful because..."
                multiline={true}
                style={styles.reflectionInput}
                inputId="gratitude-reflection"
              />
            </View>

            <View style={styles.bottomSpacing} />
          </ScrollView>
        </Animated.View>

        <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
          <TouchableOpacity
            style={[styles.saveButton, isLoading && styles.disabledButton]}
            onPress={handleSave}
            disabled={isLoading}
          >
            <LinearGradient
              colors={isLoading ? ['#94A3B8', '#64748B'] : ['#10B981', '#059669']}
              style={styles.saveButtonGradient}
            >
              <Text style={styles.saveButtonText}>
                {isLoading ? (isEditing ? 'Updating...' : 'Saving Gratitude...') : (isEditing ? '🙏 Update Gratitude' : '🙏 Save Gratitude Practice')}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SpeechProvider>
  );
};

// ===== iOS STYLES =====
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  content: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  streakBadge: {
    alignItems: 'center',
    backgroundColor: `${IOS_COLORS.primary}15`,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  streakNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: IOS_COLORS.primary,
    fontFamily: 'System',
  },
  streakLabel: {
    fontSize: 10,
    color: IOS_COLORS.primary,
    fontFamily: 'System',
  },
  introCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  introIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  introText: {
    flex: 1,
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    lineHeight: 20,
    fontFamily: 'System',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 12,
    fontFamily: 'System',
  },
  sectionDescription: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    marginBottom: 12,
    fontFamily: 'System',
  },
  gratitudeItem: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  gratitudeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  numberBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: IOS_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  numberText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  gratitudePrompt: {
    flex: 1,
    fontSize: 13,
    color: IOS_COLORS.textMuted,
    fontStyle: 'italic',
    fontFamily: 'System',
  },
  inputContainer: {
    backgroundColor: 'transparent',
    margin: 0,
  },
  bottomSpacing: {
    height: 100,
  },
});

// ===== ANDROID STYLES =====

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0FDF4',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  headerRight: {
    alignItems: 'center',
  },
  streakContainer: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  streakNumber: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  streakLabel: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 10,
    fontWeight: '500',
  },
  content: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  introCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#D1FAE5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  introIcon: {
    fontSize: 28,
    marginRight: 16,
  },
  introText: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#059669',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
    fontStyle: 'italic',
  },
  gratitudeItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#D1FAE5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  gratitudeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  gratitudeNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10B981',
    marginRight: 12,
    width: 24,
  },
  gratitudePrompt: {
    flex: 1,
    fontSize: 14,
    color: '#6B7280',
    fontStyle: 'italic',
  },
  gratitudeInputContainer: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
    elevation: 0,
  },
  gratitudeInput: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 22,
    minHeight: 50,
    backgroundColor: 'transparent',
  },
  highlightInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#D1FAE5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  highlightInputText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 22,
    minHeight: 80,
    backgroundColor: 'transparent',
  },
  reflectionInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#D1FAE5',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 0,
    marginBottom: 0,
    marginLeft: 0,
    marginRight: 0,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  reflectionInputText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 22,
    minHeight: 100,
    backgroundColor: 'transparent',
  },
  bottomSpacing: {
    height: 120,
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#D1FAE5',
  },
  saveButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  disabledButton: {
    opacity: 0.7,
  },
  saveButtonGradient: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});

export default GratitudeJournalScreen;