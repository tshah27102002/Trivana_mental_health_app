import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Dimensions,
  StatusBar,
  Animated,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { journalService, JournalEntry, JournalFilters } from '../../services/journalService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface FilterOption {
  key: string;
  label: string;
  value: any;
  icon?: string;
}

const JournalListScreen: React.FC = () => {
  const navigation = useNavigation();
  
  // State
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<JournalFilters>({
    sortBy: 'entryDate',
    sortOrder: 'desc',
    archived: false,
  });
  
  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-SCREEN_WIDTH)).current;
  const searchFocused = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      loadJournals(true);
      startAnimation();
    }, [filters])
  );

  const startAnimation = () => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  };

  const loadJournals = async (reset = false) => {
    try {
      if (reset) {
        setIsLoading(true);
        setPage(1);
      }

      const currentPage = reset ? 1 : page;
      const response = await journalService.getJournals({
        ...filters,
        page: currentPage,
        limit: 20,
        search: searchQuery || undefined,
      });

      if (reset) {
        setJournals(response.journals);
      } else {
        setJournals(prev => [...prev, ...response.journals]);
      }

      setHasMore(response.pagination.hasNextPage);
      if (!reset) {
        setPage(currentPage + 1);
      }
    } catch (error) {
      console.error('Failed to load journals:', error);
      Alert.alert('Error', 'Failed to load journal entries. Please try again.');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadJournals(true);
  };

  const handleLoadMore = () => {
    if (!isLoading && hasMore) {
      loadJournals(false);
    }
  };

  const handleSearch = useCallback(
    async (query: string) => {
      setSearchQuery(query);
      if (query.trim().length >= 2 || query.trim().length === 0) {
        setTimeout(() => loadJournals(true), 300);
      }
    },
    [filters]
  );

  const toggleFavorite = async (id: string) => {
    try {
      await journalService.toggleFavorite(id);
      setJournals(prev =>
        prev.map(journal =>
          journal._id === id
            ? { ...journal, isFavorite: !journal.isFavorite }
            : journal
        )
      );
    } catch (error) {
      console.error('Failed to toggle favorite:', error);
      Alert.alert('Error', 'Failed to update favorite status.');
    }
  };

  const archiveJournal = async (id: string) => {
    try {
      await journalService.toggleArchive(id, true);
      setJournals(prev => prev.filter(journal => journal._id !== id));
    } catch (error) {
      console.error('Failed to archive journal:', error);
      Alert.alert('Error', 'Failed to archive journal entry.');
    }
  };

  const deleteJournal = async (id: string) => {
    Alert.alert(
      'Delete Journal Entry',
      'Are you sure you want to delete this journal entry? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await journalService.deleteJournal(id);
              setJournals(prev => prev.filter(journal => journal._id !== id));
            } catch (error) {
              console.error('Failed to delete journal:', error);
              Alert.alert('Error', 'Failed to delete journal entry.');
            }
          },
        },
      ]
    );
  };

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    const now = new Date();
    const diffInMs = now.getTime() - d.getTime();
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

    if (diffInDays === 0) return 'Today';
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays} days ago`;
    
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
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

  const showFilterMenu = () => {
    setShowFilters(true);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const hideFilterMenu = () => {
    Animated.timing(slideAnim, {
      toValue: -SCREEN_WIDTH,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setShowFilters(false);
    });
  };

  const applyFilter = (key: string, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    hideFilterMenu();
  };

  const renderJournalItem = ({ item }: { item: JournalEntry }) => (
    <Animated.View style={[styles.journalCard, { opacity: fadeAnim }]}>
      <TouchableOpacity
        onPress={() => navigation.navigate('JournalEntry', { entry: item, isEditing: true })}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <View style={[styles.moodIndicator, { backgroundColor: getMoodColor(item.mood) }]}>
              <Text style={styles.moodEmoji}>{journalService.getMoodEmoji(item.mood)}</Text>
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.journalTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <View style={styles.journalMeta}>
                <Text style={styles.journalDate}>{formatDate(item.entryDate)}</Text>
                <Text style={styles.journalSeparator}>•</Text>
                <Icon name={journalService.getCategoryIcon(item.category)} size={12} color="#6B7280" />
                <Text style={styles.journalCategory}>{item.category}</Text>
                <Text style={styles.journalSeparator}>•</Text>
                <Text style={styles.wordCount}>{item.wordCount} words</Text>
              </View>
            </View>
          </View>
          
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => toggleFavorite(item._id!)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Icon 
                name={item.isFavorite ? 'heart' : 'heart-outline'} 
                size={20} 
                color={item.isFavorite ? '#EC4899' : '#9CA3AF'} 
              />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.journalContent} numberOfLines={3}>
          {item.content}
        </Text>

        <View style={styles.cardFooter}>
          <View style={styles.tagsContainer}>
            {item.tags.slice(0, 3).map((tag, index) => (
              <View key={index} style={styles.tag}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
            {item.tags.length > 3 && (
              <Text style={styles.moreTagsText}>+{item.tags.length - 3}</Text>
            )}
          </View>
          
          <View style={styles.moodIntensity}>
            <View style={styles.intensityBar}>
              <View 
                style={[
                  styles.intensityFill,
                  { 
                    width: `${(item.moodIntensity / 10) * 100}%`,
                    backgroundColor: getMoodColor(item.mood)
                  }
                ]} 
              />
            </View>
            <Text style={styles.intensityText}>{item.moodIntensity}/10</Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Action Menu */}
      <View style={styles.actionMenu}>
        <TouchableOpacity
          style={[styles.menuButton, styles.editButton]}
          onPress={() => navigation.navigate('JournalEntry', { entry: item, isEditing: true })}
        >
          <Icon name="create-outline" size={16} color="#6366F1" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.menuButton, styles.archiveButton]}
          onPress={() => archiveJournal(item._id!)}
        >
          <Icon name="archive-outline" size={16} color="#F59E0B" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.menuButton, styles.deleteButton]}
          onPress={() => deleteJournal(item._id!)}
        >
          <Icon name="trash-outline" size={16} color="#EF4444" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Icon name="journal-outline" size={64} color="#9CA3AF" />
      <Text style={styles.emptyStateTitle}>
        {searchQuery ? 'No matching entries' : 'No journal entries yet'}
      </Text>
      <Text style={styles.emptyStateText}>
        {searchQuery 
          ? 'Try adjusting your search or filters'
          : 'Start documenting your thoughts and experiences'
        }
      </Text>
      {!searchQuery && (
        <TouchableOpacity
          style={styles.createButton}
          onPress={() => navigation.navigate('JournalEntry')}
        >
          <Icon name="add" size={20} color="#FFFFFF" />
          <Text style={styles.createButtonText}>Create Entry</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderFilterMenu = () => {
    if (!showFilters) return null;

    const sortOptions: FilterOption[] = [
      { key: 'entryDate', label: 'Date', value: 'entryDate', icon: 'calendar-outline' },
      { key: 'createdAt', label: 'Created', value: 'createdAt', icon: 'time-outline' },
      { key: 'mood', label: 'Mood', value: 'mood', icon: 'happy-outline' },
      { key: 'wordCount', label: 'Length', value: 'wordCount', icon: 'document-text-outline' },
    ];

    const orderOptions: FilterOption[] = [
      { key: 'desc', label: 'Newest First', value: 'desc', icon: 'arrow-down-outline' },
      { key: 'asc', label: 'Oldest First', value: 'asc', icon: 'arrow-up-outline' },
    ];

    return (
      <Animated.View style={[styles.filterOverlay, { transform: [{ translateX: slideAnim }] }]}>
        <View style={styles.filterMenu}>
          <LinearGradient
            colors={['#6366F1', '#8B5CF6']}
            style={styles.filterHeader}
          >
            <Text style={styles.filterTitle}>Filter & Sort</Text>
            <TouchableOpacity onPress={hideFilterMenu}>
              <Icon name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </LinearGradient>

          <View style={styles.filterContent}>
            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Sort By</Text>
              {sortOptions.map((option) => (
                <TouchableOpacity
                  key={option.key}
                  style={[
                    styles.filterOption,
                    filters.sortBy === option.value && styles.filterOptionActive
                  ]}
                  onPress={() => applyFilter('sortBy', option.value)}
                >
                  <Icon name={option.icon!} size={20} color={filters.sortBy === option.value ? '#6366F1' : '#6B7280'} />
                  <Text style={[
                    styles.filterOptionText,
                    filters.sortBy === option.value && styles.filterOptionTextActive
                  ]}>
                    {option.label}
                  </Text>
                  {filters.sortBy === option.value && (
                    <Icon name="checkmark" size={20} color="#6366F1" />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Order</Text>
              {orderOptions.map((option) => (
                <TouchableOpacity
                  key={option.key}
                  style={[
                    styles.filterOption,
                    filters.sortOrder === option.value && styles.filterOptionActive
                  ]}
                  onPress={() => applyFilter('sortOrder', option.value)}
                >
                  <Icon name={option.icon!} size={20} color={filters.sortOrder === option.value ? '#6366F1' : '#6B7280'} />
                  <Text style={[
                    styles.filterOptionText,
                    filters.sortOrder === option.value && styles.filterOptionTextActive
                  ]}>
                    {option.label}
                  </Text>
                  {filters.sortOrder === option.value && (
                    <Icon name="checkmark" size={20} color="#6366F1" />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterSectionTitle}>Show</Text>
              <TouchableOpacity
                style={[
                  styles.filterOption,
                  !filters.favorites && styles.filterOptionActive
                ]}
                onPress={() => applyFilter('favorites', false)}
              >
                <Icon name="document-text-outline" size={20} color={!filters.favorites ? '#6366F1' : '#6B7280'} />
                <Text style={[
                  styles.filterOptionText,
                  !filters.favorites && styles.filterOptionTextActive
                ]}>
                  All Entries
                </Text>
                {!filters.favorites && (
                  <Icon name="checkmark" size={20} color="#6366F1" />
                )}
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.filterOption,
                  filters.favorites && styles.filterOptionActive
                ]}
                onPress={() => applyFilter('favorites', true)}
              >
                <Icon name="heart-outline" size={20} color={filters.favorites ? '#6366F1' : '#6B7280'} />
                <Text style={[
                  styles.filterOptionText,
                  filters.favorites && styles.filterOptionTextActive
                ]}>
                  Favorites Only
                </Text>
                {filters.favorites && (
                  <Icon name="checkmark" size={20} color="#6366F1" />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#6366F1" />
      
      {/* Header */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6']}
        style={styles.header}
      >
        <View style={styles.headerTop}>
          <TouchableOpacity 
            style={styles.headerButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="chevron-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>My Journal</Text>
            <Text style={styles.headerSubtitle}>
              {journals.length} {journals.length === 1 ? 'entry' : 'entries'}
            </Text>
          </View>
          
          <View style={styles.headerButtons}>
            <TouchableOpacity 
              style={styles.headerButton}
              onPress={() => navigation.navigate('JournalSwipe')}
            >
              <Icon name="layers-outline" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.headerButton}
              onPress={() => navigation.navigate('JournalEntry')}
            >
              <Icon name="add" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search and Filter */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInput}>
            <Icon name="search" size={20} color="#9CA3AF" />
            <TextInput
              style={styles.searchText}
              value={searchQuery}
              onChangeText={handleSearch}
              placeholder="Search journals..."
              placeholderTextColor="#9CA3AF"
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => handleSearch('')}>
                <Icon name="close-circle" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>
          
          <TouchableOpacity style={styles.filterButton} onPress={showFilterMenu}>
            <Icon name="options-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* Content */}
      <FlatList
        data={journals}
        renderItem={renderJournalItem}
        keyExtractor={(item) => item._id!}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#6366F1']}
            tintColor="#6366F1"
          />
        }
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.1}
        ListEmptyComponent={!isLoading ? renderEmptyState : null}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      {/* Filter Menu */}
      {renderFilterMenu()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  searchText: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
  },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  journalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  moodIndicator: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  moodEmoji: {
    fontSize: 20,
  },
  cardHeaderText: {
    flex: 1,
  },
  journalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  journalMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  journalDate: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  journalSeparator: {
    fontSize: 12,
    color: '#D1D5DB',
    marginHorizontal: 6,
  },
  journalCategory: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
    marginLeft: 4,
  },
  wordCount: {
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  cardActions: {
    alignItems: 'center',
  },
  actionButton: {
    padding: 4,
  },
  journalContent: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
    marginBottom: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    flex: 1,
  },
  tag: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginRight: 4,
    marginBottom: 2,
  },
  tagText: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '500',
  },
  moreTagsText: {
    fontSize: 10,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  moodIntensity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  intensityBar: {
    width: 40,
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    overflow: 'hidden',
  },
  intensityFill: {
    height: '100%',
    borderRadius: 2,
  },
  intensityText: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '500',
  },
  actionMenu: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  menuButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButton: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  archiveButton: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  deleteButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  separator: {
    height: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F1',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
    gap: 8,
  },
  createButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  filterOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 1000,
  },
  filterMenu: {
    backgroundColor: '#FFFFFF',
    width: SCREEN_WIDTH * 0.85,
    height: '100%',
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    paddingTop: 60,
  },
  filterTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  filterContent: {
    flex: 1,
    padding: 20,
  },
  filterSection: {
    marginBottom: 32,
  },
  filterSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 16,
  },
  filterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  filterOptionActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  filterOptionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  filterOptionTextActive: {
    color: '#6366F1',
  },
});

export default JournalListScreen;