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
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import SimpleSpeechInput from '../../components/speech/SimpleSpeechInput';

const { width, height } = Dimensions.get('window');

interface JournalEntry {
  id?: string;
  title: string;
  content: string;
  mood: number;
  energy: number;
  gratitude: string[];
  tags: string[];
  weather?: string;
  location?: string;
  createdAt: Date;
}

const ModernJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  
  console.log('🏠 ModernJournalScreen MOUNTED - Navigation successful!');
  const [entry, setEntry] = useState<JournalEntry>({
    title: '',
    content: '',
    mood: 5,
    energy: 5,
    gratitude: ['', '', ''],
    tags: [],
    createdAt: new Date(),
  });
  
  const [currentSection, setCurrentSection] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(width)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const sections = [
    { title: 'Your Story', icon: '✍️' },
    { title: 'How You Feel', icon: '💭' },
    { title: 'Gratitude', icon: '🙏' },
    { title: 'Reflection', icon: '✨' },
  ];

  const moodEmojis = ['😢', '😔', '😐', '😊', '😄', '🤩', '😍', '🥳', '🚀', '⭐'];
  const energyColors = ['#FF6B6B', '#FF8E53', '#FF9F43', '#FFC048', '#F7DC6F', '#B8E994', '#78E08F', '#00D2D3', '#0FB9B1', '#006BA6'];

  const weatherOptions = ['☀️', '⛅', '☁️', '🌧️', '⛈️', '❄️', '🌈'];
  const predefinedTags = ['Work', 'Health', 'Family', 'Travel', 'Goals', 'Learning', 'Mindfulness', 'Creativity'];

  const handleSave = async () => {
    if (!entry.title.trim() || !entry.content.trim()) {
      Alert.alert('Missing Information', 'Please add a title and write something in your journal.');
      return;
    }

    setIsLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      Alert.alert('Success', 'Your journal entry has been saved!', [
        { text: 'OK', onPress: () => resetForm() }
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to save your entry. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEntry({
      title: '',
      content: '',
      mood: 5,
      energy: 5,
      gratitude: ['', '', ''],
      tags: [],
      createdAt: new Date(),
    });
    setCurrentSection(0);
  };

  const addTag = (tag: string) => {
    if (!entry.tags.includes(tag)) {
      setEntry(prev => ({ ...prev, tags: [...prev.tags, tag] }));
    }
  };

  const removeTag = (tagToRemove: string) => {
    setEntry(prev => ({ ...prev, tags: prev.tags.filter(tag => tag !== tagToRemove) }));
  };

  const scrollToSection = (index: number) => {
    setCurrentSection(index);
    scrollViewRef.current?.scrollTo({ x: index * width, animated: true });
  };

  const renderStorySection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>What's on your mind today?</Text>
      <View style={styles.inputContainer}>
        <SimpleSpeechInput
          value={entry.title}
          onChangeText={(text) => setEntry(prev => ({ ...prev, title: text }))}
          placeholder="Give your entry a title..."
          multiline={false}
          style={styles.titleInput}
        />
        <SimpleSpeechInput
          value={entry.content}
          onChangeText={(text) => setEntry(prev => ({ ...prev, content: text }))}
          placeholder="Share your thoughts, experiences, and feelings..."
          multiline={true}
          style={styles.contentInput}
        />
      </View>
    </View>
  );

  const renderMoodSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>How are you feeling?</Text>
      
      <View style={styles.moodContainer}>
        <Text style={styles.subTitle}>Mood</Text>
        <View style={styles.moodGrid}>
          {moodEmojis.map((emoji, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.moodItem,
                entry.mood === index && styles.selectedMoodItem
              ]}
              onPress={() => setEntry(prev => ({ ...prev, mood: index }))}
            >
              <Text style={styles.moodEmoji}>{emoji}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.energyContainer}>
        <Text style={styles.subTitle}>Energy Level</Text>
        <View style={styles.energySlider}>
          {energyColors.map((color, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.energyDot,
                { backgroundColor: color },
                entry.energy === index && styles.selectedEnergyDot
              ]}
              onPress={() => setEntry(prev => ({ ...prev, energy: index }))}
            />
          ))}
        </View>
      </View>

      <View style={styles.weatherContainer}>
        <Text style={styles.subTitle}>Weather</Text>
        <View style={styles.weatherGrid}>
          {weatherOptions.map((weather, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.weatherItem,
                entry.weather === weather && styles.selectedWeatherItem
              ]}
              onPress={() => setEntry(prev => ({ ...prev, weather }))}
            >
              <Text style={styles.weatherEmoji}>{weather}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderGratitudeSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>What are you grateful for?</Text>
      <Text style={styles.sectionSubtitle}>List three things that made you smile today</Text>
      
      {entry.gratitude.map((item, index) => (
        <View key={index} style={styles.gratitudeItem}>
          <Text style={styles.gratitudeNumber}>{index + 1}</Text>
          <SimpleSpeechInput
            value={item}
            onChangeText={(text) => {
              const newGratitude = [...entry.gratitude];
              newGratitude[index] = text;
              setEntry(prev => ({ ...prev, gratitude: newGratitude }));
            }}
            placeholder="Something you're grateful for..."
            multiline={true}
            style={styles.gratitudeInput}
          />
        </View>
      ))}
    </View>
  );

  const renderTagsSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Add some tags</Text>
      <Text style={styles.sectionSubtitle}>Help organize your thoughts</Text>
      
      <View style={styles.tagsContainer}>
        <Text style={styles.subTitle}>Quick Tags</Text>
        <View style={styles.tagGrid}>
          {predefinedTags.map((tag) => (
            <TouchableOpacity
              key={tag}
              style={[
                styles.tagItem,
                entry.tags.includes(tag) && styles.selectedTagItem
              ]}
              onPress={() => entry.tags.includes(tag) ? removeTag(tag) : addTag(tag)}
            >
              <Text style={[
                styles.tagText,
                entry.tags.includes(tag) && styles.selectedTagText
              ]}>
                {tag}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {entry.tags.length > 0 && (
        <View style={styles.selectedTagsContainer}>
          <Text style={styles.subTitle}>Selected Tags</Text>
          <View style={styles.selectedTagsList}>
            {entry.tags.map((tag) => (
              <View key={tag} style={styles.selectedTag}>
                <Text style={styles.selectedTagText}>{tag}</Text>
                <TouchableOpacity onPress={() => removeTag(tag)}>
                  <Text style={styles.removeTagText}>×</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" backgroundColor="#1E293B" />
      
      <LinearGradient
        colors={['#1E293B', '#334155', '#475569']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <Animated.View style={[styles.headerContent, { opacity: fadeAnim }]}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => {
              console.log('🔙 Back button pressed');
              navigation.goBack();
            }}
          >
            <Text style={styles.backButtonText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Journal Entry</Text>
          <Text style={styles.headerDate}>
            {new Date().toLocaleDateString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </Text>
        </Animated.View>
      </LinearGradient>

      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${((currentSection + 1) / sections.length) * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {currentSection + 1} of {sections.length}
        </Text>
      </View>

      <View style={styles.sectionTabs}>
        {sections.map((section, index) => (
          <TouchableOpacity
            key={index}
            style={[styles.sectionTab, currentSection === index && styles.activeSectionTab]}
            onPress={() => scrollToSection(index)}
          >
            <Text style={styles.sectionTabIcon}>{section.icon}</Text>
            <Text style={[
              styles.sectionTabText,
              currentSection === index && styles.activeSectionTabText
            ]}>
              {section.title}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Animated.View style={[styles.content, { transform: [{ translateX: slideAnim }] }]}>
        <ScrollView
          ref={scrollViewRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) => {
            const index = Math.round(event.nativeEvent.contentOffset.x / width);
            setCurrentSection(index);
          }}
        >
          {renderStorySection()}
          {renderMoodSection()}
          {renderGratitudeSection()}
          {renderTagsSection()}
        </ScrollView>
      </Animated.View>

      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <View style={styles.footerButtons}>
          {currentSection > 0 && (
            <TouchableOpacity
              style={styles.prevButton}
              onPress={() => scrollToSection(currentSection - 1)}
            >
              <Text style={styles.prevButtonText}>Previous</Text>
            </TouchableOpacity>
          )}
          
          <View style={styles.spacer} />
          
          {currentSection < sections.length - 1 ? (
            <TouchableOpacity
              style={styles.nextButton}
              onPress={() => scrollToSection(currentSection + 1)}
            >
              <Text style={styles.nextButtonText}>Next</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.saveButton, isLoading && styles.disabledButton]}
              onPress={handleSave}
              disabled={isLoading}
            >
              <LinearGradient
                colors={['#3B82F6', '#1D4ED8']}
                style={styles.saveButtonGradient}
              >
                <Text style={styles.saveButtonText}>
                  {isLoading ? 'Saving...' : 'Save Entry'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContent: {
    alignItems: 'center',
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 10,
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
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerDate: {
    fontSize: 16,
    color: '#CBD5E1',
  },
  progressContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    marginRight: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  sectionTabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  sectionTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    marginHorizontal: 4,
    borderRadius: 12,
  },
  activeSectionTab: {
    backgroundColor: '#3B82F6',
  },
  sectionTabIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  sectionTabText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  activeSectionTabText: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  section: {
    width,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 16,
    color: '#64748B',
    marginBottom: 24,
  },
  inputContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  titleInput: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  contentInput: {
    fontSize: 16,
    minHeight: 200,
    lineHeight: 24,
  },
  moodContainer: {
    marginBottom: 32,
  },
  subTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  moodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  moodItem: {
    width: (width - 80) / 5,
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  selectedMoodItem: {
    backgroundColor: '#3B82F6',
    transform: [{ scale: 1.1 }],
  },
  moodEmoji: {
    fontSize: 24,
  },
  energyContainer: {
    marginBottom: 32,
  },
  energySlider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  energyDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginHorizontal: 4,
  },
  selectedEnergyDot: {
    transform: [{ scale: 1.3 }],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  weatherContainer: {
    marginBottom: 16,
  },
  weatherGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  weatherItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginRight: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  selectedWeatherItem: {
    backgroundColor: '#3B82F6',
  },
  weatherEmoji: {
    fontSize: 20,
  },
  gratitudeItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  gratitudeNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#3B82F6',
    marginRight: 16,
    marginTop: 4,
  },
  gratitudeInput: {
    flex: 1,
    fontSize: 16,
    minHeight: 40,
  },
  tagsContainer: {
    marginBottom: 24,
  },
  tagGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tagItem: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  selectedTagItem: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  tagText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  selectedTagText: {
    color: '#FFFFFF',
  },
  selectedTagsContainer: {
    marginTop: 16,
  },
  selectedTagsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  selectedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  selectedTagText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '500',
  },
  removeTagText: {
    fontSize: 18,
    color: '#64748B',
    marginLeft: 8,
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  footerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  spacer: {
    flex: 1,
  },
  prevButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
  },
  prevButtonText: {
    fontSize: 16,
    color: '#64748B',
    fontWeight: '500',
  },
  nextButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
  },
  nextButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  saveButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  disabledButton: {
    opacity: 0.6,
  },
  saveButtonGradient: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default ModernJournalScreen;