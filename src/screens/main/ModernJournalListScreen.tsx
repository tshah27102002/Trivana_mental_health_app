import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  TextInput,
  RefreshControl,
  Alert,
  Modal,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { JournalStackParamList } from '../../types/navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { therapeuticPrompts } from '../../data/therapeuticPrompts';

// iOS Components
import {
  IOSJournalHeader,
  IOSJournalFilters,
  IOSJournalCreateModal,
  IOSJournalEmptyState,
  IOSJournalFAB,
} from '../../components/journal/ios';

const { width } = Dimensions.get('window');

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
  createdAt: string | Date;
  updatedAt?: string | Date;
  wordCount: number;
  isFavorite?: boolean;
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
  // Type-specific pastel backgrounds
  newentryBg: '#EDE9FE',
  newentryIcon: '#6366F1',
  gratitudeBg: '#D1FAE5',
  gratitudeIcon: '#10B981',
  advancedBg: '#FEF3C7',
  advancedIcon: '#F59E0B',
  therapeuticBg: '#F3E8FF',
  therapeuticIcon: '#9333EA',
  defaultBg: '#DBEAFE',
  defaultIcon: '#3B82F6',
};

const ModernJournalListScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const fabScale = useRef(new Animated.Value(1)).current;

  const filters = ['All', 'Journal', 'Gratitude', 'Advanced', 'Therapy', 'This Week', 'This Month', 'Happy'];
  const moodEmojis = ['😢', '😔', '😐', '😊', '😄', '🤩', '😍', '🥳', '🚀', '⭐'];

  useEffect(() => {
    console.log('ModernJournalListScreen mounted');
    console.log('Navigation object:', navigation);
    console.log('Navigation state:', navigation.getState());
    console.log('Available routes:', navigation.getState()?.routes);
    console.log('Route names:', navigation.getState()?.routeNames);

    // Test if navigation methods exist
    console.log('Navigation.navigate exists:', typeof navigation.navigate === 'function');
    console.log('Navigation.push exists:', typeof navigation.push === 'function');

    loadEntries();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  // Reload entries when screen comes back into focus
  useFocusEffect(
    useCallback(() => {
      console.log('🔄 Screen focused - reloading entries');
      loadEntries();
    }, [])
  );

  const loadEntries = async () => {
    setIsLoading(true);
    try {
      console.log('📖 Loading journal entries from storage...');

      // Load regular, demo, and therapeutic entries in parallel
      const [storedEntries, demoEntries, therapeuticEntries] = await Promise.all([
        AsyncStorage.getItem('journalEntries'),
        AsyncStorage.getItem('demoJournalEntries'),
        AsyncStorage.getItem('therapeutic_journal_entries'),
      ]);

      let entries: JournalEntry[] = [];

      // Load regular entries (newentry, advanced, gratitude)
      if (storedEntries) {
        const parsedEntries = JSON.parse(storedEntries);
        const regularEntries = parsedEntries.map((entry: any) => ({
          ...entry,
          createdAt: new Date(entry.createdAt),
          updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(entry.createdAt),
          isFavorite: entry.isFavorite || false,
          tags: entry.tags || [],
        }));
        entries = [...entries, ...regularEntries];
      }

      // Load demo entries
      if (demoEntries) {
        const parsedDemoEntries = JSON.parse(demoEntries);
        const demoJournalEntries = parsedDemoEntries.map((entry: any) => ({
          ...entry,
          createdAt: new Date(entry.createdAt),
          updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(entry.createdAt),
          isFavorite: entry.isFavorite || false,
          tags: entry.tags || [],
          isDemoEntry: true,
        }));
        entries = [...entries, ...demoJournalEntries];
      }

      // Load therapeutic journal sessions (saved separately)
      if (therapeuticEntries) {
        const parsedTherapeutic = JSON.parse(therapeuticEntries);
        const existingIds = new Set(entries.map((e: any) => e.id));
        const therapeuticJournalEntries = parsedTherapeutic
          .filter((e: any) => !existingIds.has(e.id)) // skip if already in journalEntries
          .map((e: any) => {
            // Build a readable Q&A preview from responses (use questions if stored, else look up from prompt)
            const prompt = therapeuticPrompts.find(p => p.id === e.promptId);
            const qaPairs = e.responses
              ? Object.keys(e.responses)
                  .sort((a: string, b: string) => parseInt(a) - parseInt(b))
                  .map((key: string, idx: number) => {
                    const question =
                      e.questions?.[key] ||
                      prompt?.questions[idx] ||
                      `Question ${idx + 1}`;
                    return `Q: ${question}\nA: ${e.responses[key]}`;
                  })
                  .join('\n\n')
              : '';
            const content = [
              `Category: ${(e.category || '').replace(/_/g, ' ')}`,
              qaPairs,
            ].filter(Boolean).join('\n');
            return {
              id: e.id,
              title: e.promptTitle || 'Therapy Session',
              content,
              type: 'therapeutic',
              mood: e.moodBefore,
              tags: e.category ? [e.category.replace(/_/g, ' ')] : [],
              gratitude: [],
              createdAt: new Date(e.completedAt || Date.now()),
              updatedAt: new Date(e.completedAt || Date.now()),
              wordCount: content.split(/\s+/).filter(Boolean).length,
              isFavorite: false,
            };
          });
        entries = [...entries, ...therapeuticJournalEntries];
      }

      // Sort by creation date (newest first)
      entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      console.log(`📚 Loaded ${entries.length} total entries (${entries.filter((e: any) => e.type === 'therapeutic').length} therapeutic)`);
      setEntries(entries);
    } catch (error) {
      console.error('❌ Failed to load entries:', error);
      Alert.alert('Error', 'Failed to load journal entries');
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEntries();
    setRefreshing(false);
  };

  const filteredEntries = entries.filter(entry => {
    const matchesSearch = entry.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (entry.tags && entry.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase())));

    if (!matchesSearch) return false;

    switch (selectedFilter) {
      case 'Journal':
        return entry.type === 'newentry' || entry.type === 'demo_newentry';
      case 'Gratitude':
        return entry.type === 'gratitude' || entry.type === 'demo_gratitude';
      case 'Advanced':
        return entry.type === 'advanced' || entry.type === 'demo_advanced';
      case 'Therapy':
        return entry.type === 'therapeutic';
      case 'This Week':
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        return entry.createdAt >= weekAgo;
      case 'This Month':
        const monthAgo = new Date();
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return entry.createdAt >= monthAgo;
      case 'Happy':
        return entry.mood >= 7;
      default:
        return true;
    }
  });

  const formatDate = (date: Date | string) => {
    const entryDate = typeof date === 'string' ? new Date(date) : date;
    const now = new Date();

    // Compare dates only (ignore time) by normalizing to midnight
    const entryDateOnly = new Date(entryDate.getFullYear(), entryDate.getMonth(), entryDate.getDate());
    const nowDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const diffTime = Math.abs(nowDateOnly.getTime() - entryDateOnly.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays <= 7) return `${diffDays} days ago`;
    return entryDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const handleCreatePress = () => {
    console.log('🔥 PLUS BUTTON PRESSED! 🔥');

    // Immediate visual feedback with animation
    Animated.sequence([
      Animated.timing(fabScale, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(fabScale, {
        toValue: 1.1,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(fabScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    // Show modal for journal type selection
    setShowCreateModal(true);
    console.log('Plus button activated - Modal opening now!');
  };

  const navigateToJournalType = (type: 'newentry' | 'gratitude' | 'advanced') => {
    console.log('🎯 NAVIGATION BUTTON PRESSED:', type);

    // Close modal immediately
    setShowCreateModal(false);

    // Navigate with proper error handling
    try {
      console.log('🚀 Starting navigation...');

      if (type === 'newentry') {
        console.log('→ Going to New Entry Journal');
        navigation.navigate('NewEntryJournal');
      } else if (type === 'gratitude') {
        console.log('→ Going to Gratitude Journal');
        navigation.navigate('GratitudeJournal');
      } else if (type === 'advanced') {
        console.log('→ Going to Advanced Journal');
        navigation.navigate('AdvancedJournal');
      }

      console.log('✅ Navigation command sent successfully');

    } catch (error) {
      console.error('❌ Navigation failed:', error);
      Alert.alert('Error', 'Could not open journal. Please try again.');

      // Re-open modal if navigation fails
      setShowCreateModal(true);
    }
  };

  const navigateToAnalytics = () => {
    console.log('Navigating to analytics');
    try {
      navigation.navigate('JournalAnalytics');
    } catch (error) {
      console.error('Analytics navigation error:', error);
      Alert.alert('Navigation Error', 'Could not navigate to analytics');
    }
  };

  const navigateToSwipe = () => {
    console.log('Navigating to swipe');
    try {
      navigation.navigate('JournalSwipe');
    } catch (error) {
      console.error('Swipe navigation error:', error);
      Alert.alert('Navigation Error', 'Could not navigate to swipe screen');
    }
  };

  const navigateToFavorites = () => {
    console.log('Navigating to favorites');
    try {
      navigation.navigate('FavoritesJournal');
    } catch (error) {
      console.error('Favorites navigation error:', error);
      Alert.alert('Navigation Error', 'Could not navigate to favorites');
    }
  };

  const handleDeleteEntry = async (entryId: string, entryTitle: string) => {
    Alert.alert(
      '🗑️ Delete Entry',
      `Are you sure you want to delete "${entryTitle}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => confirmDeleteEntry(entryId)
        }
      ]
    );
  };

  const confirmDeleteEntry = async (entryId: string) => {
    try {
      // Remove from journalEntries
      const storedEntries = await AsyncStorage.getItem('journalEntries');
      if (storedEntries) {
        const entries = JSON.parse(storedEntries);
        const updatedEntries = entries.filter((e: any) => e.id !== entryId);
        await AsyncStorage.setItem('journalEntries', JSON.stringify(updatedEntries));
      }

      // Also remove from therapeutic_journal_entries
      const therapeuticStored = await AsyncStorage.getItem('therapeutic_journal_entries');
      if (therapeuticStored) {
        const therapeuticEntries = JSON.parse(therapeuticStored);
        const updatedTherapeutic = therapeuticEntries.filter((e: any) => e.id !== entryId);
        await AsyncStorage.setItem('therapeutic_journal_entries', JSON.stringify(updatedTherapeutic));
      }

      // Reload entries to update the UI
      await loadEntries();

      Alert.alert('✅ Deleted', 'Journal entry has been deleted successfully.');
    } catch (error) {
      console.error('❌ Failed to delete entry:', error);
      Alert.alert('Error', 'Failed to delete journal entry');
    }
  };

  const getCardColor = (mood?: number, type?: string) => {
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
    if (!mood) return ['#6366F1', '#8B5CF6', '#C084FC']; // Default indigo gradient
    if (mood >= 9) return ['#059669', '#10B981', '#34D399']; // Perfect: Vibrant green gradient
    if (mood >= 8) return ['#0891B2', '#06B6D4', '#22D3EE']; // Amazing: Cyan gradient
    if (mood >= 7) return ['#7C3AED', '#A855F7', '#C084FC']; // Great: Purple gradient
    if (mood >= 6) return ['#DC2626', '#EF4444', '#F87171']; // Good: Red gradient
    if (mood >= 5) return ['#EA580C', '#F97316', '#FB923C']; // Okay: Orange gradient
    if (mood >= 4) return ['#CA8A04', '#EAB308', '#FACC15']; // Fair: Yellow gradient
    if (mood >= 3) return ['#65A30D', '#84CC16', '#A3E635']; // Meh: Lime gradient
    if (mood >= 2) return ['#0891B2', '#0EA5E9', '#38BDF8']; // Bad: Blue gradient
    return ['#6B7280', '#9CA3AF', '#D1D5DB']; // Terrible: Gray gradient
  };

  // iOS type styling helper
  const getIOSTypeInfo = (type?: string) => {
    switch (type) {
      case 'newentry':
      case 'demo_newentry':
        return { bg: IOS_COLORS.newentryBg, icon: IOS_COLORS.newentryIcon, emoji: '📝' };
      case 'gratitude':
      case 'demo_gratitude':
        return { bg: IOS_COLORS.gratitudeBg, icon: IOS_COLORS.gratitudeIcon, emoji: '🙏' };
      case 'advanced':
      case 'demo_advanced':
        return { bg: IOS_COLORS.advancedBg, icon: IOS_COLORS.advancedIcon, emoji: '🚀' };
      case 'therapeutic':
        return { bg: IOS_COLORS.therapeuticBg, icon: IOS_COLORS.therapeuticIcon, emoji: '🧠' };
      default:
        return { bg: IOS_COLORS.defaultBg, icon: IOS_COLORS.defaultIcon, emoji: '📝' };
    }
  };

  // iOS Entry Card Render
  const renderIOSEntry = (entry: JournalEntry, index: number) => {
    const inputRange = [-1, 0, index * 120, (index + 2) * 120];
    const scale = scrollY.interpolate({
      inputRange,
      outputRange: [1, 1, 1, 0.8],
      extrapolate: 'clamp',
    });

    const opacity = scrollY.interpolate({
      inputRange,
      outputRange: [1, 1, 1, 0.6],
      extrapolate: 'clamp',
    });

    const typeInfo = getIOSTypeInfo(entry.type);

    return (
      <Animated.View
        key={entry.id}
        style={[
          styles.iosEntryCard,
          {
            transform: [{ scale }],
            opacity,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => {
            console.log('📖 Navigating to read entry:', entry.id);
            navigation.navigate('JournalRead', { entryId: entry.id });
          }}
          style={styles.iosEntryTouchable}
        >
          {/* Type indicator with pastel background */}
          <View style={[styles.iosTypeContainer, { backgroundColor: typeInfo.bg }]}>
            <Text style={styles.iosTypeEmoji}>{typeInfo.emoji}</Text>
          </View>

          {/* Content */}
          <View style={styles.iosEntryContent}>
            <View style={styles.iosEntryHeader}>
              <Text style={styles.iosEntryTitle} numberOfLines={1}>
                {entry.title}
              </Text>
              <View style={styles.iosEntryMeta}>
                {entry.mood !== undefined && (
                  <Text style={styles.iosMoodEmoji}>{moodEmojis[entry.mood]}</Text>
                )}
              </View>
            </View>

            <Text style={styles.iosEntryDate}>{formatDate(entry.createdAt)}</Text>
            <Text style={styles.iosEntryPreview} numberOfLines={2}>
              {entry.content}
            </Text>

            {/* Tags */}
            {entry.tags && entry.tags.length > 0 && (
              <View style={styles.iosTagsRow}>
                {entry.tags.slice(0, 2).map((tag) => (
                  <View key={tag} style={styles.iosTag}>
                    <Text style={styles.iosTagText}>{tag}</Text>
                  </View>
                ))}
                {entry.tags.length > 2 && (
                  <Text style={styles.iosMoreTags}>+{entry.tags.length - 2}</Text>
                )}
              </View>
            )}
          </View>

          {/* Actions */}
          <View style={styles.iosEntryActions}>
            {entry.type !== 'therapeutic' && (
              <TouchableOpacity
                style={styles.iosActionButton}
                onPress={(e) => {
                  e.stopPropagation();
                  if (entry.type === 'gratitude') {
                    navigation.navigate('GratitudeJournal', { entry, isEditing: true });
                  } else if (entry.type === 'advanced') {
                    navigation.navigate('AdvancedJournal', { entry, isEditing: true });
                  } else {
                    navigation.navigate('NewEntryJournal', { entry, isEditing: true });
                  }
                }}
              >
                <Text style={styles.iosActionIcon}>✏️</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.iosActionButton, styles.iosDeleteButton]}
              onPress={(e) => {
                e.stopPropagation();
                handleDeleteEntry(entry.id, entry.title);
              }}
            >
              <Text style={styles.iosActionIcon}>🗑️</Text>
            </TouchableOpacity>
          </View>

          {/* Gratitude badge */}
          {entry.gratitude && entry.gratitude.some(item => item.length > 0) && (
            <View style={styles.iosGratitudeBadge}>
              <Text style={styles.iosGratitudeBadgeText}>🙏</Text>
            </View>
          )}
        </TouchableOpacity>
      </Animated.View>
    );
  };

  // Android Entry Card Render (Original)
  const renderEntry = (entry: JournalEntry, index: number) => {
    const inputRange = [-1, 0, index * 120, (index + 2) * 120];
    const scale = scrollY.interpolate({
      inputRange,
      outputRange: [1, 1, 1, 0.8],
      extrapolate: 'clamp',
    });

    const opacity = scrollY.interpolate({
      inputRange,
      outputRange: [1, 1, 1, 0.6],
      extrapolate: 'clamp',
    });

    return (
      <Animated.View
        key={entry.id}
        style={[
          styles.entryCard,
          {
            transform: [{ scale }],
            opacity,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            console.log('📖 Navigating to read entry:', entry.id);
            navigation.navigate('JournalRead', { entryId: entry.id });
          }}
        >
          <LinearGradient
            colors={getCardColor(entry.mood, entry.type)}
            style={styles.cardGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleContainer}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {entry.title}
                </Text>
                <Text style={styles.cardDate}>{formatDate(entry.createdAt)}</Text>
              </View>
              <View style={styles.cardMeta}>
                {entry.mood !== undefined && (
                  <Text style={styles.moodEmoji}>{moodEmojis[entry.mood]}</Text>
                )}
                {entry.weather && <Text style={styles.weatherEmoji}>{entry.weather}</Text>}
                {entry.type && (
                  <Text style={styles.typeIndicator}>
                    {entry.type === 'newentry' && '📝'}
                    {entry.type === 'gratitude' && '🙏'}
                    {entry.type === 'advanced' && '🚀'}
                    {entry.type === 'therapeutic' && '🧠'}
                    {entry.type === 'quick' && '⚡'}
                    {entry.type === 'simple' && '📝'}
                    {entry.type === 'sample' && '👋'}
                  </Text>
                )}
              </View>
            </View>

            <Text style={styles.cardContent} numberOfLines={3}>
              {entry.content}
            </Text>

            <View style={styles.cardFooter}>
              <View style={styles.tagsContainer}>
                {entry.tags && entry.tags.slice(0, 2).map((tag) => (
                  <View key={tag} style={styles.tag}>
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))}
                {entry.tags && entry.tags.length > 2 && (
                  <Text style={styles.moreTagsText}>+{entry.tags.length - 2}</Text>
                )}
              </View>
              <View style={styles.cardActions}>
                {entry.type !== 'therapeutic' && (
                  <TouchableOpacity
                    style={styles.editActionButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      console.log('✏️ Edit button pressed for entry:', entry.id);
                      if (entry.type === 'gratitude') {
                        navigation.navigate('GratitudeJournal', { entry, isEditing: true });
                      } else if (entry.type === 'advanced') {
                        navigation.navigate('AdvancedJournal', { entry, isEditing: true });
                      } else {
                        navigation.navigate('NewEntryJournal', { entry, isEditing: true });
                      }
                    }}
                  >
                    <Text style={styles.editActionIcon}>✏️</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.deleteActionButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    console.log('🗑️ Delete button pressed for entry:', entry.id);
                    handleDeleteEntry(entry.id, entry.title);
                  }}
                >
                  <Text style={styles.deleteActionIcon}>🗑️</Text>
                </TouchableOpacity>
              </View>
            </View>

            {entry.gratitude && entry.gratitude.some(item => item.length > 0) && (
              <View style={styles.gratitudeBadge}>
                <Text style={styles.gratitudeBadgeText}>🙏 Grateful</Text>
              </View>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    );
  };
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [1, 0.9],
    extrapolate: 'clamp',
  });

  // ============ iOS RENDER ============
  if (Platform.OS === 'ios') {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

        {/* iOS Header */}
        <IOSJournalHeader
          entryCount={entries.length}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSwipePress={navigateToSwipe}
          onFavoritesPress={navigateToFavorites}
          onAnalyticsPress={navigateToAnalytics}
          onTherapyPress={() => navigation.navigate('TherapeuticJournal')}
        />

        {/* iOS Filters */}
        <IOSJournalFilters
          filters={filters}
          selectedFilter={selectedFilter}
          onFilterSelect={setSelectedFilter}
        />

        {/* iOS Content */}
        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          {filteredEntries.length === 0 ? (
            <IOSJournalEmptyState
              isSearching={searchQuery.length > 0}
              onCreatePress={() => setShowCreateModal(true)}
            />
          ) : (
            <Animated.ScrollView
              style={styles.entriesList}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                { useNativeDriver: true }
              )}
              scrollEventThrottle={16}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
              }
            >
              {filteredEntries.map((entry, index) => renderIOSEntry(entry, index))}
              <View style={styles.bottomSpacing} />
            </Animated.ScrollView>
          )}
        </Animated.View>

        {/* iOS FAB */}
        <IOSJournalFAB
          onPress={handleCreatePress}
          onLongPress={() => navigation.navigate('SimpleJournalEntry' as any)}
          scale={fabScale}
        />

        {/* iOS Create Modal */}
        <IOSJournalCreateModal
          visible={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSelectType={navigateToJournalType}
        />
      </View>
    );
  }

  // ============ ANDROID RENDER ============
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#6366F1" translucent />

      <Animated.View style={[styles.header, { opacity: headerOpacity }]}>
        <LinearGradient
          colors={['#6366F1', '#8B5CF6', '#EC4899']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.headerGradient, { paddingTop: insets.top }]}
        >
          {/* App theme background shapes */}
          <View style={styles.backgroundShapes}>
            <View style={styles.shape1} />
            <View style={styles.shape2} />
            <View style={styles.shape3} />
          </View>

          <View style={[styles.headerContent, { paddingTop: 20 }]}>
            <View style={styles.headerTop}>
              <TouchableOpacity style={styles.headerButton} onPress={navigateToSwipe}>
                <Text style={styles.headerButtonText}>💫 Swipe</Text>
              </TouchableOpacity>
              <View style={styles.headerCenter}>
                <Text style={styles.headerTitle}>My Journal</Text>
                <Text style={styles.headerSubtitle}>
                  {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
                </Text>
              </View>
              <TouchableOpacity style={styles.headerButton} onPress={navigateToFavorites}>
                <Text style={styles.headerButtonText}>❤️ Favs</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.headerSecondRow}>
              <TouchableOpacity style={styles.headerButton} onPress={navigateToAnalytics}>
                <Text style={styles.headerButtonText}>📊 Stats</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerButton}
                onPress={() => navigation.navigate('TherapeuticJournal')}
              >
                <Text style={styles.headerButtonText}>🧠 Therapy</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search your thoughts..."
              placeholderTextColor="rgba(255, 255, 255, 0.7)"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </LinearGradient>
      </Animated.View>

      <View style={styles.filtersContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {filters.map((filter) => (
            <TouchableOpacity
              key={filter}
              style={[
                styles.filterButton,
                selectedFilter === filter && styles.activeFilterButton,
              ]}
              onPress={() => setSelectedFilter(filter)}
            >
              <Text style={[
                styles.filterText,
                selectedFilter === filter && styles.activeFilterText,
              ]}>
                {filter}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {filteredEntries.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateEmoji}>📝</Text>
            <Text style={styles.emptyStateTitle}>
              {searchQuery ? 'No matching entries' : 'Start your journal journey'}
            </Text>
            <Text style={styles.emptyStateSubtitle}>
              {searchQuery
                ? 'Try adjusting your search or filter'
                : 'Capture your thoughts, feelings, and memories'
              }
            </Text>
            {!searchQuery && (
              <TouchableOpacity
                style={styles.createFirstEntryButton}
                onPress={() => {
                  console.log('📝 "Write your first entry" button pressed!');
                  setShowCreateModal(true);
                }}
              >
                <LinearGradient
                  colors={['#6366F1', '#8B5CF6']}
                  style={styles.createButtonGradient}
                >
                  <Text style={styles.createButtonText}>Write your first entry</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <Animated.ScrollView
            style={styles.entriesList}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: true }
            )}
            scrollEventThrottle={16}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {filteredEntries.map((entry, index) => renderEntry(entry, index))}
            <View style={styles.bottomSpacing} />
          </Animated.ScrollView>
        )}
      </Animated.View>

      {/* Plus Button - Always Visible */}
      <TouchableOpacity
        style={[styles.fabNew, { transform: [{ scale: fabScale }] }]}
        onPress={() => {
          console.log('🔥 PLUS BUTTON PRESSED! 🔥');
          handleCreatePress();
        }}
        activeOpacity={0.8}
        onLongPress={() => {
          console.log('Long press detected - Direct navigation to simple journal');
          navigation.navigate('SimpleJournalEntry' as any);
        }}
      >
        <Text style={styles.fabTextNew}>+</Text>
      </TouchableOpacity>

      {/* Create Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          console.log('Modal onRequestClose called');
          setShowCreateModal(false);
        }}
        onShow={() => console.log('✅ Modal is now showing - You should see journal options')}
        onDismiss={() => console.log('❌ Modal dismissed')}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>✨ Create New Entry</Text>
            <Text style={styles.modalSubtitle}>Choose your journaling experience</Text>

            <TouchableOpacity
              style={styles.modalOption}
              activeOpacity={0.8}
              onPress={() => {
                console.log('📝 NEW ENTRY BUTTON PRESSED IN MODAL!');
                navigateToJournalType('newentry');
              }}
            >
              <LinearGradient
                colors={['#3B82F6', '#1D4ED8']}
                style={styles.modalOptionGradient}
              >
                <Text style={styles.modalOptionIcon}>📝</Text>
                <View style={styles.modalOptionText}>
                  <Text style={styles.modalOptionTitle}>New Entry</Text>
                  <Text style={styles.modalOptionDescription}>
                    Simple and clean - title, description, and mood
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalOption}
              activeOpacity={0.8}
              onPress={() => {
                console.log('🙏 GRATITUDE BUTTON PRESSED IN MODAL!');
                navigateToJournalType('gratitude');
              }}
            >
              <LinearGradient
                colors={['#10B981', '#059669']}
                style={styles.modalOptionGradient}
              >
                <Text style={styles.modalOptionIcon}>🙏</Text>
                <View style={styles.modalOptionText}>
                  <Text style={styles.modalOptionTitle}>Gratitude Journal</Text>
                  <Text style={styles.modalOptionDescription}>
                    Daily gratitude practice with mindful reflection
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalOption}
              activeOpacity={0.8}
              onPress={() => {
                console.log('🚀 ADVANCED BUTTON PRESSED IN MODAL!');
                navigateToJournalType('advanced');
              }}
            >
              <LinearGradient
                colors={['#8B5CF6', '#7C3AED']}
                style={styles.modalOptionGradient}
              >
                <Text style={styles.modalOptionIcon}>🚀</Text>
                <View style={styles.modalOptionText}>
                  <Text style={styles.modalOptionTitle}>Advanced Journal</Text>
                  <Text style={styles.modalOptionDescription}>
                    AI insights, voice notes, analytics, and premium features
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => {
                console.log('❌ CANCEL BUTTON PRESSED IN MODAL!');
                setShowCreateModal(false);
              }}
            >
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    zIndex: 10,
  },
  headerGradient: {
    paddingHorizontal: 20,
    paddingBottom: 20,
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
    marginBottom: 20,
    position: 'relative',
    zIndex: 1,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSecondRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 12,
    gap: 12,
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
  },
  headerButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#CBD5E1',
  },
  searchContainer: {
    marginHorizontal: -4,
  },
  searchInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  filtersContainer: {
    paddingVertical: 16,
    paddingLeft: 20,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  activeFilterButton: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  filterText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  activeFilterText: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  entriesList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  entryCard: {
    marginBottom: 20,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  cardGradient: {
    padding: 20,
    minHeight: 180,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardTitleContainer: {
    flex: 1,
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  cardDate: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  moodEmoji: {
    fontSize: 24,
    marginRight: 8,
  },
  weatherEmoji: {
    fontSize: 20,
  },
  typeIndicator: {
    fontSize: 16,
    marginLeft: 4,
  },
  cardContent: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.95)',
    lineHeight: 24,
    marginBottom: 16,
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  tag: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  tagText: {
    fontSize: 12,
    color: '#1E293B',
    fontWeight: '600',
  },
  moreTagsText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  wordCount: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  gratitudeBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  gratitudeBadgeText: {
    fontSize: 12,
    color: '#1E293B',
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyStateEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 32,
  },
  createFirstEntryButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  createButtonGradient: {
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  createButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  bottomSpacing: {
    height: 100,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editActionButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  deleteActionButton: {
    backgroundColor: 'rgba(248, 250, 252, 0.95)',
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(220, 38, 38, 0.2)',
  },
  editActionIcon: {
    fontSize: 14,
  },
  deleteActionIcon: {
    fontSize: 15,
    transform: [{ scale: 1.1 }],
    opacity: 0.9,
  },
  fab: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 12,
    zIndex: 1000, // Ensure it's above everything
  },
  fabGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
  },
  fabNew: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 999,
  },
  fabTextNew: {
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: 'bold',
    lineHeight: 24,
  },
  fabText: {
    fontSize: 28,
    color: '#FFFFFF',
    fontWeight: '300',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 24,
  },
  modalOption: {
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  modalOptionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
  },
  modalOptionIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  modalOptionText: {
    flex: 1,
  },
  modalOptionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  modalOptionDescription: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  modalClose: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  modalCloseText: {
    fontSize: 16,
    color: '#64748B',
    fontWeight: '500',
  },

  // ============ iOS ENTRY CARD STYLES ============
  iosEntryCard: {
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: IOS_COLORS.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  iosEntryTouchable: {
    flexDirection: 'row',
    padding: 16,
    alignItems: 'flex-start',
  },
  iosTypeContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  iosTypeEmoji: {
    fontSize: 22,
  },
  iosEntryContent: {
    flex: 1,
  },
  iosEntryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  iosEntryTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: IOS_COLORS.text,
    fontFamily: 'System',
    flex: 1,
    marginRight: 8,
  },
  iosEntryMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iosMoodEmoji: {
    fontSize: 18,
  },
  iosEntryDate: {
    fontSize: 13,
    color: IOS_COLORS.textMuted,
    fontFamily: 'System',
    marginBottom: 6,
  },
  iosEntryPreview: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    lineHeight: 20,
    fontFamily: 'System',
  },
  iosTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  iosTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 6,
  },
  iosTagText: {
    fontSize: 12,
    color: IOS_COLORS.textSecondary,
    fontWeight: '500',
    fontFamily: 'System',
  },
  iosMoreTags: {
    fontSize: 12,
    color: IOS_COLORS.textMuted,
    fontWeight: '500',
    fontFamily: 'System',
  },
  iosEntryActions: {
    flexDirection: 'column',
    alignItems: 'center',
    marginLeft: 8,
  },
  iosActionButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  iosDeleteButton: {
    backgroundColor: '#FEF2F2',
  },
  iosActionIcon: {
    fontSize: 14,
  },
  iosGratitudeBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: IOS_COLORS.gratitudeBg,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosGratitudeBadgeText: {
    fontSize: 12,
  },
});

export default ModernJournalListScreen;