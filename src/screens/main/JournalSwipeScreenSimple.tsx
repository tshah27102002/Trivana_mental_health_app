import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  Animated,
  TouchableOpacity,
  StatusBar,
  Vibration,
  Alert,
  PanResponder,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { journalService, JournalEntry } from '../../services/journalService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH * 0.9;
const CARD_HEIGHT = SCREEN_HEIGHT * 0.7;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.25;

interface SwipeAction {
  direction: 'left' | 'right' | 'up' | 'down';
  action: 'favorite' | 'archive' | 'share' | 'edit';
  color: string;
  icon: string;
  label: string;
}

const swipeActions: SwipeAction[] = [
  { direction: 'right', action: 'favorite', color: '#EC4899', icon: 'heart', label: 'Favorite' },
  { direction: 'left', action: 'archive', color: '#6B7280', icon: 'archive', label: 'Archive' },
  { direction: 'up', action: 'share', color: '#10B981', icon: 'share', label: 'Share' },
  { direction: 'down', action: 'edit', color: '#F59E0B', icon: 'create', label: 'Edit' },
];

const JournalSwipeScreenSimple: React.FC = () => {
  const navigation = useNavigation();
  
  // State
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showInstructions, setShowInstructions] = useState(true);
  
  // Animations
  const swipeAnimation = useRef(new Animated.ValueXY()).current;
  const scaleAnimation = useRef(new Animated.Value(1)).current;
  const rotateAnimation = useRef(new Animated.Value(0)).current;
  const fadeAnimation = useRef(new Animated.Value(1)).current;
  const instructionsOpacity = useRef(new Animated.Value(1)).current;
  const backgroundOpacity = useRef(new Animated.Value(0)).current;
  const nextCardScale = useRef(new Animated.Value(0.9)).current;
  const nextCardOpacity = useRef(new Animated.Value(0.8)).current;
  
  // Gesture state
  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | 'up' | 'down' | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Pan Responder for gestures
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return Math.abs(gestureState.dx) > 20 || Math.abs(gestureState.dy) > 20;
      },
      onPanResponderGrant: () => {
        setIsDragging(true);
        hideInstructions();
      },
      onPanResponderMove: (evt, gestureState) => {
        swipeAnimation.setValue({ x: gestureState.dx, y: gestureState.dy });
        
        const direction = getSwipeDirection(gestureState.dx, gestureState.dy);
        setSwipeDirection(direction);
        
        // Calculate rotation based on horizontal movement
        const rotation = gestureState.dx / SCREEN_WIDTH * 30;
        rotateAnimation.setValue(rotation);
        
        // Calculate background opacity based on swipe distance
        const distance = Math.sqrt(gestureState.dx * gestureState.dx + gestureState.dy * gestureState.dy);
        const opacity = Math.min(distance / (SWIPE_THRESHOLD * 2), 0.8);
        backgroundOpacity.setValue(opacity);
        
        // Scale next card as current card moves
        const scale = 0.9 + (distance / (SWIPE_THRESHOLD * 4)) * 0.1;
        nextCardScale.setValue(Math.min(scale, 1));
        
        const nextOpacity = 0.8 + (distance / (SWIPE_THRESHOLD * 4)) * 0.2;
        nextCardOpacity.setValue(Math.min(nextOpacity, 1));
      },
      onPanResponderRelease: (evt, gestureState) => {
        setIsDragging(false);
        
        const direction = getSwipeDirection(gestureState.dx, gestureState.dy);
        const distance = Math.sqrt(gestureState.dx * gestureState.dx + gestureState.dy * gestureState.dy);
        
        if (direction && distance > SWIPE_THRESHOLD) {
          performSwipeAction(direction);
        } else {
          // Snap back
          Animated.parallel([
            Animated.spring(swipeAnimation, {
              toValue: { x: 0, y: 0 },
              useNativeDriver: false,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(rotateAnimation, {
              toValue: 0,
              useNativeDriver: false,
              tension: 100,
              friction: 8,
            }),
            Animated.timing(backgroundOpacity, {
              toValue: 0,
              duration: 200,
              useNativeDriver: false,
            }),
            Animated.spring(nextCardScale, {
              toValue: 0.9,
              useNativeDriver: false,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(nextCardOpacity, {
              toValue: 0.8,
              useNativeDriver: false,
              tension: 100,
              friction: 8,
            }),
          ]).start();
        }
        
        setSwipeDirection(null);
      },
    })
  ).current;

  useFocusEffect(
    useCallback(() => {
      loadJournals();
      
      // Hide instructions after 3 seconds
      const timer = setTimeout(() => {
        hideInstructions();
      }, 3000);
      
      return () => clearTimeout(timer);
    }, [])
  );

  const loadJournals = async () => {
    try {
      setIsLoading(true);
      const response = await journalService.getJournals({
        limit: 50,
        sortBy: 'entryDate',
        sortOrder: 'desc',
        archived: false
      });
      
      setJournals(response.journals);
      setCurrentIndex(0);
      resetAnimations();
    } catch (error) {
      console.error('Failed to load journals:', error);
      Alert.alert('Error', 'Failed to load journal entries. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetAnimations = () => {
    swipeAnimation.setValue({ x: 0, y: 0 });
    scaleAnimation.setValue(1);
    rotateAnimation.setValue(0);
    fadeAnimation.setValue(1);
    nextCardScale.setValue(0.9);
    nextCardOpacity.setValue(0.8);
  };

  const hideInstructions = () => {
    Animated.timing(instructionsOpacity, {
      toValue: 0,
      duration: 500,
      useNativeDriver: true,
    }).start(() => setShowInstructions(false));
  };

  const getSwipeDirection = (dx: number, dy: number): 'left' | 'right' | 'up' | 'down' | null => {
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    
    if (absX < 50 && absY < 50) return null;
    
    if (absX > absY) {
      return dx > 0 ? 'right' : 'left';
    } else {
      return dy > 0 ? 'down' : 'up';
    }
  };

  const getActionForDirection = (direction: 'left' | 'right' | 'up' | 'down'): SwipeAction => {
    return swipeActions.find(action => action.direction === direction)!;
  };

  const performSwipeAction = async (direction: 'left' | 'right' | 'up' | 'down') => {
    const action = getActionForDirection(direction);
    const currentJournal = journals[currentIndex];
    
    if (!currentJournal) return;
    
    Vibration.vibrate(50);
    
    // Animate card out
    const exitX = direction === 'left' ? -SCREEN_WIDTH : direction === 'right' ? SCREEN_WIDTH : 0;
    const exitY = direction === 'up' ? -SCREEN_HEIGHT : direction === 'down' ? SCREEN_HEIGHT : 0;
    
    Animated.parallel([
      Animated.timing(swipeAnimation, {
        toValue: { x: exitX, y: exitY },
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnimation, {
        toValue: 0,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.timing(scaleAnimation, {
        toValue: 0.8,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.spring(nextCardScale, {
        toValue: 1,
        useNativeDriver: false,
        tension: 80,
        friction: 6,
      }),
      Animated.spring(nextCardOpacity, {
        toValue: 1,
        useNativeDriver: false,
        tension: 80,
        friction: 6,
      }),
    ]).start(() => {
      goToNextCard();
    });
    
    // Perform the action
    try {
      switch (action.action) {
        case 'favorite':
          await journalService.toggleFavorite(currentJournal._id!);
          break;
        case 'archive':
          await journalService.toggleArchive(currentJournal._id!, true);
          break;
        case 'share':
          // Implement share functionality
          Alert.alert('Share', 'Share functionality coming soon!');
          break;
        case 'edit':
          navigation.navigate('JournalEntry', { 
            entry: currentJournal, 
            isEditing: true 
          });
          return;
      }
    } catch (error) {
      console.error('Failed to perform action:', error);
    }
  };

  const goToNextCard = () => {
    if (currentIndex < journals.length - 1) {
      setCurrentIndex(currentIndex + 1);
      resetAnimations();
      
      // Load more journals if getting close to the end
      if (currentIndex >= journals.length - 3) {
        loadMoreJournals();
      }
    } else {
      // No more cards
      Alert.alert(
        'All Done!',
        'You\'ve reviewed all your journal entries. Create a new one?',
        [
          { text: 'Later', style: 'cancel' },
          { 
            text: 'Create New', 
            onPress: () => navigation.navigate('JournalEntry') 
          }
        ]
      );
    }
  };

  const loadMoreJournals = async () => {
    try {
      const response = await journalService.getJournals({
        limit: 20,
        page: Math.floor(journals.length / 20) + 1,
        sortBy: 'entryDate',
        sortOrder: 'desc',
        archived: false
      });
      
      if (response.journals.length > 0) {
        setJournals(prev => [...prev, ...response.journals]);
      }
    } catch (error) {
      console.error('Failed to load more journals:', error);
    }
  };

  const handleButtonAction = (action: SwipeAction) => {
    performSwipeAction(action.direction);
  };

  const getCurrentJournal = (): JournalEntry | null => {
    return journals[currentIndex] || null;
  };

  const getNextJournal = (): JournalEntry | null => {
    return journals[currentIndex + 1] || null;
  };

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getMoodColor = (mood: string) => {
    const moodColors: Record<string, string> = {
      'very-sad': '#3B82F6',
      'sad': '#6366F1',
      'neutral': '#6B7280',
      'happy': '#10B981',
      'very-happy': '#F59E0B',
      'anxious': '#EF4444',
      'stressed': '#F97316',
      'calm': '#06B6D4',
      'excited': '#8B5CF6',
      'grateful': '#EC4899',
    };
    return moodColors[mood] || '#6B7280';
  };

  const renderJournalCard = (journal: JournalEntry, index: number, isNext = false) => {
    const animatedStyle = isNext
      ? {
          transform: [
            { scale: nextCardScale },
          ],
          opacity: nextCardOpacity,
        }
      : {
          transform: [
            { translateX: swipeAnimation.x },
            { translateY: swipeAnimation.y },
            { rotate: rotateAnimation.interpolate({
                inputRange: [-200, 0, 200],
                outputRange: ['-30deg', '0deg', '30deg'],
                extrapolate: 'clamp',
              })
            },
            { scale: scaleAnimation },
          ],
          opacity: fadeAnimation,
        };

    return (
      <Animated.View
        key={journal._id}
        style={[
          styles.card,
          animatedStyle,
          isNext && styles.nextCard,
        ]}
        {...(!isNext ? panResponder.panHandlers : {})}
      >
        <LinearGradient
          colors={['#FFFFFF', '#F9FAFB']}
          style={styles.cardGradient}
        >
          {/* Header */}
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <View style={[styles.moodIndicator, { backgroundColor: getMoodColor(journal.mood) }]}>
                <Text style={styles.moodEmoji}>{journalService.getMoodEmoji(journal.mood)}</Text>
              </View>
              <View style={styles.cardHeaderText}>
                <Text style={styles.cardDate}>{formatDate(journal.entryDate)}</Text>
                <Text style={styles.cardCategory}>
                  <Icon name={journalService.getCategoryIcon(journal.category)} size={12} color="#6B7280" />
                  {' ' + journal.category}
                </Text>
              </View>
            </View>
            
            <View style={styles.cardHeaderRight}>
              {journal.isFavorite && (
                <Icon name="heart" size={16} color="#EC4899" />
              )}
              <Text style={styles.wordCount}>{journal.wordCount} words</Text>
            </View>
          </View>

          {/* Title */}
          <Text style={styles.cardTitle} numberOfLines={2}>
            {journal.title}
          </Text>

          {/* Content */}
          <View style={styles.cardContent}>
            <Text style={styles.cardText} numberOfLines={12}>
              {journal.content}
            </Text>
          </View>

          {/* Footer */}
          <View style={styles.cardFooter}>
            <View style={styles.tagsContainer}>
              {journal.tags.slice(0, 3).map((tag, tagIndex) => (
                <View key={tagIndex} style={styles.tag}>
                  <Text style={styles.tagText}>#{tag}</Text>
                </View>
              ))}
              {journal.tags.length > 3 && (
                <Text style={styles.moreTagsText}>+{journal.tags.length - 3} more</Text>
              )}
            </View>
            
            <View style={styles.moodIntensity}>
              <Text style={styles.intensityText}>
                Intensity: {journal.moodIntensity}/10
              </Text>
              <View style={styles.intensityBar}>
                <View 
                  style={[
                    styles.intensityFill,
                    { 
                      width: `${(journal.moodIntensity / 10) * 100}%`,
                      backgroundColor: getMoodColor(journal.mood)
                    }
                  ]} 
                />
              </View>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>
    );
  };

  const renderSwipeIndicator = () => {
    if (!swipeDirection || !isDragging) return null;
    
    const action = getActionForDirection(swipeDirection);
    
    return (
      <Animated.View style={[
        styles.swipeIndicator,
        { backgroundColor: action.color + '20', opacity: backgroundOpacity }
      ]}>
        <View style={[styles.swipeIndicatorContent, { backgroundColor: action.color }]}>
          <Icon name={action.icon} size={32} color="#FFFFFF" />
          <Text style={styles.swipeIndicatorText}>{action.label}</Text>
        </View>
      </Animated.View>
    );
  };

  const renderInstructions = () => {
    if (!showInstructions) return null;
    
    return (
      <Animated.View style={[styles.instructions, { opacity: instructionsOpacity }]}>
        <LinearGradient
          colors={['rgba(0,0,0,0.8)', 'rgba(0,0,0,0.6)']}
          style={styles.instructionsGradient}
        >
          <Text style={styles.instructionsTitle}>How to Navigate</Text>
          <View style={styles.instructionsList}>
            {swipeActions.map((action, index) => (
              <View key={index} style={styles.instructionItem}>
                <View style={[styles.instructionIcon, { backgroundColor: action.color }]}>
                  <Icon name={`arrow-${action.direction === 'up' ? 'up' : action.direction === 'down' ? 'down' : action.direction === 'left' ? 'back' : 'forward'}`} size={16} color="#FFFFFF" />
                </View>
                <Text style={styles.instructionText}>
                  Swipe {action.direction} to {action.label.toLowerCase()}
                </Text>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>
    );
  };

  const renderActionButtons = () => (
    <View style={styles.actionButtons}>
      {swipeActions.map((action, index) => (
        <TouchableOpacity
          key={index}
          style={[styles.actionButton, { backgroundColor: action.color }]}
          onPress={() => handleButtonAction(action)}
          activeOpacity={0.8}
        >
          <Icon name={action.icon} size={24} color="#FFFFFF" />
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Icon name="journal-outline" size={64} color="#9CA3AF" />
      <Text style={styles.emptyStateTitle}>No Journal Entries</Text>
      <Text style={styles.emptyStateText}>
        Start your mindfulness journey by creating your first journal entry.
      </Text>
      <TouchableOpacity
        style={styles.createButton}
        onPress={() => navigation.navigate('JournalEntry')}
      >
        <Icon name="add" size={24} color="#FFFFFF" />
        <Text style={styles.createButtonText}>Create Entry</Text>
      </TouchableOpacity>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#6366F1" />
        <View style={styles.loadingContainer}>
          <Icon name="journal-outline" size={48} color="#6366F1" />
          <Text style={styles.loadingText}>Loading your journals...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (journals.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#6366F1" />
        {renderEmptyState()}
      </SafeAreaView>
    );
  }

  const currentJournal = getCurrentJournal();
  const nextJournal = getNextJournal();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#6366F1" />
      
      {/* Header */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6']}
        style={styles.header}
      >
        <TouchableOpacity 
          style={styles.headerButton}
          onPress={() => navigation.goBack()}
        >
          <Icon name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Journal Explorer</Text>
          <Text style={styles.headerSubtitle}>
            {currentIndex + 1} of {journals.length}
          </Text>
        </View>
        
        <TouchableOpacity 
          style={styles.headerButton}
          onPress={() => navigation.navigate('JournalEntry')}
        >
          <Icon name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </LinearGradient>

      {/* Cards Container */}
      <View style={styles.cardsContainer}>
        {/* Next Card (behind) */}
        {nextJournal && renderJournalCard(nextJournal, currentIndex + 1, true)}
        
        {/* Current Card */}
        {currentJournal && renderJournalCard(currentJournal, currentIndex)}
        
        {/* Swipe Indicator */}
        {renderSwipeIndicator()}
      </View>

      {/* Action Buttons */}
      {renderActionButtons()}
      
      {/* Instructions Overlay */}
      {renderInstructions()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
  cardsContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    position: 'absolute',
    borderRadius: 24,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  nextCard: {
    zIndex: 0,
  },
  cardGradient: {
    flex: 1,
    borderRadius: 24,
    padding: 24,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  moodIndicator: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  moodEmoji: {
    fontSize: 24,
  },
  cardHeaderText: {
    flex: 1,
  },
  cardDate: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 2,
  },
  cardCategory: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  cardHeaderRight: {
    alignItems: 'flex-end',
  },
  wordCount: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '500',
    marginTop: 4,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 16,
    lineHeight: 28,
  },
  cardContent: {
    flex: 1,
    marginBottom: 20,
  },
  cardText: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
  },
  cardFooter: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: 12,
  },
  tag: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 4,
  },
  tagText: {
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '500',
  },
  moreTagsText: {
    fontSize: 11,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  moodIntensity: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  intensityText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  intensityBar: {
    width: 60,
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    overflow: 'hidden',
  },
  intensityFill: {
    height: '100%',
    borderRadius: 2,
  },
  swipeIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  swipeIndicatorContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
  },
  swipeIndicatorText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 8,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 40,
    paddingVertical: 20,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  actionButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  instructions: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  instructionsGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  instructionsTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 32,
    textAlign: 'center',
  },
  instructionsList: {
    width: '100%',
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  instructionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  instructionText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F1',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
  },
});

export default JournalSwipeScreenSimple;