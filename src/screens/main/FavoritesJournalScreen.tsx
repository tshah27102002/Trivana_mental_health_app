import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  RefreshControl,
  Alert,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { JournalStackParamList } from '../../types/navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
  primary: '#EC4899',
  secondary: '#F472B6',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  newentryBg: '#EDE9FE',
  newentryIcon: '#6366F1',
  gratitudeBg: '#D1FAE5',
  gratitudeIcon: '#10B981',
  advancedBg: '#FEF3C7',
  advancedIcon: '#F59E0B',
  favoriteBg: '#FCE7F3',
  favoriteIcon: '#EC4899',
};

const FavoritesJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const [favorites, setFavorites] = useState<JournalEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const moodEmojis = ['😢', '😔', '😐', '😊', '😄', '🤩', '😍', '🥳', '🚀', '⭐'];

  useEffect(() => {
    loadFavorites();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  // Reload favorites when screen comes back into focus
  useFocusEffect(
    useCallback(() => {
      console.log('🔄 Favorites Screen focused - reloading favorites');
      loadFavorites();
    }, [])
  );

  const loadFavorites = async () => {
    setIsLoading(true);
    try {
      console.log('❤️ Loading favorite journal entries...');

      const storedEntries = await AsyncStorage.getItem('journalEntries');
      let favoriteEntries: JournalEntry[] = [];

      if (storedEntries) {
        const allEntries = JSON.parse(storedEntries);
        favoriteEntries = allEntries
          .filter((entry: any) => entry.isFavorite === true)
          .map((entry: any) => ({
            ...entry,
            createdAt: new Date(entry.createdAt),
            updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(entry.createdAt),
          }))
          .sort((a: JournalEntry, b: JournalEntry) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );

        console.log(`❤️ Found ${favoriteEntries.length} favorite entries`);
      } else {
        console.log('📭 No entries found in storage');
      }

      setFavorites(favoriteEntries);
    } catch (error) {
      console.error('❌ Failed to load favorites:', error);
      Alert.alert('Error', 'Failed to load favorite entries');
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFavorites();
    setRefreshing(false);
  };

  const removeFromFavorites = async (entryId: string) => {
    try {
      const storedEntries = await AsyncStorage.getItem('journalEntries');
      if (storedEntries) {
        const entries = JSON.parse(storedEntries);
        const entryIndex = entries.findIndex((e: any) => e.id === entryId);

        if (entryIndex !== -1) {
          entries[entryIndex].isFavorite = false;
          await AsyncStorage.setItem('journalEntries', JSON.stringify(entries));

          // Update local state
          setFavorites(prev => prev.filter(entry => entry.id !== entryId));
          console.log('💔 Entry removed from favorites:', entryId);
        }
      }
    } catch (error) {
      console.error('❌ Failed to remove from favorites:', error);
      Alert.alert('Error', 'Failed to remove from favorites');
    }
  };

  const handleRemoveFavorite = (entry: JournalEntry) => {
    Alert.alert(
      'Remove from Favorites',
      `Remove "${entry.title}" from your favorites?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeFromFavorites(entry.id)
        }
      ]
    );
  };

  const handleDeleteEntry = async (entryId: string, entryTitle: string) => {
    Alert.alert(
      '🗑️ Delete Entry',
      `Are you sure you want to permanently delete "${entryTitle}"? This action cannot be undone.`,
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
      const storedEntries = await AsyncStorage.getItem('journalEntries');
      if (storedEntries) {
        const entries = JSON.parse(storedEntries);
        const updatedEntries = entries.filter((e: any) => e.id !== entryId);
        await AsyncStorage.setItem('journalEntries', JSON.stringify(updatedEntries));

        // Reload favorites to update the UI
        await loadFavorites();

        Alert.alert('✅ Deleted', 'Journal entry has been deleted successfully.');
      }
    } catch (error) {
      console.error('❌ Failed to delete entry:', error);
      Alert.alert('Error', 'Failed to delete journal entry');
    }
  };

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

  const getCardColor = (mood?: number, type?: string) => {
    // Enhanced app theme colors with 3-color gradients for depth
    if (type === 'newentry') return ['#4F46E5', '#7C3AED', '#EC4899']; // Deep indigo to purple to pink
    if (type === 'gratitude') return ['#059669', '#0891B2', '#6366F1']; // Emerald to cyan to indigo
    if (type === 'advanced') return ['#DC2626', '#EA580C', '#F59E0B']; // Red to orange to amber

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

  const filteredFavorites = favorites.filter(entry => {
    const matchesSearch = entry.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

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
      default:
        return { bg: '#DBEAFE', icon: '#3B82F6', emoji: '📝' };
    }
  };

  // iOS Entry Card Render
  const renderIOSFavoriteEntry = (entry: JournalEntry, index: number) => {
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
        style={[styles.iosEntryCard, { transform: [{ scale }], opacity }]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => navigation.navigate('JournalRead', { entryId: entry.id })}
          style={styles.iosEntryTouchable}
        >
          {/* Favorite heart badge */}
          <View style={styles.iosFavoriteBadge}>
            <Text style={styles.iosFavoriteHeart}>❤️</Text>
          </View>

          {/* Type indicator */}
          <View style={[styles.iosTypeContainer, { backgroundColor: typeInfo.bg }]}>
            <Text style={styles.iosTypeEmoji}>{typeInfo.emoji}</Text>
          </View>

          {/* Content */}
          <View style={styles.iosEntryContent}>
            <View style={styles.iosEntryHeader}>
              <Text style={styles.iosEntryTitle} numberOfLines={1}>{entry.title}</Text>
              {entry.mood !== undefined && (
                <Text style={styles.iosMoodEmoji}>{moodEmojis[entry.mood - 1]}</Text>
              )}
            </View>
            <Text style={styles.iosEntryDate}>{formatDate(entry.createdAt)}</Text>
            <Text style={styles.iosEntryPreview} numberOfLines={2}>{entry.content}</Text>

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
            <TouchableOpacity
              style={[styles.iosActionButton, styles.iosUnfavoriteButton]}
              onPress={(e) => { e.stopPropagation(); handleRemoveFavorite(entry); }}
            >
              <Text style={styles.iosActionIcon}>💔</Text>
            </TouchableOpacity>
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
            <TouchableOpacity
              style={[styles.iosActionButton, styles.iosDeleteBtn]}
              onPress={(e) => { e.stopPropagation(); handleDeleteEntry(entry.id, entry.title); }}
            >
              <Text style={styles.iosActionIcon}>🗑️</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  // Android Entry Card Render (Original)
  const renderFavoriteEntry = (entry: JournalEntry, index: number) => {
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
            console.log('📖 Navigating to read favorite entry:', entry.id);
            navigation.navigate('JournalRead', { entryId: entry.id });
          }}
        >
          <LinearGradient
            colors={getCardColor(entry.mood, entry.type)}
            style={styles.cardGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {/* Background shapes */}
            <View style={styles.cardBackgroundShapes}>
              <View style={styles.cardShape1} />
              <View style={styles.cardShape2} />
              <View style={styles.cardShape3} />
            </View>

            <View style={styles.cardHeader}>
              <View style={styles.cardTitleContainer}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {entry.title}
                </Text>
                <Text style={styles.cardDate}>{formatDate(entry.createdAt)}</Text>
              </View>
              <View style={styles.cardMeta}>
                {entry.mood !== undefined && (
                  <Text style={styles.moodEmoji}>{moodEmojis[entry.mood - 1]}</Text>
                )}
                {entry.weather && <Text style={styles.weatherEmoji}>{entry.weather}</Text>}
                {entry.type && (
                  <Text style={styles.typeIndicator}>
                    {entry.type === 'newentry' && '📝'}
                    {entry.type === 'gratitude' && '🙏'}
                    {entry.type === 'advanced' && '🚀'}
                  </Text>
                )}
              </View>
            </View>

            <Text style={styles.cardContent} numberOfLines={3}>
              {entry.content}
            </Text>

            <View style={styles.cardFooter}>
              <View style={styles.tagsContainer}>
                {entry.tags.slice(0, 2).map((tag) => (
                  <View key={tag} style={styles.tag}>
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))}
                {entry.tags.length > 2 && (
                  <Text style={styles.moreTagsText}>+{entry.tags.length - 2}</Text>
                )}
              </View>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.favoriteActionButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    handleRemoveFavorite(entry);
                  }}
                >
                  <Text style={styles.favoriteActionIcon}>❤️</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.editActionButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    console.log('✏️ Edit button pressed for favorite entry:', entry.id);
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

                <TouchableOpacity
                  style={styles.deleteActionButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    console.log('🗑️ Delete button pressed for favorite entry:', entry.id);
                    handleDeleteEntry(entry.id, entry.title);
                  }}
                >
                  <Text style={styles.deleteActionIcon}>🗑️</Text>
                </TouchableOpacity>
              </View>
            </View>

            {entry.gratitude.some(item => item.length > 0) && (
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

  // ===== iOS RENDER =====
  if (Platform.OS === 'ios') {
    return (
      <View style={iosContainerStyles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        {/* iOS Header */}
        <View style={[iosContainerStyles.header, { paddingTop: insets.top + 8 }]}>
          <View style={iosContainerStyles.headerContent}>
            <TouchableOpacity
              style={iosContainerStyles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Text style={iosContainerStyles.backButtonText}>← Back</Text>
            </TouchableOpacity>
            <View style={iosContainerStyles.titleContainer}>
              <Text style={iosContainerStyles.title}>❤️ Favorites</Text>
              <Text style={iosContainerStyles.subtitle}>
                {favorites.length} {favorites.length === 1 ? 'favorite' : 'favorites'}
              </Text>
            </View>
            <View style={{ width: 60 }} />
          </View>

          {/* iOS Search */}
          <View style={iosContainerStyles.searchContainer}>
            <TextInput
              style={iosContainerStyles.searchInput}
              placeholder="Search favorites..."
              placeholderTextColor={IOS_COLORS.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>

        <Animated.View style={[iosContainerStyles.content, { opacity: fadeAnim }]}>
          {filteredFavorites.length === 0 ? (
            <View style={iosContainerStyles.emptyState}>
              <View style={iosContainerStyles.emptyIconContainer}>
                <Text style={{ fontSize: 48 }}>{searchQuery ? '🔍' : '💔'}</Text>
              </View>
              <Text style={iosContainerStyles.emptyTitle}>
                {searchQuery ? 'No matching favorites' : 'No Favorites Yet'}
              </Text>
              <Text style={iosContainerStyles.emptyMessage}>
                {searchQuery
                  ? 'Try adjusting your search terms'
                  : 'Swipe right on entries to add favorites'
                }
              </Text>
            </View>
          ) : (
            <Animated.ScrollView
              style={iosContainerStyles.entriesList}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { y: scrollY } } }],
                { useNativeDriver: true }
              )}
              scrollEventThrottle={16}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={IOS_COLORS.primary} />
              }
            >
              {filteredFavorites.map((entry, index) => renderIOSFavoriteEntry(entry, index))}
              <View style={{ height: 40 }} />
            </Animated.ScrollView>
          )}
        </Animated.View>
      </View>
    );
  }

  // ===== ANDROID RENDER =====
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#EC4899" translucent />

      <Animated.View style={[styles.header, { opacity: headerOpacity }]}>
        <LinearGradient
          colors={['#EC4899', '#F472B6', '#FBBF24']}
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
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => navigation.goBack()}
              >
                <Text style={styles.backButtonText}>← Back</Text>
              </TouchableOpacity>
              <View style={styles.headerCenter}>
                <Text style={styles.headerTitle}>❤️ Favorites</Text>
                <Text style={styles.headerSubtitle}>
                  {favorites.length} {favorites.length === 1 ? 'favorite' : 'favorites'}
                </Text>
              </View>
              <View style={styles.headerSpacer} />
            </View>
          </View>

          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search your favorite entries..."
              placeholderTextColor="rgba(255, 255, 255, 0.7)"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </LinearGradient>
      </Animated.View>

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {filteredFavorites.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateEmoji}>{searchQuery ? '🔍' : '💔'}</Text>
            <Text style={styles.emptyStateTitle}>
              {searchQuery ? 'No matching favorites' : 'No Favorites Yet'}
            </Text>
            <Text style={styles.emptyStateSubtitle}>
              {searchQuery
                ? 'Try adjusting your search terms or clear the search to see all favorites'
                : 'Swipe right on entries in the memories section to add them to your favorites'
              }
            </Text>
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
            {filteredFavorites.map((entry, index) =>
              Platform.OS === 'ios'
                ? renderIOSFavoriteEntry(entry, index)
                : renderFavoriteEntry(entry, index)
            )}
            <View style={styles.bottomSpacing} />
          </Animated.ScrollView>
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F9FF',
  },
  header: {
    zIndex: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 16,
  },
  headerGradient: {
    paddingHorizontal: 20,
    paddingBottom: 28,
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
    marginBottom: 24,
    position: 'relative',
    zIndex: 1,
  },
  searchContainer: {
    marginHorizontal: -4,
    marginTop: 16,
  },
  searchInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 60,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 6,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 17,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    fontWeight: '500',
  },
  content: {
    flex: 1,
  },
  entriesList: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  entryCard: {
    marginBottom: 24,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 12,
  },
  cardGradient: {
    padding: 24,
    minHeight: 200,
    position: 'relative',
    overflow: 'hidden',
  },
  favoriteBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 10,
  },
  favoriteBadgeText: {
    fontSize: 14,
    color: '#FFFFFF',
  },
  cardBackgroundShapes: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cardShape1: {
    position: 'absolute',
    top: -30,
    right: -20,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  cardShape2: {
    position: 'absolute',
    bottom: -20,
    left: -30,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  cardShape3: {
    position: 'absolute',
    top: '50%',
    right: -40,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    position: 'relative',
    zIndex: 1,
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
  favoriteButton: {
    marginRight: 12,
    padding: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 12,
  },
  favoriteIcon: {
    fontSize: 22,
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
    fontSize: 80,
    marginBottom: 24,
  },
  emptyStateTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: 18,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 28,
    paddingHorizontal: 20,
  },
  bottomSpacing: {
    height: 100,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  favoriteActionButton: {
    backgroundColor: 'rgba(236, 72, 153, 0.9)',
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
  favoriteActionIcon: {
    fontSize: 14,
  },
  editActionIcon: {
    fontSize: 14,
  },
  deleteActionIcon: {
    fontSize: 15,
    transform: [{ scale: 1.1 }],
    opacity: 0.9,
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
  iosFavoriteBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: IOS_COLORS.favoriteBg,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosFavoriteHeart: {
    fontSize: 12,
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
  iosUnfavoriteButton: {
    backgroundColor: '#FCE7F3',
  },
  iosDeleteBtn: {
    backgroundColor: '#FEF2F2',
  },
  iosActionIcon: {
    fontSize: 14,
  },
});

// ===== iOS CONTAINER STYLES =====
const iosContainerStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  header: {
    backgroundColor: IOS_COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: IOS_COLORS.border,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 60,
  },
  backButtonText: {
    fontSize: 16,
    color: IOS_COLORS.primary,
    fontWeight: '500',
    fontFamily: 'System',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: IOS_COLORS.text,
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: 12,
    color: IOS_COLORS.textSecondary,
    marginTop: 2,
    fontFamily: 'System',
  },
  searchContainer: {
    marginTop: 16,
  },
  searchInput: {
    backgroundColor: IOS_COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: IOS_COLORS.text,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    fontFamily: 'System',
  },
  content: {
    flex: 1,
  },
  entriesList: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: `${IOS_COLORS.primary}15`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 8,
    fontFamily: 'System',
  },
  emptyMessage: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 32,
    fontFamily: 'System',
  },
});

export default FavoritesJournalScreen;