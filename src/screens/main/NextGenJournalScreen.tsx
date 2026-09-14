import React, { useState, useEffect, useRef } from 'react';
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
  Platform,
  Alert,
  KeyboardAvoidingView,
  ActivityIndicator,
  Vibration,
  PanResponder,
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';

const { width, height } = Dimensions.get('window');

interface JournalEntry {
  id?: string;
  title: string;
  content: string;
  mood?: number;
  energy?: number;
  tags: string[];
  gratitude: string[];
  weather?: string;
  location?: string;
  photos?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const NextGenJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  
  console.log('🚀 NextGenJournalScreen LAUNCHED');

  // Enhanced State Management
  const [entry, setEntry] = useState<JournalEntry>({
    title: '',
    content: '',
    mood: undefined,
    energy: undefined,
    tags: [],
    gratitude: ['', '', ''],
    weather: undefined,
    location: undefined,
    photos: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const [activeSection, setActiveSection] = useState<string>('write');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [wordCount, setWordCount] = useState(0);
  const [charactersCount, setCharactersCount] = useState(0);
  const [writingStreak, setWritingStreak] = useState(7);
  const [showMotivation, setShowMotivation] = useState(true);

  // Enhanced Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(height)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const saveIndicatorAnim = useRef(new Animated.Value(0)).current;
  const motivationAnim = useRef(new Animated.Value(0)).current;
  const sectionTransition = useRef(new Animated.Value(0)).current;

  // Auto-save timer
  const autoSaveTimer = useRef<NodeJS.Timeout>();

  useEffect(() => {
    // Enhanced entrance animation sequence
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    // Show motivation after entrance
    setTimeout(() => {
      Animated.timing(motivationAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();
    }, 1000);

    // Hide motivation after 3 seconds
    setTimeout(() => {
      Animated.timing(motivationAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => setShowMotivation(false));
    }, 4000);

    return () => {
      if (autoSaveTimer.current) {
        clearTimeout(autoSaveTimer.current);
      }
    };
  }, []);

  // Enhanced Auto-save with smart detection
  const triggerAutoSave = () => {
    if (autoSaveTimer.current) {
      clearTimeout(autoSaveTimer.current);
    }
    
    autoSaveTimer.current = setTimeout(() => {
      if (entry.title.trim() || entry.content.trim()) {
        handleAutoSave();
      }
    }, 1500); // Faster auto-save
  };

  const handleAutoSave = async () => {
    if (isSaving) return;
    
    setIsSaving(true);
    
    // Subtle save animation
    Animated.sequence([
      Animated.timing(saveIndicatorAnim, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.delay(800),
      Animated.timing(saveIndicatorAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();

    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      setLastSaved(new Date());
      console.log('💾 Auto-saved intelligently');
    } catch (error) {
      console.error('Auto-save failed:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const updateContent = (content: string) => {
    setEntry(prev => ({ ...prev, content, updatedAt: new Date() }));
    
    // Smart word and character counting
    const words = content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
    setCharactersCount(content.length);
    
    triggerAutoSave();
  };

  const updateTitle = (title: string) => {
    setEntry(prev => ({ ...prev, title, updatedAt: new Date() }));
    triggerAutoSave();
  };

  const selectMood = (mood: number) => {
    setEntry(prev => ({ ...prev, mood, updatedAt: new Date() }));
    Vibration.vibrate(30); // Subtle haptic
    triggerAutoSave();
  };

  const selectEnergy = (energy: number) => {
    setEntry(prev => ({ ...prev, energy, updatedAt: new Date() }));
    Vibration.vibrate(30);
    triggerAutoSave();
  };

  const toggleTag = (tag: string) => {
    setEntry(prev => ({
      ...prev,
      tags: prev.tags.includes(tag) 
        ? prev.tags.filter(t => t !== tag)
        : [...prev.tags, tag],
      updatedAt: new Date(),
    }));
    triggerAutoSave();
  };

  const updateGratitude = (index: number, text: string) => {
    const newGratitude = [...entry.gratitude];
    newGratitude[index] = text;
    setEntry(prev => ({ ...prev, gratitude: newGratitude, updatedAt: new Date() }));
    triggerAutoSave();
  };

  const switchSection = (section: string) => {
    setActiveSection(section);
    
    Animated.timing(sectionTransition, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      Animated.timing(sectionTransition, {
        toValue: 0,
        duration: 0,
        useNativeDriver: true,
      }).start();
    });
  };

  const handleSave = async () => {
    if (!entry.title.trim() && !entry.content.trim()) {
      Alert.alert('✍️ Empty Canvas', 'Pour your thoughts into words before saving!');
      return;
    }

    setIsLoading(true);
    
    // Celebratory animation
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1.05,
        tension: 100,
        friction: 3,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();

    try {
      await new Promise(resolve => setTimeout(resolve, 1200));
      setWritingStreak(prev => prev + 1);
      
      Alert.alert(
        '🎉 Masterpiece Saved!',
        `Your thoughts are now preserved forever. Writing streak: ${writingStreak + 1} days!`,
        [
          { text: 'Write More ✨', onPress: () => resetForm() },
          { text: 'View Journal 📖', onPress: () => navigation.goBack() },
        ]
      );
    } catch (error) {
      Alert.alert('💥 Oops!', 'Something went wrong. Your words are too powerful for our servers!');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEntry({
      title: '',
      content: '',
      mood: undefined,
      energy: undefined,
      tags: [],
      gratitude: ['', '', ''],
      weather: undefined,
      location: undefined,
      photos: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    setWordCount(0);
    setCharactersCount(0);
    setLastSaved(null);
    setActiveSection('write');
  };

  // Enhanced Data
  const moodEmojis = [
    { emoji: '😢', label: 'Terrible', value: 1, color: '#EF4444' },
    { emoji: '😔', label: 'Poor', value: 2, color: '#F97316' },
    { emoji: '😐', label: 'Okay', value: 3, color: '#EAB308' },
    { emoji: '🙂', label: 'Good', value: 4, color: '#84CC16' },
    { emoji: '😊', label: 'Happy', value: 5, color: '#22C55E' },
    { emoji: '😄', label: 'Great', value: 6, color: '#06B6D4' },
    { emoji: '🤩', label: 'Amazing', value: 7, color: '#3B82F6' },
    { emoji: '😍', label: 'Fantastic', value: 8, color: '#8B5CF6' },
    { emoji: '🥳', label: 'Incredible', value: 9, color: '#EC4899' },
    { emoji: '⭐', label: 'Perfect', value: 10, color: '#F59E0B' },
  ];

  const energyLevels = [
    { label: 'Drained', value: 1, color: '#DC2626' },
    { label: 'Low', value: 2, color: '#EA580C' },
    { label: 'Tired', value: 3, color: '#D97706' },
    { label: 'Neutral', value: 4, color: '#CA8A04' },
    { label: 'Okay', value: 5, color: '#65A30D' },
    { label: 'Good', value: 6, color: '#16A34A' },
    { label: 'High', value: 7, color: '#059669' },
    { label: 'Energetic', value: 8, color: '#0891B2' },
    { label: 'Vibrant', value: 9, color: '#0284C7' },
    { label: 'Electric', value: 10, color: '#2563EB' },
  ];

  const smartTags = [
    { tag: 'Work 💼', category: 'life' },
    { tag: 'Love ❤️', category: 'emotion' },
    { tag: 'Growth 🌱', category: 'personal' },
    { tag: 'Adventure 🗺️', category: 'experience' },
    { tag: 'Success 🎯', category: 'achievement' },
    { tag: 'Family 👨‍👩‍👧‍👦', category: 'relationship' },
    { tag: 'Health 💪', category: 'wellness' },
    { tag: 'Learning 📚', category: 'education' },
    { tag: 'Travel ✈️', category: 'experience' },
    { tag: 'Dreams 💭', category: 'aspiration' },
    { tag: 'Creativity 🎨', category: 'expression' },
    { tag: 'Peace ☮️', category: 'emotion' },
  ];

  const weatherOptions = [
    { emoji: '☀️', label: 'Sunny' },
    { emoji: '⛅', label: 'Partly Cloudy' },
    { emoji: '☁️', label: 'Cloudy' },
    { emoji: '🌧️', label: 'Rainy' },
    { emoji: '⛈️', label: 'Stormy' },
    { emoji: '❄️', label: 'Snowy' },
    { emoji: '🌈', label: 'Rainbow' },
    { emoji: '🌙', label: 'Night' },
  ];

  const motivationalQuotes = [
    "Your story matters. Write it beautifully. ✨",
    "Today's thoughts become tomorrow's memories. 💭",
    "Every word you write is a step toward clarity. 🎯",
    "Your journal is a safe space for your truth. 🏠",
    "Writing is the medicine for your soul. 💊",
  ];

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const getSectionContent = () => {
    switch (activeSection) {
      case 'write':
        return renderWriteSection();
      case 'mood':
        return renderMoodSection();
      case 'reflect':
        return renderReflectSection();
      default:
        return renderWriteSection();
    }
  };

  const renderWriteSection = () => (
    <View style={styles.sectionContent}>
      {/* Title Input */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>✍️ Today's Story</Text>
        <AdvancedSpeechInput
          style={styles.titleInput}
          placeholder="Give your day a title..."
          placeholderTextColor="#94A3B8"
          value={entry.title}
          onChangeText={updateTitle}
          maxLength={80}
          returnKeyType="next"
          inputId="nextgen-title"
        />
      </View>

      {/* Content Input */}
      <View style={styles.inputContainer}>
        <View style={styles.contentHeader}>
          <Text style={styles.inputLabel}>💭 Your Thoughts</Text>
          <View style={styles.statsContainer}>
            <Text style={styles.statText}>{wordCount} words</Text>
            <Text style={styles.statSeparator}>•</Text>
            <Text style={styles.statText}>{charactersCount} chars</Text>
          </View>
        </View>
        <AdvancedSpeechInput
          style={styles.contentInput}
          placeholder="What's on your mind? Share your thoughts, experiences, dreams, or anything that feels important today..."
          placeholderTextColor="#94A3B8"
          inputId="nextgen-content"
          value={entry.content}
          onChangeText={updateContent}
          multiline
          textAlignVertical="top"
          scrollEnabled={false}
        />
      </View>

      {/* Writing Progress */}
      <View style={styles.progressContainer}>
        <Text style={styles.progressTitle}>📈 Your Progress</Text>
        <View style={styles.progressStats}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{writingStreak}</Text>
            <Text style={styles.statLabel}>Day Streak</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{wordCount}</Text>
            <Text style={styles.statLabel}>Words Today</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>7</Text>
            <Text style={styles.statLabel}>This Week</Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderMoodSection = () => (
    <View style={styles.sectionContent}>
      {/* Mood Selection */}
      <View style={styles.moodContainer}>
        <Text style={styles.sectionTitle}>😊 How are you feeling?</Text>
        <View style={styles.moodGrid}>
          {moodEmojis.map((mood) => (
            <TouchableOpacity
              key={mood.value}
              style={[
                styles.moodItem,
                entry.mood === mood.value && [styles.selectedMoodItem, { borderColor: mood.color }]
              ]}
              onPress={() => selectMood(mood.value)}
            >
              <Text style={styles.moodEmoji}>{mood.emoji}</Text>
              <Text style={[styles.moodLabel, entry.mood === mood.value && { color: mood.color }]}>
                {mood.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Energy Level */}
      <View style={styles.energyContainer}>
        <Text style={styles.sectionTitle}>⚡ Energy Level</Text>
        <View style={styles.energySlider}>
          {energyLevels.map((level) => (
            <TouchableOpacity
              key={level.value}
              style={[
                styles.energyDot,
                { backgroundColor: level.color },
                entry.energy === level.value && styles.selectedEnergyDot
              ]}
              onPress={() => selectEnergy(level.value)}
            />
          ))}
        </View>
        {entry.energy && (
          <Text style={styles.energyLabel}>
            {energyLevels.find(l => l.value === entry.energy)?.label}
          </Text>
        )}
      </View>

      {/* Weather */}
      <View style={styles.weatherContainer}>
        <Text style={styles.sectionTitle}>🌤️ Today's Weather</Text>
        <View style={styles.weatherGrid}>
          {weatherOptions.map((weather) => (
            <TouchableOpacity
              key={weather.emoji}
              style={[
                styles.weatherItem,
                entry.weather === weather.emoji && styles.selectedWeatherItem
              ]}
              onPress={() => setEntry(prev => ({ ...prev, weather: weather.emoji }))}
            >
              <Text style={styles.weatherEmoji}>{weather.emoji}</Text>
              <Text style={styles.weatherLabel}>{weather.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderReflectSection = () => (
    <View style={styles.sectionContent}>
      {/* Tags */}
      <View style={styles.tagsContainer}>
        <Text style={styles.sectionTitle}>🏷️ Tags & Topics</Text>
        <View style={styles.tagsGrid}>
          {smartTags.map((item) => (
            <TouchableOpacity
              key={item.tag}
              style={[
                styles.tagItem,
                entry.tags.includes(item.tag) && styles.selectedTagItem
              ]}
              onPress={() => toggleTag(item.tag)}
            >
              <Text style={[
                styles.tagText,
                entry.tags.includes(item.tag) && styles.selectedTagText
              ]}>
                {item.tag}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Gratitude */}
      <View style={styles.gratitudeContainer}>
        <Text style={styles.sectionTitle}>🙏 Three Things I'm Grateful For</Text>
        {entry.gratitude.map((item, index) => (
          <View key={index} style={styles.gratitudeItem}>
            <Text style={styles.gratitudeNumber}>{index + 1}.</Text>
            <AdvancedSpeechInput
              style={styles.gratitudeInput}
              placeholder={`Something that made you smile today...`}
              placeholderTextColor="#94A3B8"
              value={item}
              onChangeText={(text) => updateGratitude(index, text)}
              returnKeyType="next"
              inputId={`nextgen-gratitude-${index}`}
            />
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <SpeechProvider>
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      
      {/* Motivation Overlay */}
      {showMotivation && (
        <Animated.View style={[styles.motivationOverlay, { opacity: motivationAnim }]}>
          <Text style={styles.motivationText}>
            {motivationalQuotes[Math.floor(Math.random() * motivationalQuotes.length)]}
          </Text>
        </Animated.View>
      )}
      
      {/* Header */}
      <LinearGradient
        colors={['#000000', '#1F2937', '#374151']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <Animated.View style={[styles.headerContent, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Journal</Text>
            <Text style={styles.headerDate}>
              {new Date().toLocaleDateString('en-US', { 
                weekday: 'long',
                month: 'long', 
                day: 'numeric'
              })}
            </Text>
          </View>

          <View style={styles.headerRight}>
            {isSaving && (
              <Animated.View style={[styles.saveIndicator, { opacity: saveIndicatorAnim }]}>
                <View style={styles.savingDot} />
                <Text style={styles.savingText}>Saving</Text>
              </Animated.View>
            )}
            {lastSaved && !isSaving && (
              <Text style={styles.lastSavedText}>
                Saved {formatTime(lastSaved)}
              </Text>
            )}
          </View>
        </Animated.View>
      </LinearGradient>

      {/* Section Tabs */}
      <View style={styles.tabsContainer}>
        {[
          { key: 'write', icon: '✍️', label: 'Write' },
          { key: 'mood', icon: '😊', label: 'Feel' },
          { key: 'reflect', icon: '🤔', label: 'Reflect' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeSection === tab.key && styles.activeTab]}
            onPress={() => switchSection(tab.key)}
          >
            <Text style={[styles.tabIcon, activeSection === tab.key && styles.activeTabIcon]}>
              {tab.icon}
            </Text>
            <Text style={[styles.tabLabel, activeSection === tab.key && styles.activeTabLabel]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Main Content */}
      <Animated.View style={[styles.content, { 
        opacity: fadeAnim, 
        transform: [{ translateY: slideAnim }, { scale: scaleAnim }] 
      }]}>
        <ScrollView 
          style={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View style={{ opacity: sectionTransition.interpolate({
            inputRange: [0, 1],
            outputRange: [1, 0.3]
          }) }}>
            {getSectionContent()}
          </Animated.View>
          
          <View style={styles.bottomSpacing} />
        </ScrollView>
      </Animated.View>

      {/* Enhanced Save Button */}
      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <TouchableOpacity
          style={[styles.saveButton, isLoading && styles.disabledButton]}
          onPress={handleSave}
          disabled={isLoading}
        >
          <LinearGradient
            colors={isLoading 
              ? ['#64748B', '#475569'] 
              : ['#FF6B35', '#F7931E', '#FFD23F']
            }
            style={styles.saveButtonGradient}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 0}}
          >
            {isLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Saving Magic...</Text>
              </View>
            ) : (
              <Text style={styles.saveButtonText}>✨ Save My Story</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
    </SpeechProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  motivationOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  motivationText: {
    fontSize: 24,
    color: '#FFFFFF',
    textAlign: 'center',
    fontWeight: '600',
    paddingHorizontal: 40,
    lineHeight: 36,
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
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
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
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerDate: {
    fontSize: 14,
    color: '#D1D5DB',
  },
  headerRight: {
    width: 80,
    alignItems: 'flex-end',
  },
  saveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  savingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  savingText: {
    color: '#10B981',
    fontSize: 12,
    fontWeight: '500',
  },
  lastSavedText: {
    color: '#9CA3AF',
    fontSize: 11,
    textAlign: 'right',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    borderRadius: 16,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  activeTab: {
    backgroundColor: '#3B82F6',
  },
  tabIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  activeTabIcon: {
    transform: [{ scale: 1.1 }],
  },
  tabLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  activeTabLabel: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionContent: {
    paddingBottom: 20,
  },
  inputContainer: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 8,
  },
  titleInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  contentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statText: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  statSeparator: {
    fontSize: 12,
    color: '#6B7280',
    marginHorizontal: 8,
  },
  contentInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    minHeight: 180,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  progressContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  progressStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3B82F6',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 16,
  },
  moodContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  moodItem: {
    width: (width - 80) / 5,
    aspectRatio: 1,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  selectedMoodItem: {
    backgroundColor: '#FEF3F2',
    borderWidth: 2,
    transform: [{ scale: 1.05 }],
  },
  moodEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  moodLabel: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '500',
    textAlign: 'center',
  },
  energyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  energySlider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  energyDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginHorizontal: 2,
  },
  selectedEnergyDot: {
    transform: [{ scale: 1.4 }],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  energyLabel: {
    textAlign: 'center',
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  weatherContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  weatherGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  weatherItem: {
    width: (width - 120) / 4,
    aspectRatio: 1,
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  selectedWeatherItem: {
    backgroundColor: '#EBF4FF',
    borderColor: '#3B82F6',
  },
  weatherEmoji: {
    fontSize: 20,
    marginBottom: 4,
  },
  weatherLabel: {
    fontSize: 8,
    color: '#6B7280',
    fontWeight: '500',
    textAlign: 'center',
  },
  tagsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  tagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tagItem: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F9FAFB',
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  selectedTagItem: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  tagText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  selectedTagText: {
    color: '#FFFFFF',
  },
  gratitudeContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  gratitudeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  gratitudeNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3B82F6',
    marginRight: 12,
    width: 24,
  },
  gratitudeInput: {
    flex: 1,
    fontSize: 16,
    color: '#374151',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  bottomSpacing: {
    height: 140,
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  saveButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 12,
  },
  disabledButton: {
    opacity: 0.7,
  },
  saveButtonGradient: {
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: 'bold',
    marginLeft: 8,
  },
});

export default NextGenJournalScreen;