import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  StyleSheet,
  TextInput,
  Dimensions,
  Alert,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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

interface FilterPanelProps {
  visible: boolean;
  filters: TherapyHistoryFilters;
  onApply: (filters: TherapyHistoryFilters) => void;
  onClear: () => void;
  onClose: () => void;
}

const CATEGORIES = [
  { key: 'emotion_processing', name: 'Emotion Processing', emoji: '🧠' },
  { key: 'anxiety_depression', name: 'Anxiety & Depression', emoji: '🌱' },
  { key: 'mindfulness_gratitude', name: 'Mindfulness', emoji: '🧘' },
  { key: 'cbt_therapy', name: 'CBT Therapy', emoji: '🔍' },
  { key: 'trauma_healing', name: 'Trauma Healing', emoji: '🌈' },
  { key: 'relationship_dynamics', name: 'Relationships', emoji: '💝' },
];

const EMOTIONAL_TAGS = [
  'hopeful', 'anxious', 'grateful', 'frustrated', 'calm', 'stressed',
  'confident', 'overwhelmed', 'peaceful', 'excited', 'sad', 'angry',
  'content', 'worried', 'motivated'
];

const THERAPY_GOALS = [
  { key: 'stress_management', name: 'Stress Management' },
  { key: 'emotion_regulation', name: 'Emotion Regulation' },
  { key: 'sleep_improvement', name: 'Sleep Improvement' },
  { key: 'relationship_skills', name: 'Relationship Skills' },
  { key: 'academic_performance', name: 'Academic Performance' },
  { key: 'self_esteem', name: 'Self Esteem' },
  { key: 'anxiety_reduction', name: 'Anxiety Reduction' },
  { key: 'depression_support', name: 'Depression Support' },
  { key: 'mindfulness_practice', name: 'Mindfulness Practice' },
  { key: 'trauma_processing', name: 'Trauma Processing' },
];

const FilterPanel: React.FC<FilterPanelProps> = ({
  visible,
  filters,
  onApply,
  onClear,
  onClose,
}) => {
  const insets = useSafeAreaInsets();

  // Local state for filters
  const [localFilters, setLocalFilters] = useState<TherapyHistoryFilters>(filters);
  const [selectedEmotionalTags, setSelectedEmotionalTags] = useState<string[]>(
    filters.emotionalTags ? filters.emotionalTags.split(',') : []
  );
  const [selectedTherapyGoals, setSelectedTherapyGoals] = useState<string[]>(
    filters.therapyGoals ? filters.therapyGoals.split(',') : []
  );
  const [moodMin, setMoodMin] = useState(1);
  const [moodMax, setMoodMax] = useState(5);
  const [progressMin, setProgressMin] = useState(1);
  const [progressMax, setProgressMax] = useState(10);

  // Initialize local state when filters change
  useEffect(() => {
    setLocalFilters(filters);
    setSelectedEmotionalTags(filters.emotionalTags ? filters.emotionalTags.split(',') : []);
    setSelectedTherapyGoals(filters.therapyGoals ? filters.therapyGoals.split(',') : []);

    if (filters.moodRange) {
      const [min, max] = filters.moodRange.split(',').map(Number);
      setMoodMin(min);
      setMoodMax(max);
    }

    if (filters.progressRange) {
      const [min, max] = filters.progressRange.split(',').map(Number);
      setProgressMin(min);
      setProgressMax(max);
    }
  }, [filters]);

  // Update filter value
  const updateFilter = (key: keyof TherapyHistoryFilters, value: string | undefined) => {
    setLocalFilters(prev => ({ ...prev, [key]: value }));
  };

  // Toggle emotional tag
  const toggleEmotionalTag = (tag: string) => {
    const newTags = selectedEmotionalTags.includes(tag)
      ? selectedEmotionalTags.filter(t => t !== tag)
      : [...selectedEmotionalTags, tag];
    setSelectedEmotionalTags(newTags);
  };

  // Toggle therapy goal
  const toggleTherapyGoal = (goal: string) => {
    const newGoals = selectedTherapyGoals.includes(goal)
      ? selectedTherapyGoals.filter(g => g !== goal)
      : [...selectedTherapyGoals, goal];
    setSelectedTherapyGoals(newGoals);
  };

  // Apply filters
  const handleApply = () => {
    const finalFilters: TherapyHistoryFilters = {
      ...localFilters,
      emotionalTags: selectedEmotionalTags.length > 0 ? selectedEmotionalTags.join(',') : undefined,
      therapyGoals: selectedTherapyGoals.length > 0 ? selectedTherapyGoals.join(',') : undefined,
      moodRange: moodMin !== 1 || moodMax !== 5 ? `${moodMin},${moodMax}` : undefined,
      progressRange: progressMin !== 1 || progressMax !== 10 ? `${progressMin},${progressMax}` : undefined,
    };

    // Remove undefined values
    const cleanFilters = Object.entries(finalFilters).reduce((acc, [key, value]) => {
      if (value !== undefined && value !== '') {
        acc[key as keyof TherapyHistoryFilters] = value;
      }
      return acc;
    }, {} as TherapyHistoryFilters);

    onApply(cleanFilters);
  };

  // Clear all filters
  const handleClear = () => {
    setLocalFilters({});
    setSelectedEmotionalTags([]);
    setSelectedTherapyGoals([]);
    setMoodMin(1);
    setMoodMax(5);
    setProgressMin(1);
    setProgressMax(10);
    onClear();
  };

  // Handle date selection with preset options
  const handleDateSelection = (type: 'from' | 'to') => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const lastWeek = new Date(today);
    lastWeek.setDate(today.getDate() - 7);
    const lastMonth = new Date(today);
    lastMonth.setDate(today.getDate() - 30);

    const formatDateForApi = (date: Date) => date.toISOString().split('T')[0];

    const options = [
      { text: 'Cancel', style: 'cancel' as const },
      { text: 'Clear', onPress: () => updateFilter(type === 'from' ? 'dateFrom' : 'dateTo', '') },
      { text: 'Today', onPress: () => updateFilter(type === 'from' ? 'dateFrom' : 'dateTo', formatDateForApi(today)) },
      { text: 'Yesterday', onPress: () => updateFilter(type === 'from' ? 'dateFrom' : 'dateTo', formatDateForApi(yesterday)) },
      { text: 'Last Week', onPress: () => updateFilter(type === 'from' ? 'dateFrom' : 'dateTo', formatDateForApi(lastWeek)) },
      { text: 'Last Month', onPress: () => updateFilter(type === 'from' ? 'dateFrom' : 'dateTo', formatDateForApi(lastMonth)) },
    ];

    Alert.alert(
      `Select ${type} date`,
      'Choose a preset date or clear the filter',
      options
    );
  };

  // Format date for display
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Select date';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  // Get active filter count
  const getActiveFilterCount = () => {
    let count = 0;
    if (localFilters.dateFrom || localFilters.dateTo) count++;
    if (localFilters.category) count++;
    if (localFilters.searchTerm) count++;
    if (selectedEmotionalTags.length > 0) count++;
    if (selectedTherapyGoals.length > 0) count++;
    if (moodMin !== 1 || moodMax !== 5) count++;
    if (progressMin !== 1 || progressMax !== 10) count++;
    return count;
  };

  // iOS Design Colors
  const IOS_COLORS = {
    primary: '#667EEA',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
  };

  // Render iOS Header
  const renderHeader = () => {
    if (Platform.OS === 'ios') {
      return (
        <View style={iosStyles.header}>
          <View style={iosStyles.headerContent}>
            <TouchableOpacity style={iosStyles.headerButton} onPress={onClose}>
              <Text style={iosStyles.headerButtonText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={iosStyles.headerTitle}>Filter History</Text>
            <TouchableOpacity style={iosStyles.headerButton} onPress={handleClear}>
              <Text style={iosStyles.clearButtonText}>Clear</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return (
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity style={styles.headerButton} onPress={onClose}>
            <Icon name="close" size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Filter History</Text>
          <TouchableOpacity style={styles.headerButton} onPress={handleClear}>
            <Text style={styles.clearButtonText}>Clear</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  };

  // Render Footer
  const renderFooter = () => {
    if (Platform.OS === 'ios') {
      return (
        <View style={iosStyles.footer}>
          <View style={iosStyles.filterCount}>
            <Text style={iosStyles.filterCountText}>
              {getActiveFilterCount()} filters active
            </Text>
          </View>
          <TouchableOpacity style={iosStyles.applyButton} onPress={handleApply}>
            <Text style={iosStyles.applyButtonText}>Apply Filters</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.footer}>
        <View style={styles.filterCount}>
          <Text style={styles.filterCountText}>
            {getActiveFilterCount()} filters active
          </Text>
        </View>
        <TouchableOpacity style={styles.applyButton} onPress={handleApply}>
          <LinearGradient
            colors={['#667eea', '#764ba2']}
            style={styles.applyButtonGradient}
          >
            <Text style={styles.applyButtonText}>Apply Filters</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[Platform.OS === 'ios' ? iosStyles.container : styles.container, { paddingTop: insets.top }]}>
        {renderHeader()}

        {/* Content */}
        <ScrollView style={Platform.OS === 'ios' ? iosStyles.content : styles.content} showsVerticalScrollIndicator={false}>
          {/* Search */}
          <View style={Platform.OS === 'ios' ? iosStyles.section : styles.section}>
            <Text style={Platform.OS === 'ios' ? iosStyles.sectionTitle : styles.sectionTitle}>🔍 Search in Responses</Text>
            <View style={Platform.OS === 'ios' ? iosStyles.searchContainer : styles.searchContainer}>
              <Icon name="search" size={20} color="#9ca3af" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search in responses, insights..."
                value={localFilters.searchTerm || ''}
                onChangeText={(text) => updateFilter('searchTerm', text)}
                placeholderTextColor="#9ca3af"
              />
              {localFilters.searchTerm && (
                <TouchableOpacity onPress={() => updateFilter('searchTerm', '')}>
                  <Icon name="close-circle" size={20} color="#9ca3af" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Date Range */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📅 Date Range</Text>
            <View style={styles.dateRow}>
              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => handleDateSelection('from')}
              >
                <Icon name="calendar" size={16} color="#667eea" />
                <Text style={styles.dateButtonText}>
                  From: {formatDate(localFilters.dateFrom)}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => handleDateSelection('to')}
              >
                <Icon name="calendar" size={16} color="#667eea" />
                <Text style={styles.dateButtonText}>
                  To: {formatDate(localFilters.dateTo)}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Category */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🏷️ Category</Text>
            <View style={styles.categoryGrid}>
              {CATEGORIES.map((category) => (
                <TouchableOpacity
                  key={category.key}
                  style={[
                    styles.categoryButton,
                    localFilters.category === category.key && styles.categoryButtonActive
                  ]}
                  onPress={() =>
                    updateFilter('category',
                      localFilters.category === category.key ? undefined : category.key
                    )
                  }
                >
                  <Text style={styles.categoryEmoji}>{category.emoji}</Text>
                  <Text style={[
                    styles.categoryText,
                    localFilters.category === category.key && styles.categoryTextActive
                  ]}>
                    {category.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Mood Range */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>😊 Mood Range</Text>
            <View style={styles.rangeContainer}>
              <View style={styles.rangeLabels}>
                <Text style={styles.rangeLabel}>Min: {moodMin}</Text>
                <Text style={styles.rangeLabel}>Max: {moodMax}</Text>
              </View>
              <View style={styles.rangeSliders}>
                <View style={styles.sliderContainer}>
                  <Text style={styles.sliderLabel}>Min</Text>
                  <View style={styles.sliderButtons}>
                    {[1, 2, 3, 4, 5].map(value => (
                      <TouchableOpacity
                        key={value}
                        style={[
                          styles.sliderButton,
                          moodMin === value && styles.sliderButtonActive
                        ]}
                        onPress={() => setMoodMin(value)}
                      >
                        <Text style={[
                          styles.sliderButtonText,
                          moodMin === value && styles.sliderButtonTextActive
                        ]}>
                          {value}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.sliderContainer}>
                  <Text style={styles.sliderLabel}>Max</Text>
                  <View style={styles.sliderButtons}>
                    {[1, 2, 3, 4, 5].map(value => (
                      <TouchableOpacity
                        key={value}
                        style={[
                          styles.sliderButton,
                          moodMax === value && styles.sliderButtonActive
                        ]}
                        onPress={() => setMoodMax(value)}
                      >
                        <Text style={[
                          styles.sliderButtonText,
                          moodMax === value && styles.sliderButtonTextActive
                        ]}>
                          {value}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Progress Range */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>⭐ Progress Range</Text>
            <View style={styles.rangeContainer}>
              <View style={styles.rangeLabels}>
                <Text style={styles.rangeLabel}>Min: {progressMin}</Text>
                <Text style={styles.rangeLabel}>Max: {progressMax}</Text>
              </View>
              <View style={styles.rangeSliders}>
                <View style={styles.sliderContainer}>
                  <Text style={styles.sliderLabel}>Min</Text>
                  <View style={styles.sliderButtons}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(value => (
                      <TouchableOpacity
                        key={value}
                        style={[
                          styles.progressButton,
                          progressMin === value && styles.sliderButtonActive
                        ]}
                        onPress={() => setProgressMin(value)}
                      >
                        <Text style={[
                          styles.sliderButtonText,
                          progressMin === value && styles.sliderButtonTextActive
                        ]}>
                          {value}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.sliderContainer}>
                  <Text style={styles.sliderLabel}>Max</Text>
                  <View style={styles.sliderButtons}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(value => (
                      <TouchableOpacity
                        key={value}
                        style={[
                          styles.progressButton,
                          progressMax === value && styles.sliderButtonActive
                        ]}
                        onPress={() => setProgressMax(value)}
                      >
                        <Text style={[
                          styles.sliderButtonText,
                          progressMax === value && styles.sliderButtonTextActive
                        ]}>
                          {value}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* Emotional Tags */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>💭 Emotional Tags</Text>
            <View style={styles.tagsContainer}>
              {EMOTIONAL_TAGS.map((tag) => (
                <TouchableOpacity
                  key={tag}
                  style={[
                    styles.tag,
                    selectedEmotionalTags.includes(tag) && styles.tagActive
                  ]}
                  onPress={() => toggleEmotionalTag(tag)}
                >
                  <Text style={[
                    styles.tagText,
                    selectedEmotionalTags.includes(tag) && styles.tagTextActive
                  ]}>
                    {tag}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Therapy Goals */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🎯 Therapy Goals</Text>
            <View style={styles.goalGrid}>
              {THERAPY_GOALS.map((goal) => (
                <TouchableOpacity
                  key={goal.key}
                  style={[
                    styles.goalButton,
                    selectedTherapyGoals.includes(goal.key) && styles.goalButtonActive
                  ]}
                  onPress={() => toggleTherapyGoal(goal.key)}
                >
                  <Text style={[
                    styles.goalText,
                    selectedTherapyGoals.includes(goal.key) && styles.goalTextActive
                  ]}>
                    {goal.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        {renderFooter()}

      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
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
  headerButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  clearButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#1f2937',
  },
  dateRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  dateButtonText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 8,
  },
  categoryButtonActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  categoryEmoji: {
    fontSize: 14,
    marginRight: 6,
  },
  categoryText: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '500',
  },
  categoryTextActive: {
    color: '#ffffff',
  },
  rangeContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  rangeLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  rangeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  rangeSliders: {
    gap: 16,
  },
  sliderContainer: {
    gap: 8,
  },
  sliderLabel: {
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '500',
  },
  sliderButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  sliderButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  progressButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  sliderButtonActive: {
    backgroundColor: '#667eea',
    borderColor: '#667eea',
  },
  sliderButtonText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '500',
  },
  sliderButtonTextActive: {
    color: '#ffffff',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  tagActive: {
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
  },
  tagText: {
    fontSize: 12,
    color: '#374151',
    fontWeight: '500',
  },
  tagTextActive: {
    color: '#92400e',
  },
  goalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  goalButton: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: 8,
  },
  goalButtonActive: {
    backgroundColor: '#dbeafe',
    borderColor: '#3b82f6',
  },
  goalText: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '500',
  },
  goalTextActive: {
    color: '#1e40af',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  filterCount: {
    flex: 1,
  },
  filterCountText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  applyButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  applyButtonGradient: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  applyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});

// ===== iOS STYLES =====
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerButton: {
    padding: 4,
  },
  headerButtonText: {
    fontSize: 16,
    color: '#667EEA',
    fontWeight: '500',
    fontFamily: 'System',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#0F172A',
    fontFamily: 'System',
  },
  clearButtonText: {
    fontSize: 16,
    color: '#EF4444',
    fontWeight: '500',
    fontFamily: 'System',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 12,
    fontFamily: 'System',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  filterCount: {
    flex: 1,
  },
  filterCountText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
    fontFamily: 'System',
  },
  applyButton: {
    backgroundColor: '#667EEA',
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'System',
  },
});

export default FilterPanel;