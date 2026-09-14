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
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AdvancedSpeechInput from '../../components/speech/AdvancedSpeechInput';
import { SpeechProvider } from '../../contexts/SpeechContext';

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
  photos?: string[];
  template?: string;
  createdAt: Date;
}

const journalTemplates = [
  {
    id: 'daily',
    name: 'Daily Reflection',
    icon: '🌅',
    prompts: [
      'What made today special?',
      'What challenged me today?',
      'What am I grateful for?',
      'How did I grow today?'
    ]
  },
  {
    id: 'gratitude',
    name: 'Gratitude Focus',
    icon: '🙏',
    prompts: [
      'Three things I\'m grateful for:',
      'Someone who made my day better:',
      'A moment that brought me joy:',
      'Something I often take for granted:'
    ]
  },
  {
    id: 'goals',
    name: 'Goal Setting',
    icon: '🎯',
    prompts: [
      'What do I want to achieve?',
      'What steps will I take?',
      'What obstacles might I face?',
      'How will I celebrate success?'
    ]
  },
  {
    id: 'creative',
    name: 'Creative Flow',
    icon: '🎨',
    prompts: [
      'What inspired me today?',
      'An idea I want to explore:',
      'Something beautiful I noticed:',
      'How can I express this creatively?'
    ]
  }
];

const EnhancedJournalScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [entry, setEntry] = useState<JournalEntry>({
    title: '',
    content: '',
    mood: 5,
    energy: 5,
    gratitude: ['', '', ''],
    tags: [],
    photos: [],
    createdAt: new Date(),
  });
  
  const [currentSection, setCurrentSection] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [wordCount, setWordCount] = useState(0);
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

  useEffect(() => {
    const words = entry.content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  }, [entry.content]);

  const sections = [
    { title: 'Choose Style', icon: '✨' },
    { title: 'Your Story', icon: '✍️' },
    { title: 'How You Feel', icon: '💭' },
    { title: 'Gratitude', icon: '🙏' },
    { title: 'Finishing Touches', icon: '🎀' },
  ];

  const moodEmojis = ['😢', '😔', '😐', '😊', '😄', '🤩', '😍', '🥳', '🚀', '⭐'];
  const energyColors = ['#FF6B6B', '#FF8E53', '#FF9F43', '#FFC048', '#F7DC6F', '#B8E994', '#78E08F', '#00D2D3', '#0FB9B1', '#006BA6'];
  const weatherOptions = ['☀️', '⛅', '☁️', '🌧️', '⛈️', '❄️', '🌈', '🌙', '⭐'];
  const predefinedTags = ['Work', 'Health', 'Family', 'Travel', 'Goals', 'Learning', 'Mindfulness', 'Creativity', 'Friendship', 'Adventure'];

  const handleSave = async () => {
    if (!entry.title.trim() || !entry.content.trim()) {
      Alert.alert('Missing Information', 'Please add a title and write something in your journal.');
      return;
    }

    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      Alert.alert('Success', 'Your journal entry has been saved beautifully!', [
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
      photos: [],
      createdAt: new Date(),
    });
    setSelectedTemplate(null);
    setCurrentSection(0);
    setWordCount(0);
  };

  const applyTemplate = (template: any) => {
    setSelectedTemplate(template.id);
    const templateContent = template.prompts.map((prompt: string, index: number) => 
      `${prompt}\n\n`
    ).join('');
    
    setEntry(prev => ({ 
      ...prev, 
      content: templateContent,
      template: template.id 
    }));
    setShowTemplates(false);
    scrollToSection(1);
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

  const renderTemplateSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Choose Your Writing Style</Text>
      <Text style={styles.sectionSubtitle}>Pick a template to guide your thoughts, or start fresh</Text>
      
      <View style={styles.templatesGrid}>
        {journalTemplates.map((template) => (
          <TouchableOpacity
            key={template.id}
            style={[
              styles.templateCard,
              selectedTemplate === template.id && styles.selectedTemplateCard
            ]}
            onPress={() => applyTemplate(template)}
          >
            <Text style={styles.templateIcon}>{template.icon}</Text>
            <Text style={styles.templateName}>{template.name}</Text>
            <Text style={styles.templateDescription}>
              {template.prompts.length} prompts
            </Text>
          </TouchableOpacity>
        ))}
        
        <TouchableOpacity
          style={[
            styles.templateCard,
            !selectedTemplate && styles.selectedTemplateCard
          ]}
          onPress={() => {
            setSelectedTemplate(null);
            setEntry(prev => ({ ...prev, content: '', template: undefined }));
          }}
        >
          <Text style={styles.templateIcon}>📝</Text>
          <Text style={styles.templateName}>Free Form</Text>
          <Text style={styles.templateDescription}>Write freely</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderStorySection = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Your Story</Text>
        <View style={styles.wordCountBadge}>
          <Text style={styles.wordCountText}>{wordCount} words</Text>
        </View>
      </View>
      
      {selectedTemplate && (
        <View style={styles.templateBadge}>
          <Text style={styles.templateBadgeText}>
            {journalTemplates.find(t => t.id === selectedTemplate)?.icon} 
            {' '}
            {journalTemplates.find(t => t.id === selectedTemplate)?.name}
          </Text>
        </View>
      )}
      
      <View style={styles.inputContainer}>
        <AdvancedSpeechInput
          style={styles.titleInput}
          placeholder="Give your story a beautiful title..."
          placeholderTextColor="#94A3B8"
          value={entry.title}
          onChangeText={(text) => setEntry(prev => ({ ...prev, title: text }))}
          multiline={false}
          inputId="enhanced-title"
        />
        <AdvancedSpeechInput
          style={[
            styles.contentInput,
            selectedTemplate && styles.templateContentInput
          ]}
          placeholder={selectedTemplate ? "Follow the prompts or write freely..." : "Share your thoughts, experiences, and feelings..."}
          placeholderTextColor="#94A3B8"
          value={entry.content}
          onChangeText={(text) => setEntry(prev => ({ ...prev, content: text }))}
          multiline
          textAlignVertical="top"
          inputId="enhanced-content"
        />
      </View>
      
      <View style={styles.writingTools}>
        <TouchableOpacity style={styles.tool}>
          <Text style={styles.toolIcon}>📷</Text>
          <Text style={styles.toolText}>Add Photo</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tool}>
          <Text style={styles.toolIcon}>📍</Text>
          <Text style={styles.toolText}>Location</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tool}>
          <Text style={styles.toolIcon}>💾</Text>
          <Text style={styles.toolText}>Auto-save</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderMoodSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>How are you feeling?</Text>
      
      <View style={styles.moodContainer}>
        <Text style={styles.subTitle}>Overall Mood</Text>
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
              <Text style={styles.moodLabel}>{index + 1}</Text>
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
        <View style={styles.energyLabels}>
          <Text style={styles.energyLabel}>Low</Text>
          <Text style={styles.energyLabel}>High</Text>
        </View>
      </View>

      <View style={styles.weatherContainer}>
        <Text style={styles.subTitle}>Weather & Atmosphere</Text>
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
      <Text style={styles.sectionTitle}>Gratitude Moment</Text>
      <Text style={styles.sectionSubtitle}>What brightened your day today?</Text>
      
      {entry.gratitude.map((item, index) => (
        <View key={index} style={styles.gratitudeItem}>
          <View style={styles.gratitudeNumber}>
            <Text style={styles.gratitudeNumberText}>{index + 1}</Text>
          </View>
          <AdvancedSpeechInput
            style={styles.gratitudeInput}
            placeholder={`Something that made you smile...`}
            placeholderTextColor="#94A3B8"
            value={item}
            onChangeText={(text) => {
              const newGratitude = [...entry.gratitude];
              newGratitude[index] = text;
              setEntry(prev => ({ ...prev, gratitude: newGratitude }));
            }}
            multiline
            inputId={`enhanced-gratitude-${index}`}
          />
        </View>
      ))}
      
      <View style={styles.gratitudeTip}>
        <Text style={styles.gratitudeTipText}>
          💡 Research shows that practicing gratitude can improve happiness and reduce stress
        </Text>
      </View>
    </View>
  );

  const renderFinishingSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Add the Perfect Tags</Text>
      <Text style={styles.sectionSubtitle}>Help organize and remember this moment</Text>
      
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
          <Text style={styles.subTitle}>Your Tags</Text>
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
      
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>📖 Entry Summary</Text>
        <Text style={styles.summaryText}>
          {wordCount} words • {entry.tags.length} tags • {moodEmojis[entry.mood]} mood
        </Text>
        {entry.weather && (
          <Text style={styles.summaryText}>Weather: {entry.weather}</Text>
        )}
      </View>
    </View>
  );

  return (
    <SpeechProvider>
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
          <Text style={styles.headerTitle}>Enhanced Journal</Text>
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
          <Animated.View 
            style={[
              styles.progressFill, 
              { width: `${((currentSection + 1) / sections.length) * 100}%` }
            ]} 
          />
        </View>
        <Text style={styles.progressText}>
          {currentSection + 1} of {sections.length}
        </Text>
      </View>

      <View style={styles.sectionTabs}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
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
        </ScrollView>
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
          {renderTemplateSection()}
          {renderStorySection()}
          {renderMoodSection()}
          {renderGratitudeSection()}
          {renderFinishingSection()}
        </ScrollView>
      </Animated.View>

      <View style={[styles.footer, { paddingBottom: insets.bottom }]}>
        <View style={styles.footerButtons}>
          {currentSection > 0 && (
            <TouchableOpacity
              style={styles.prevButton}
              onPress={() => scrollToSection(currentSection - 1)}
            >
              <Text style={styles.prevButtonText}>← Previous</Text>
            </TouchableOpacity>
          )}
          
          <View style={styles.spacer} />
          
          {currentSection < sections.length - 1 ? (
            <TouchableOpacity
              style={styles.nextButton}
              onPress={() => scrollToSection(currentSection + 1)}
            >
              <LinearGradient
                colors={['#3B82F6', '#1D4ED8']}
                style={styles.nextButtonGradient}
              >
                <Text style={styles.nextButtonText}>Next →</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.saveButton, isLoading && styles.disabledButton]}
              onPress={handleSave}
              disabled={isLoading}
            >
              <LinearGradient
                colors={['#10B981', '#047857']}
                style={styles.saveButtonGradient}
              >
                <Text style={styles.saveButtonText}>
                  {isLoading ? '✨ Saving...' : '✨ Save Beautiful Entry'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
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
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContent: {
    alignItems: 'center',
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
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    marginRight: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  sectionTabs: {
    paddingVertical: 12,
    paddingLeft: 20,
  },
  sectionTab: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginRight: 8,
    borderRadius: 12,
    minWidth: 80,
  },
  activeSectionTab: {
    backgroundColor: '#3B82F6',
  },
  sectionTabIcon: {
    fontSize: 16,
    marginBottom: 4,
  },
  sectionTabText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
    textAlign: 'center',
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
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
  wordCountBadge: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  wordCountText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  templateBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  templateBadgeText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
  templatesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  templateCard: {
    width: (width - 60) / 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedTemplateCard: {
    borderColor: '#3B82F6',
    backgroundColor: '#EEF2FF',
  },
  templateIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  templateName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 4,
  },
  templateDescription: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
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
    marginBottom: 16,
  },
  titleInput: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  contentInput: {
    fontSize: 16,
    color: '#374151',
    minHeight: 200,
    lineHeight: 24,
  },
  templateContentInput: {
    minHeight: 250,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  writingTools: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  tool: {
    alignItems: 'center',
  },
  toolIcon: {
    fontSize: 20,
    marginBottom: 4,
  },
  toolText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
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
    fontSize: 20,
    marginBottom: 4,
  },
  moodLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  energyContainer: {
    marginBottom: 32,
  },
  energySlider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  energyDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginHorizontal: 2,
  },
  selectedEnergyDot: {
    transform: [{ scale: 1.3 }],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  energyLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  energyLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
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
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  gratitudeNumberText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  gratitudeInput: {
    flex: 1,
    fontSize: 16,
    color: '#374151',
    minHeight: 40,
  },
  gratitudeTip: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  gratitudeTipText: {
    fontSize: 14,
    color: '#92400E',
    textAlign: 'center',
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
    marginBottom: 24,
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
  summaryCard: {
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 8,
  },
  summaryText: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 4,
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
    borderRadius: 12,
    overflow: 'hidden',
  },
  nextButtonGradient: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    alignItems: 'center',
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

export default EnhancedJournalScreen;