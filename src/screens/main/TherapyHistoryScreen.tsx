import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Animated,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { therapeuticJournalAPI } from '../../services/api';
import { toastService } from '../../services/toastService';
import { exportService } from '../../services/exportService';
import HistoryEntryCard from './components/HistoryEntryCard';
import ResponseViewer from './components/ResponseViewer';
import FilterPanel from './components/FilterPanel';
import TimelineView from './components/TimelineView';
import CompareView from './components/CompareView';

// iOS Therapy Components
import { IOSTherapyHeader, IOSSummaryBar } from '../../components/therapy/ios';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// iOS Design Colors
const IOS_COLORS = {
  primary: '#667EEA',
  secondary: '#764BA2',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  border: '#E2E8F0',
};

interface TherapyEntry {
  _id: string;
  promptId: string;
  promptTitle: string;
  category: string;
  responses: { [key: string]: string };
  questions: { [key: string]: string };
  timeSpent: number;
  moodBefore?: number;
  moodAfter?: number;
  insights?: string;
  nextSteps?: string;
  emotionalTags?: string[];
  therapyGoals?: string[];
  progressRating?: number;
  sessionDate: string;
  createdAt: string;
}

interface TherapyHistoryFilters {
  dateFrom?: string;
  dateTo?: string;
  category?: string;
  moodRange?: string;
  progressRange?: string;
  emotionalTags?: string;
  therapyGoals?: string;
  searchTerm?: string;
}

interface PaginationData {
  currentPage: number;
  totalPages: number;
  totalEntries: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  limit: number;
}

interface SummaryStats {
  totalEntries: number;
  totalTimeSpent: number;
  avgMoodBefore: number;
  avgMoodAfter: number;
  avgProgressRating: number;
  moodImprovement: number;
  emotionalTagFrequency: { [key: string]: number };
  therapyGoalFrequency: { [key: string]: number };
}

const TherapyHistoryScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  // State
  const [history, setHistory] = useState<TherapyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pagination, setPagination] = useState<PaginationData | null>(null);
  const [summaryStats, setSummaryStats] = useState<SummaryStats | null>(null);
  const [filters, setFilters] = useState<TherapyHistoryFilters>({});
  const [activeView, setActiveView] = useState<'list' | 'timeline'>('list');
  const [selectedEntry, setSelectedEntry] = useState<TherapyEntry | null>(null);
  const [showResponseViewer, setShowResponseViewer] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [showCompareView, setShowCompareView] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Animation setup
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Fetch therapy history
  const fetchHistory = useCallback(async (page: number = 1, newFilters?: TherapyHistoryFilters) => {
    try {
      if (page === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const filterParams = newFilters || filters;
      const response = await therapeuticJournalAPI.getHistory({
        page,
        limit: 20,
        includeResponses: 'true',
        ...filterParams,
      });

      if (response.success) {
        if (page === 1) {
          setHistory(response.data.entries);
        } else {
          setHistory(prev => [...prev, ...response.data.entries]);
        }
        setPagination(response.data.pagination);
        setSummaryStats(response.data.summaryStats);
      }
    } catch (error) {
      console.error('Error fetching therapy history:', error);

      // Check if it's a 500 error (likely no data) vs other errors
      if (error.response?.status === 500) {
        // Likely no therapy entries exist yet - show empty state gracefully
        setHistory([]);
        setPagination(null);
        setSummaryStats(null);
      } else {
        toastService.show('Failed to load therapy history', 'error');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [filters]);

  // Initial load
  useEffect(() => {
    fetchHistory();
  }, []);

  // Refresh handler
  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchHistory(1);
  }, [fetchHistory]);

  // Load more handler
  const handleLoadMore = useCallback(() => {
    if (pagination?.hasNextPage && !loadingMore) {
      fetchHistory(pagination.currentPage + 1);
    }
  }, [pagination, loadingMore, fetchHistory]);

  // Filter handler
  const handleApplyFilters = useCallback((newFilters: TherapyHistoryFilters) => {
    setFilters(newFilters);
    setShowFilterPanel(false);
    fetchHistory(1, newFilters);
  }, [fetchHistory]);

  // Clear filters
  const handleClearFilters = useCallback(() => {
    setFilters({});
    setShowFilterPanel(false);
    fetchHistory(1, {});
  }, [fetchHistory]);

  // Entry selection
  const handleEntryPress = useCallback((entry: TherapyEntry) => {
    setSelectedEntry(entry);
    setShowResponseViewer(true);
  }, []);

  // Compare entry selection
  const handleCompareEntryPress = useCallback((entry: TherapyEntry) => {
    setSelectedEntry(entry);
    setShowCompareView(true);
  }, []);

  // Get active filter count
  const getActiveFilterCount = () => {
    return Object.values(filters).filter(value => value && value.length > 0).length;
  };

  // Format time spent
  const formatTimeSpent = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  // Get streak info (simplified)
  const getStreakInfo = () => {
    if (!history.length) return { current: 0, longest: 0 };

    // Simple streak calculation based on consecutive days
    const sortedDates = [...new Set(history.map(entry => entry.sessionDate))].sort();
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 1;

    for (let i = 1; i < sortedDates.length; i++) {
      const prevDate = new Date(sortedDates[i - 1]);
      const currDate = new Date(sortedDates[i]);
      const dayDiff = Math.floor((currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));

      if (dayDiff === 1) {
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }

    longestStreak = Math.max(longestStreak, tempStreak);

    // Check if current streak is active (last entry was recent)
    if (sortedDates.length > 0) {
      const lastDate = new Date(sortedDates[sortedDates.length - 1]);
      const today = new Date();
      const daysSinceLastEntry = Math.floor((today.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
      currentStreak = daysSinceLastEntry <= 1 ? tempStreak : 0;
    }

    return { current: currentStreak, longest: longestStreak };
  };

  const streakInfo = getStreakInfo();

  if (loading) {
    if (Platform.OS === 'ios') {
      return (
        <View style={[styles.container, styles.loadingContainer, { backgroundColor: IOS_COLORS.background }]}>
          <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={[styles.loadingText, { color: IOS_COLORS.text }]}>Loading your therapy journey...</Text>
        </View>
      );
    }
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <StatusBar barStyle="light-content" backgroundColor="#667eea" />
        <LinearGradient
          colors={['#667eea', '#764ba2']}
          style={StyleSheet.absoluteFillObject}
        />
        <ActivityIndicator size="large" color="#ffffff" />
        <Text style={styles.loadingText}>Loading your therapy journey...</Text>
      </View>
    );
  }

  // ===== iOS RENDER =====
  if (Platform.OS === 'ios') {
    return (
      <View style={iosStyles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        {/* iOS Header */}
        <IOSTherapyHeader
          title="Therapy History"
          subtitle="Your Wellness Journey"
          accentColor={IOS_COLORS.primary}
          onBackPress={() => navigation.goBack()}
          actions={[
            {
              icon: 'download-outline',
              onPress: () => exportService.showExportOptions((options) => exportService.exportData(options)),
            },
            {
              icon: 'filter-outline',
              onPress: () => setShowFilterPanel(true),
              badge: getActiveFilterCount(),
            },
          ]}
        />

        {/* iOS Summary Bar */}
        {summaryStats && (
          <IOSSummaryBar
            items={[
              { value: summaryStats.totalEntries, label: 'Sessions' },
              { value: formatTimeSpent(summaryStats.totalTimeSpent), label: 'Total Time' },
              { emoji: '🔥', value: `${streakInfo.current}d`, label: 'Streak' },
              { value: `+${summaryStats.moodImprovement.toFixed(1)}`, label: 'Mood ↑' },
            ]}
          />
        )}

        {/* iOS Segmented Control */}
        <View style={iosStyles.segmentedContainer}>
          <TouchableOpacity
            style={[
              iosStyles.segmentButton,
              activeView === 'list' && iosStyles.activeSegment
            ]}
            onPress={() => setActiveView('list')}
          >
            <Icon name="list" size={16} color={activeView === 'list' ? '#FFFFFF' : IOS_COLORS.textSecondary} />
            <Text style={[iosStyles.segmentLabel, activeView === 'list' && iosStyles.activeSegmentLabel]}>List</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              iosStyles.segmentButton,
              activeView === 'timeline' && iosStyles.activeSegment
            ]}
            onPress={() => setActiveView('timeline')}
          >
            <Icon name="analytics" size={16} color={activeView === 'timeline' ? '#FFFFFF' : IOS_COLORS.textSecondary} />
            <Text style={[iosStyles.segmentLabel, activeView === 'timeline' && iosStyles.activeSegmentLabel]}>Timeline</Text>
          </TouchableOpacity>
        </View>

        {/* iOS Content */}
        {activeView === 'list' ? (
          <ScrollView
            style={iosStyles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={IOS_COLORS.primary} />
            }
          >
            {history.map((entry) => (
              <View key={entry._id} style={iosStyles.entryCard}>
                <HistoryEntryCard
                  entry={entry}
                  onPress={() => handleEntryPress(entry)}
                  onComparePress={() => handleCompareEntryPress(entry)}
                />
              </View>
            ))}

            {history.length === 0 && (
              <View style={iosStyles.emptyState}>
                <View style={iosStyles.emptyIconContainer}>
                  <Icon name="heart" size={48} color={IOS_COLORS.primary} />
                </View>
                <Text style={iosStyles.emptyTitle}>Your Therapy Journey Awaits</Text>
                <Text style={iosStyles.emptyMessage}>Complete your first therapeutic journaling session to start tracking.</Text>
                <TouchableOpacity style={iosStyles.startButton} onPress={() => navigation.navigate('TherapeuticJournal' as never)}>
                  <Icon name="heart" size={18} color="#FFFFFF" />
                  <Text style={iosStyles.startButtonText}>Start Your First Session</Text>
                </TouchableOpacity>
              </View>
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
        ) : (
          <TimelineView history={history} summaryStats={summaryStats} />
        )}

        {/* Modals */}
        <ResponseViewer entry={selectedEntry} visible={showResponseViewer} onClose={() => { setShowResponseViewer(false); setSelectedEntry(null); }} />
        <FilterPanel visible={showFilterPanel} filters={filters} onApply={handleApplyFilters} onClear={handleClearFilters} onClose={() => setShowFilterPanel(false)} />
        <CompareView visible={showCompareView} selectedEntry={selectedEntry} allEntries={history} onClose={() => { setShowCompareView(false); setSelectedEntry(null); }} />
      </View>
    );
  }

  // ===== ANDROID RENDER =====
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor="#667eea" />

      {/* Header */}
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color="#ffffff" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Therapy History</Text>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => exportService.showExportOptions((options) => exportService.exportData(options))}
            >
              <Icon name="download" size={20} color="#ffffff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => setShowFilterPanel(true)}
            >
              <Icon name="filter" size={20} color="#ffffff" />
              {getActiveFilterCount() > 0 && (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>{getActiveFilterCount()}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* Summary Stats */}
      {summaryStats && (
        <Animated.View
          style={[
            styles.summaryContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <LinearGradient
            colors={['#ffffff', '#f8f9ff']}
            style={styles.summaryContent}
          >
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>{summaryStats.totalEntries}</Text>
                <Text style={styles.summaryLabel}>Sessions</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>
                  {formatTimeSpent(summaryStats.totalTimeSpent)}
                </Text>
                <Text style={styles.summaryLabel}>Total Time</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>🔥{streakInfo.current}d</Text>
                <Text style={styles.summaryLabel}>Current Streak</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>
                  +{summaryStats.moodImprovement.toFixed(1)}
                </Text>
                <Text style={styles.summaryLabel}>Mood ↑</Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
      )}

      {/* View Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeView === 'list' && styles.activeTab]}
          onPress={() => setActiveView('list')}
        >
          <Icon
            name="list"
            size={18}
            color={activeView === 'list' ? '#667eea' : '#666'}
          />
          <Text style={[styles.tabText, activeView === 'list' && styles.activeTabText]}>
            List
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeView === 'timeline' && styles.activeTab]}
          onPress={() => setActiveView('timeline')}
        >
          <Icon
            name="analytics"
            size={18}
            color={activeView === 'timeline' ? '#667eea' : '#666'}
          />
          <Text style={[styles.tabText, activeView === 'timeline' && styles.activeTabText]}>
            Timeline
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeView === 'list' ? (
        <ScrollView
          style={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={['#667eea']}
              tintColor="#667eea"
            />
          }
          onMomentumScrollEnd={({ nativeEvent }) => {
            const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
            const paddingToBottom = 20;
            if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
              handleLoadMore();
            }
          }}
        >
          {history.map((entry, index) => (
            <HistoryEntryCard
              key={entry._id}
              entry={entry}
              onPress={() => handleEntryPress(entry)}
              onComparePress={() => handleCompareEntryPress(entry)}
              style={{ marginBottom: 12 }}
            />
          ))}

          {loadingMore && (
            <View style={styles.loadingMore}>
              <ActivityIndicator size="small" color="#667eea" />
              <Text style={styles.loadingMoreText}>Loading more...</Text>
            </View>
          )}

          {history.length === 0 && !loading && (
            <View style={styles.emptyState}>
              <Icon name="heart" size={64} color="#667eea" />
              <Text style={styles.emptyTitle}>Your Therapy Journey Awaits</Text>
              <Text style={styles.emptyMessage}>
                Complete your first therapeutic journaling session to start tracking your emotional wellness journey and see your progress here.
              </Text>
              <TouchableOpacity
                style={styles.startTherapyButton}
                onPress={() => navigation.navigate('TherapeuticJournal')}
              >
                <LinearGradient
                  colors={['#667eea', '#764ba2']}
                  style={styles.startTherapyButtonGradient}
                >
                  <Icon name="heart" size={18} color="#ffffff" />
                  <Text style={styles.startTherapyButtonText}>Start Your First Session</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      ) : (
        <TimelineView history={history} summaryStats={summaryStats} />
      )}

      {/* Modals */}
      <ResponseViewer
        entry={selectedEntry}
        visible={showResponseViewer}
        onClose={() => {
          setShowResponseViewer(false);
          setSelectedEntry(null);
        }}
      />

      <FilterPanel
        visible={showFilterPanel}
        filters={filters}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
        onClose={() => setShowFilterPanel(false)}
      />

      <CompareView
        visible={showCompareView}
        selectedEntry={selectedEntry}
        allEntries={history}
        onClose={() => {
          setShowCompareView(false);
          setSelectedEntry(null);
        }}
      />
    </View>
  );
};

// ===== iOS STYLES =====
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  segmentedContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 7,
    gap: 6,
  },
  activeSegment: {
    backgroundColor: IOS_COLORS.primary,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: IOS_COLORS.textSecondary,
    fontFamily: 'System',
  },
  activeSegmentLabel: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  entryCard: {
    marginBottom: 12,
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  emptyState: {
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
    marginBottom: 24,
    paddingHorizontal: 32,
    fontFamily: 'System',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: IOS_COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'System',
  },
});

// ===== ANDROID STYLES =====
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: 8,
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#ff4757',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },
  summaryContainer: {
    margin: 16,
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  summaryContent: {
    padding: 20,
    borderRadius: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2d3748',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#718096',
    fontWeight: '500',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
    padding: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#f0f4ff',
  },
  tabText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  activeTabText: {
    color: '#667eea',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  loadingMore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingMoreText: {
    marginLeft: 8,
    color: '#666',
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyMessage: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 32,
  },
  startTherapyButton: {
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  startTherapyButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  startTherapyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 16,
    marginTop: 16,
    fontWeight: '500',
  },
});

export default TherapyHistoryScreen;