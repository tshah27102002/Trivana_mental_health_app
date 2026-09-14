import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  PanResponder,
  Alert,
  Platform,
  ScrollView,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { JournalStackParamList } from '../../types/navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH * 0.88;
const CARD_HEIGHT = SCREEN_HEIGHT * 0.48;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.2;
const SWIPE_VELOCITY_THRESHOLD = 0.7;
const GESTURE_ACTIVATION_THRESHOLD = 15;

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

// ===== COLOR PALETTES =====
const IOS_COLORS = {
  primary: '#6366F1',
  secondary: '#8B5CF6',
  accent: '#818CF8',
  background: '#F2F2F7',
  surface: '#FFFFFF',
  text: '#1C1C1E',
  textSecondary: '#48484A',
  textMuted: '#8E8E93',
  border: '#E5E5EA',
  separator: '#C6C6C8',
  green: '#34C759',
  red: '#FF3B30',
  pink: '#FF2D55',
  orange: '#FF9500',
  teal: '#5AC8FA',
};

const ANDROID_COLORS = {
  primary: '#059669',
  secondary: '#0891B2',
  accent: '#6366F1',
  background: '#F0FDF4',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
  green: '#10B981',
  red: '#EF4444',
};

const ModernJournalSwipeScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(null);

  const position = useRef(new Animated.ValueXY()).current;
  const nextCardScale = useRef(new Animated.Value(0.92)).current;
  const nextCardOpacity = useRef(new Animated.Value(0.6)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const likeOpacity = useRef(new Animated.Value(0)).current;
  const skipOpacity = useRef(new Animated.Value(0)).current;

  const moodEmojis = ['😢', '😔', '😐', '😊', '😄', '🤩', '😍', '🥳', '🚀', '⭐'];

  useEffect(() => {
    loadEntries();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadEntries();
    }, [])
  );

  const loadEntries = async () => {
    try {
      const storedEntries = await AsyncStorage.getItem('journalEntries');
      let loadedEntries: JournalEntry[] = [];

      if (storedEntries) {
        const parsedEntries = JSON.parse(storedEntries);
        const allEntries = parsedEntries.map((entry: any) => ({
          ...entry,
          createdAt: new Date(entry.createdAt),
          updatedAt: entry.updatedAt ? new Date(entry.updatedAt) : new Date(entry.createdAt),
          isFavorite: entry.isFavorite || false,
        }));

        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

        loadedEntries = allEntries.filter((entry: JournalEntry) => {
          const entryDate = new Date(entry.createdAt);
          return entryDate >= oneWeekAgo;
        });
      }

      setEntries(loadedEntries);
    } catch (error) {
      console.error('Failed to load entries for swipe:', error);
      Alert.alert('Error', 'Failed to load journal entries');
    }
  };

  // ===== IMPROVED PAN RESPONDER =====
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evt, gestureState) => {
        // Only activate if horizontal movement exceeds threshold
        // and is primarily horizontal (not vertical scroll)
        const isHorizontal = Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5;
        const exceedsThreshold = Math.abs(gestureState.dx) > GESTURE_ACTIVATION_THRESHOLD;
        return isHorizontal && exceedsThreshold;
      },
      onMoveShouldSetPanResponderCapture: (_evt, gestureState) => {
        const isHorizontal = Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5;
        const exceedsThreshold = Math.abs(gestureState.dx) > GESTURE_ACTIVATION_THRESHOLD;
        return isHorizontal && exceedsThreshold;
      },
      onPanResponderGrant: () => {
        // Don't use setOffset - just track from current position
        setSwipeDirection(null);
      },
      onPanResponderMove: (_evt, gestureState) => {
        if (isAnimating) return;

        // Update card position
        position.setValue({ x: gestureState.dx, y: gestureState.dy * 0.3 }); // Dampen vertical

        // Determine visual direction
        if (gestureState.dx > 20) {
          setSwipeDirection('right');
        } else if (gestureState.dx < -20) {
          setSwipeDirection('left');
        } else {
          setSwipeDirection(null);
        }

        // Update overlay opacities based on drag distance
        const progress = Math.min(Math.abs(gestureState.dx) / SWIPE_THRESHOLD, 1);
        if (gestureState.dx > 0) {
          likeOpacity.setValue(progress);
          skipOpacity.setValue(0);
        } else {
          skipOpacity.setValue(progress);
          likeOpacity.setValue(0);
        }

        // Scale up next card as user drags further
        const nextScale = 0.92 + (0.08 * progress);
        const nextOpac = 0.6 + (0.4 * progress);
        nextCardScale.setValue(nextScale);
        nextCardOpacity.setValue(nextOpac);
      },
      onPanResponderRelease: (_evt, gestureState) => {
        if (isAnimating) return;

        const exceedsThreshold = Math.abs(gestureState.dx) > SWIPE_THRESHOLD;
        const exceedsVelocity = Math.abs(gestureState.vx) > SWIPE_VELOCITY_THRESHOLD;

        if (exceedsThreshold || exceedsVelocity) {
          const direction = gestureState.dx > 0 ? 'right' : 'left';
          completeSwipe(direction);
        } else {
          resetPosition();
        }
      },
      onPanResponderTerminate: () => {
        resetPosition();
      },
    })
  ).current;

  const completeSwipe = (direction: 'left' | 'right') => {
    if (isAnimating || entries.length === 0) return;
    setIsAnimating(true);

    const toX = direction === 'right' ? SCREEN_WIDTH * 1.5 : -SCREEN_WIDTH * 1.5;

    Animated.parallel([
      Animated.timing(position, {
        toValue: { x: toX, y: 0 },
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.timing(nextCardScale, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(nextCardOpacity, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onSwipeComplete(direction);
    });
  };

  const resetPosition = () => {
    setSwipeDirection(null);
    Animated.parallel([
      Animated.spring(position, {
        toValue: { x: 0, y: 0 },
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(likeOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(skipOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(nextCardScale, {
        toValue: 0.92,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.spring(nextCardOpacity, {
        toValue: 0.6,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const onSwipeComplete = async (direction: 'left' | 'right') => {
    if (direction === 'right' && entries[currentIndex]) {
      await addToFavorites(entries[currentIndex]);
      Alert.alert('❤️ Added to Favorites', 'This entry has been saved to your favorites!');
    }

    setCurrentIndex(prevIndex => {
      const newIndex = prevIndex + 1;
      return newIndex >= entries.length ? 0 : newIndex;
    });

    // Reset all animation values instantly
    position.setValue({ x: 0, y: 0 });
    nextCardScale.setValue(0.92);
    nextCardOpacity.setValue(0.6);
    likeOpacity.setValue(0);
    skipOpacity.setValue(0);
    setSwipeDirection(null);
    setIsAnimating(false);
  };

  const addToFavorites = async (entry: JournalEntry) => {
    try {
      const storedEntries = await AsyncStorage.getItem('journalEntries');
      if (storedEntries) {
        const allEntries = JSON.parse(storedEntries);
        const entryIndex = allEntries.findIndex((e: any) => e.id === entry.id);
        if (entryIndex !== -1) {
          allEntries[entryIndex].isFavorite = true;
          await AsyncStorage.setItem('journalEntries', JSON.stringify(allEntries));
        }
      }
    } catch (error) {
      console.error('Failed to add to favorites:', error);
    }
  };

  const forceSwipe = (direction: 'left' | 'right') => {
    if (isAnimating || entries.length === 0) return;
    setSwipeDirection(direction);

    // Animate a small preview before completing
    const previewX = direction === 'right' ? 60 : -60;
    Animated.sequence([
      Animated.timing(position, {
        toValue: { x: previewX, y: 0 },
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Update overlay
      if (direction === 'right') {
        likeOpacity.setValue(1);
      } else {
        skipOpacity.setValue(1);
      }
      completeSwipe(direction);
    });
  };

  // ===== HELPERS =====
  const getCardColor = (mood?: number, type?: string) => {
    if (type === 'newentry') return ['#667EEA', '#764BA2'];
    if (type === 'gratitude') return ['#11998E', '#38EF7D'];
    if (type === 'advanced') return ['#8E2DE2', '#4A00E0'];
    if (!mood) return ['#A8EDEA', '#FED6E3'];
    if (mood >= 8) return ['#F093FB', '#F5576C'];
    if (mood >= 6) return ['#4FACFE', '#00F2FE'];
    if (mood >= 4) return ['#43E97B', '#38F9D7'];
    return ['#A18CD1', '#FBC2EB'];
  };

  const formatDate = (date: Date | string) => {
    const entryDate = typeof date === 'string' ? new Date(date) : date;
    return entryDate.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  };

  const getTypeInfo = (type?: string) => {
    switch (type) {
      case 'newentry':
        return { label: 'Journal', emoji: '📝', bg: '#EDE9FE', color: '#6366F1' };
      case 'gratitude':
        return { label: 'Gratitude', emoji: '🙏', bg: '#D1FAE5', color: '#10B981' };
      case 'advanced':
        return { label: 'Advanced', emoji: '🚀', bg: '#FEF3C7', color: '#F59E0B' };
      default:
        return { label: 'Journal', emoji: '📝', bg: '#DBEAFE', color: '#3B82F6' };
    }
  };

  const currentEntry = entries.length > 0 ? entries[currentIndex] : null;
  const nextIndex = (currentIndex + 1) % Math.max(entries.length, 1);
  const nextEntry = entries.length > 1 ? entries[nextIndex] : null;

  // ===== ROTATION INTERPOLATION =====
  const cardRotation = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
    outputRange: ['-12deg', '0deg', '12deg'],
    extrapolate: 'clamp',
  });

  // ===== SWIPE OVERLAY RENDER =====
  const renderSwipeOverlays = () => (
    <>
      {/* LIKE overlay */}
      <Animated.View
        pointerEvents="none"
        style={[
          sharedStyles.swipeOverlay,
          sharedStyles.likeOverlay,
          { opacity: likeOpacity },
        ]}
      >
        <View style={sharedStyles.likeStamp}>
          <Text style={sharedStyles.likeStampText}>LIKE</Text>
          <Text style={{ fontSize: 28 }}>❤️</Text>
        </View>
      </Animated.View>

      {/* SKIP overlay */}
      <Animated.View
        pointerEvents="none"
        style={[
          sharedStyles.swipeOverlay,
          sharedStyles.skipOverlay,
          { opacity: skipOpacity },
        ]}
      >
        <View style={sharedStyles.skipStamp}>
          <Text style={sharedStyles.skipStampText}>SKIP</Text>
          <Text style={{ fontSize: 28 }}>❌</Text>
        </View>
      </Animated.View>
    </>
  );

  // ===== iOS CARD =====
  const renderIOSCard = (entry: JournalEntry, isTop: boolean) => {
    if (!entry) return null;

    const typeInfo = getTypeInfo(entry.type);
    const animatedStyle = isTop
      ? {
        transform: [
          { translateX: position.x },
          { translateY: position.y },
          { rotate: cardRotation },
        ],
        zIndex: 10,
      }
      : {
        transform: [{ scale: nextCardScale }],
        opacity: nextCardOpacity,
        zIndex: 1,
      };

    return (
      <Animated.View
        key={`ios-${entry.id}-${isTop ? 'top' : 'back'}`}
        style={[iosStyles.card, animatedStyle]}
        {...(isTop ? panResponder.panHandlers : {})}
      >
        <View style={iosStyles.cardInner}>
          {/* Swipe overlays on top card */}
          {isTop && renderSwipeOverlays()}

          {/* Type Badge */}
          <View style={[iosStyles.typeBadge, { backgroundColor: typeInfo.bg }]}>
            <Text style={{ fontSize: 14 }}>{typeInfo.emoji}</Text>
            <Text style={[iosStyles.typeBadgeText, { color: typeInfo.color }]}>
              {typeInfo.label}
            </Text>
          </View>

          {/* Title & Date */}
          <View style={iosStyles.cardHeader}>
            <Text style={iosStyles.cardTitle} numberOfLines={2}>{entry.title}</Text>
            <Text style={iosStyles.cardDate}>{formatDate(entry.createdAt)}</Text>
          </View>

          {/* Mood & Weather */}
          {(entry.mood !== undefined || entry.weather) && (
            <View style={iosStyles.metaRow}>
              {entry.mood !== undefined && (
                <View style={iosStyles.metaChip}>
                  <Text style={{ fontSize: 22 }}>{moodEmojis[entry.mood - 1]}</Text>
                  <Text style={iosStyles.metaLabel}>Mood</Text>
                </View>
              )}
              {entry.weather && (
                <View style={iosStyles.metaChip}>
                  <Text style={{ fontSize: 20 }}>{entry.weather}</Text>
                  <Text style={iosStyles.metaLabel}>Weather</Text>
                </View>
              )}
              {entry.energy !== undefined && (
                <View style={iosStyles.metaChip}>
                  <Text style={{ fontSize: 20 }}>⚡</Text>
                  <Text style={iosStyles.metaLabel}>Energy {entry.energy}/10</Text>
                </View>
              )}
            </View>
          )}

          {/* Content */}
          <ScrollView
            style={iosStyles.contentScroll}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            <Text style={iosStyles.contentText}>
              {entry.content}
            </Text>
          </ScrollView>

          {/* Tags */}
          {entry.tags && entry.tags.length > 0 && (
            <View style={iosStyles.tagsRow}>
              {entry.tags.slice(0, 4).map(tag => (
                <View key={tag} style={iosStyles.tag}>
                  <Text style={iosStyles.tagText}>#{tag}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Gratitude */}
          {entry.gratitude && entry.gratitude.some(item => item.length > 0) && (
            <View style={iosStyles.gratitudeBox}>
              <Text style={iosStyles.gratitudeTitle}>🙏 Grateful for</Text>
              {entry.gratitude.filter(item => item.length > 0).slice(0, 2).map((item, idx) => (
                <Text key={idx} style={iosStyles.gratitudeItem}>• {item}</Text>
              ))}
            </View>
          )}

          {/* Footer */}
          <View style={iosStyles.cardFooter}>
            <Text style={iosStyles.wordCount}>{entry.wordCount} words</Text>
            {entry.isFavorite && <Text style={{ fontSize: 14 }}>❤️</Text>}
          </View>
        </View>
      </Animated.View>
    );
  };

  // ===== ANDROID CARD =====
  const renderAndroidCard = (entry: JournalEntry, isTop: boolean) => {
    if (!entry) return null;

    const typeInfo = getTypeInfo(entry.type);
    const colors = getCardColor(entry.mood, entry.type);

    const animatedStyle = isTop
      ? {
        transform: [
          { translateX: position.x },
          { translateY: position.y },
          { rotate: cardRotation },
        ],
        zIndex: 10,
      }
      : {
        transform: [{ scale: nextCardScale }],
        opacity: nextCardOpacity,
        zIndex: 1,
      };

    return (
      <Animated.View
        key={`android-${entry.id}-${isTop ? 'top' : 'back'}`}
        style={[androidStyles.card, animatedStyle]}
        {...(isTop ? panResponder.panHandlers : {})}
      >
        <LinearGradient
          colors={colors}
          style={androidStyles.cardGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          {/* Swipe overlays on top card */}
          {isTop && renderSwipeOverlays()}

          {/* Header row */}
          <View style={androidStyles.cardHeader}>
            <View style={androidStyles.cardTitleArea}>
              <View style={[androidStyles.typeBadge, { backgroundColor: 'rgba(255,255,255,0.3)' }]}>
                <Text style={{ fontSize: 12 }}>{typeInfo.emoji}</Text>
                <Text style={androidStyles.typeBadgeText}>{typeInfo.label}</Text>
              </View>
              <Text style={androidStyles.cardTitle} numberOfLines={2}>{entry.title}</Text>
              <Text style={androidStyles.cardDate}>{formatDate(entry.createdAt)}</Text>
            </View>
            <View style={androidStyles.metaColumn}>
              {entry.mood !== undefined && (
                <Text style={{ fontSize: 28 }}>{moodEmojis[entry.mood - 1]}</Text>
              )}
              {entry.weather && (
                <Text style={{ fontSize: 22, marginTop: 4 }}>{entry.weather}</Text>
              )}
              {entry.type && (
                <Text style={{ fontSize: 16, marginTop: 2 }}>
                  {entry.type === 'newentry' ? '📝' : entry.type === 'gratitude' ? '🙏' : '🚀'}
                </Text>
              )}
            </View>
          </View>

          {/* Content */}
          <ScrollView
            style={androidStyles.contentScroll}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            <Text style={androidStyles.contentText}>
              {entry.content}
            </Text>
          </ScrollView>

          {/* Tags */}
          <View style={androidStyles.cardFooter}>
            <View style={androidStyles.tagsRow}>
              {entry.tags.slice(0, 3).map(tag => (
                <View key={tag} style={androidStyles.tag}>
                  <Text style={androidStyles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
            <Text style={androidStyles.wordCount}>{entry.wordCount} words</Text>
          </View>

          {/* Gratitude */}
          {entry.gratitude.some(item => item.length > 0) && (
            <View style={androidStyles.gratitudeBox}>
              <Text style={androidStyles.gratitudeTitle}>🙏 Grateful for:</Text>
              {entry.gratitude.filter(item => item.length > 0).slice(0, 2).map((item, idx) => (
                <Text key={idx} style={androidStyles.gratitudeItem}>• {item}</Text>
              ))}
            </View>
          )}
        </LinearGradient>
      </Animated.View>
    );
  };

  // ===== EMPTY STATE =====
  const renderEmptyState = () => (
    <View style={sharedStyles.emptyState}>
      <View style={sharedStyles.emptyIconCircle}>
        <Text style={{ fontSize: 48 }}>📝</Text>
      </View>
      <Text style={sharedStyles.emptyTitle}>No entries this week</Text>
      <Text style={sharedStyles.emptySubtitle}>
        Start journaling to see your memories here
      </Text>
      <TouchableOpacity
        style={sharedStyles.emptyButton}
        onPress={() => navigation.navigate('NewEntryJournal' as any)}
      >
        <Text style={sharedStyles.emptyButtonText}>Write an Entry</Text>
      </TouchableOpacity>
    </View>
  );

  // ============================
  // ===== iOS RENDER =====
  // ============================
  if (Platform.OS === 'ios') {
    return (
      <View style={iosStyles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={IOS_COLORS.surface} />

        {/* iOS Header */}
        <View style={[iosStyles.header, { paddingTop: insets.top + 20 }]}>
          <View style={iosStyles.headerRow}>
            <TouchableOpacity
              style={iosStyles.backBtn}
              onPress={() => navigation.goBack()}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={iosStyles.backBtnText}>‹ Back</Text>
            </TouchableOpacity>
            <View style={iosStyles.headerCenter}>
              <Text style={iosStyles.headerTitle}>This Week's Memories</Text>
              <Text style={iosStyles.headerSubtitle}>Swipe right to favorite ❤️</Text>
            </View>
            <View style={{ width: 60 }} />
          </View>
        </View>

        {/* Card Area */}
        <Animated.View style={[sharedStyles.cardArea, { opacity: fadeAnim }]}>
          {entries.length > 0 ? (
            <View style={{ width: CARD_WIDTH, height: CARD_HEIGHT, position: 'relative' }}>
              {nextEntry && renderIOSCard(nextEntry, false)}
              {currentEntry && renderIOSCard(currentEntry, true)}
            </View>
          ) : (
            renderEmptyState()
          )}
        </Animated.View>

        {/* Swipe Hints */}
        <View style={[iosStyles.hints, { marginBottom: 4 }]}>
          <View style={iosStyles.hintItem}>
            <View style={[iosStyles.hintCircle, { backgroundColor: '#FEE2E2' }]}>
              <Text style={{ fontSize: 18 }}>👈</Text>
            </View>
            <Text style={iosStyles.hintText}>Skip</Text>
          </View>
          <View style={iosStyles.hintDivider} />
          <View style={iosStyles.hintItem}>
            <View style={[iosStyles.hintCircle, { backgroundColor: '#DCFCE7' }]}>
              <Text style={{ fontSize: 18 }}>👉</Text>
            </View>
            <Text style={iosStyles.hintText}>Favorite</Text>
          </View>
        </View>

        {/* Controls */}
        <View style={[iosStyles.controls, { paddingBottom: insets.bottom + 16 }]}>
          <TouchableOpacity
            style={iosStyles.controlBtnSkip}
            onPress={() => forceSwipe('left')}
            disabled={isAnimating || entries.length === 0}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 22 }}>✕</Text>
          </TouchableOpacity>

          <View style={iosStyles.progressPill}>
            <Text style={iosStyles.progressText}>
              {entries.length > 0 ? `${currentIndex + 1} of ${entries.length}` : '—'}
            </Text>
          </View>

          <TouchableOpacity
            style={iosStyles.controlBtnLike}
            onPress={() => forceSwipe('right')}
            disabled={isAnimating || entries.length === 0}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 22 }}>❤️</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ============================
  // ===== ANDROID RENDER =====
  // ============================
  return (
    <View style={androidStyles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#059669" />

      {/* Android Header */}
      <LinearGradient
        colors={['#059669', '#0891B2', '#6366F1']}
        style={[androidStyles.header, { paddingTop: insets.top + 12 }]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={androidStyles.bgShapes}>
          <View style={androidStyles.shape1} />
          <View style={androidStyles.shape2} />
          <View style={androidStyles.shape3} />
        </View>
        <Animated.View style={[androidStyles.headerInner, { opacity: fadeAnim }]}>
          <View style={androidStyles.headerRow}>
            <TouchableOpacity
              style={androidStyles.backBtn}
              onPress={() => navigation.goBack()}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={androidStyles.backBtnText}>← Back</Text>
            </TouchableOpacity>
            <View style={androidStyles.headerCenter}>
              <Text style={androidStyles.headerTitle}>This Week's Memories</Text>
              <Text style={androidStyles.headerSubtitle}>Swipe right to favorite ❤️</Text>
            </View>
            <View style={{ width: 60 }} />
          </View>
        </Animated.View>
      </LinearGradient>

      {/* Card Area */}
      <Animated.View style={[sharedStyles.cardArea, { opacity: fadeAnim, marginTop: 20 }]}>
        {entries.length > 0 ? (
          <>
            {nextEntry && renderAndroidCard(nextEntry, false)}
            {currentEntry && renderAndroidCard(currentEntry, true)}
          </>
        ) : (
          renderEmptyState()
        )}
      </Animated.View>

      {/* Swipe Hints */}
      <View style={androidStyles.hints}>
        <View style={androidStyles.hintItem}>
          <Text style={{ fontSize: 22 }}>👈</Text>
          <Text style={androidStyles.hintText}>Swipe left to skip</Text>
        </View>
        <View style={androidStyles.hintItem}>
          <Text style={{ fontSize: 22 }}>👉</Text>
          <Text style={androidStyles.hintText}>Swipe right to favorite</Text>
        </View>
      </View>

      {/* Controls */}
      <View style={[androidStyles.controls, { paddingBottom: insets.bottom + 20 }]}>
        <TouchableOpacity
          style={androidStyles.controlBtn}
          onPress={() => forceSwipe('left')}
          disabled={isAnimating || entries.length === 0}
          activeOpacity={0.7}
        >
          <Text style={{ fontSize: 24 }}>❌</Text>
        </TouchableOpacity>

        <View style={androidStyles.progressPill}>
          <Text style={androidStyles.progressText}>
            {entries.length > 0 ? `${currentIndex + 1} / ${entries.length}` : '0 / 0'}
          </Text>
        </View>

        <TouchableOpacity
          style={[androidStyles.controlBtn, androidStyles.controlBtnLike]}
          onPress={() => forceSwipe('right')}
          disabled={isAnimating || entries.length === 0}
          activeOpacity={0.7}
        >
          <Text style={{ fontSize: 24 }}>❤️</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ===== SHARED STYLES =====
const sharedStyles = StyleSheet.create({
  cardArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 16,
  },
  swipeOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  likeOverlay: {
    backgroundColor: 'rgba(52, 199, 89, 0.12)',
  },
  skipOverlay: {
    backgroundColor: 'rgba(255, 59, 48, 0.12)',
  },
  likeStamp: {
    borderWidth: 4,
    borderColor: '#34C759',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    transform: [{ rotate: '-15deg' }],
  },
  likeStampText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#34C759',
    letterSpacing: 3,
  },
  skipStamp: {
    borderWidth: 4,
    borderColor: '#FF3B30',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    transform: [{ rotate: '15deg' }],
  },
  skipStampText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#FF3B30',
    letterSpacing: 3,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Platform.OS === 'ios' ? '#EDE9FE' : '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Platform.OS === 'ios' ? IOS_COLORS.text : ANDROID_COLORS.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    color: Platform.OS === 'ios' ? IOS_COLORS.textMuted : ANDROID_COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: Platform.OS === 'ios' ? IOS_COLORS.primary : ANDROID_COLORS.primary,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 14,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

// ===== iOS STYLES =====
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  header: {
    backgroundColor: IOS_COLORS.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: IOS_COLORS.separator,
    paddingBottom: 18,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 60,
    paddingVertical: 6,
  },
  backBtnText: {
    fontSize: 17,
    color: IOS_COLORS.primary,
    fontWeight: '400',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: IOS_COLORS.text,
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: IOS_COLORS.textMuted,
    marginTop: 2,
  },

  // Card
  card: {
    position: 'absolute',
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 28,
    backgroundColor: IOS_COLORS.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.06)',
    overflow: 'hidden',
  },
  cardInner: {
    flex: 1,
    padding: 22,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
    gap: 6,
  },
  typeBadgeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  cardHeader: {
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: IOS_COLORS.text,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  cardDate: {
    fontSize: 14,
    color: IOS_COLORS.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 20,
  },
  metaChip: {
    alignItems: 'center',
    gap: 4,
  },
  metaLabel: {
    fontSize: 11,
    color: IOS_COLORS.textMuted,
    fontWeight: '500',
  },
  contentScroll: {
    flex: 1,
    marginBottom: 12,
  },
  contentText: {
    fontSize: 15,
    color: IOS_COLORS.textSecondary,
    lineHeight: 24,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
    gap: 6,
  },
  tag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  tagText: {
    fontSize: 12,
    color: IOS_COLORS.textSecondary,
    fontWeight: '500',
  },
  gratitudeBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  gratitudeTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: IOS_COLORS.text,
    marginBottom: 8,
  },
  gratitudeItem: {
    fontSize: 13,
    color: IOS_COLORS.textSecondary,
    marginBottom: 4,
    lineHeight: 20,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wordCount: {
    fontSize: 12,
    color: IOS_COLORS.textMuted,
    fontWeight: '500',
  },

  // Hints
  hints: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 40,
    gap: 24,
  },
  hintItem: {
    alignItems: 'center',
    gap: 6,
  },
  hintCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hintText: {
    fontSize: 12,
    color: IOS_COLORS.textMuted,
    fontWeight: '500',
  },
  hintDivider: {
    width: 1,
    height: 32,
    backgroundColor: IOS_COLORS.separator,
  },

  // Controls
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 36,
  },
  controlBtnSkip: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: IOS_COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  controlBtnLike: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  progressPill: {
    backgroundColor: IOS_COLORS.surface,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  progressText: {
    fontSize: 14,
    color: IOS_COLORS.textSecondary,
    fontWeight: '600',
  },
});

// ===== ANDROID STYLES =====
const androidStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ANDROID_COLORS.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  bgShapes: {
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
  headerInner: {
    position: 'relative',
    zIndex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  backBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  headerSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
  },

  // Card
  card: {
    position: 'absolute',
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 28,
    elevation: 16,
    overflow: 'hidden',
  },
  cardGradient: {
    flex: 1,
    borderRadius: 24,
    padding: 22,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  cardTitleArea: {
    flex: 1,
    marginRight: 14,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 10,
    gap: 4,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 4,
  },
  cardDate: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  metaColumn: {
    alignItems: 'center',
  },
  contentScroll: {
    flex: 1,
    marginBottom: 12,
  },
  contentText: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 24,
  },
  cardFooter: {
    marginBottom: 12,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
    gap: 6,
  },
  tag: {
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
  },
  tagText: {
    fontSize: 12,
    color: '#1E293B',
    fontWeight: '600',
  },
  wordCount: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    textAlign: 'right',
  },
  gratitudeBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    borderRadius: 16,
    padding: 14,
  },
  gratitudeTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 8,
  },
  gratitudeItem: {
    fontSize: 13,
    color: '#374151',
    marginBottom: 4,
  },

  // Hints
  hints: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 40,
    paddingVertical: 14,
  },
  hintItem: {
    alignItems: 'center',
    gap: 4,
  },
  hintText: {
    fontSize: 12,
    color: ANDROID_COLORS.textMuted,
    fontWeight: '500',
  },

  // Controls
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingVertical: 16,
  },
  controlBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
  },
  controlBtnLike: {
    backgroundColor: '#FEE2E2',
    shadowColor: '#EF4444',
  },
  progressPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  progressText: {
    fontSize: 14,
    color: ANDROID_COLORS.textSecondary,
    fontWeight: '600',
  },
});

export default ModernJournalSwipeScreen;