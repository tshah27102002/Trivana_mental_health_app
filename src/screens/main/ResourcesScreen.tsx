import React, { useState, useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Animated,
  Easing,
  Alert
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../contexts';
import { SafeScreen, ChatErrorBoundary } from '../../components/common';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Activity {
  id: string;
  title: string;
  description: string;
  duration: string;
  category: string;
  icon: string;
  color: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  featured?: boolean;
}

interface Resource {
  id: string;
  title: string;
  description: string;
  type: 'article' | 'video' | 'audio' | 'guide';
  duration?: string;
  icon: string;
  color: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

const ResourcesScreen: React.FC = () => {
  const navigation = useNavigation();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);
  
  const categories: Category[] = [
    { id: 'all', name: 'All', icon: 'grid-outline', color: '#6366F1' },
    { id: 'mindfulness', name: 'Mindfulness', icon: 'leaf-outline', color: '#10B981' },
    { id: 'breathing', name: 'Breathing', icon: 'fitness-outline', color: '#3B82F6' },
    { id: 'sleep', name: 'Sleep', icon: 'moon-outline', color: '#8B5CF6' },
    { id: 'mood', name: 'Mood', icon: 'heart-outline', color: '#EC4899' },
    { id: 'stress', name: 'Stress Relief', icon: 'shield-outline', color: '#F59E0B' }
  ];
  
  const activities: Activity[] = [
    {
      id: '1',
      title: 'Deep Breathing Exercise',
      description: 'A simple 4-7-8 breathing technique to help you relax and reduce anxiety',
      duration: '5 min',
      category: 'breathing',
      icon: 'fitness-outline',
      color: '#3B82F6',
      difficulty: 'Beginner',
      featured: true
    },
    {
      id: '2',
      title: 'Body Scan Meditation',
      description: 'Progressive muscle relaxation to release tension and promote calmness',
      duration: '15 min',
      category: 'mindfulness',
      icon: 'leaf-outline',
      color: '#10B981',
      difficulty: 'Intermediate',
      featured: true
    },
    {
      id: '3',
      title: 'Sleep Story: Forest Rain',
      description: 'A calming narrative designed to help you drift off to peaceful sleep',
      duration: '20 min',
      category: 'sleep',
      icon: 'moon-outline',
      color: '#8B5CF6',
      difficulty: 'Beginner',
      featured: true
    },
    {
      id: '4',
      title: 'Gratitude Journal',
      description: 'Reflect on positive moments and practice gratitude for better mood',
      duration: '10 min',
      category: 'mood',
      icon: 'heart-outline',
      color: '#EC4899',
      difficulty: 'Beginner'
    },
    {
      id: '5',
      title: 'Progressive Muscle Relaxation',
      description: 'Systematic tension and release of muscle groups to reduce stress',
      duration: '12 min',
      category: 'stress',
      icon: 'shield-outline',
      color: '#F59E0B',
      difficulty: 'Intermediate'
    }
  ];
  
  const resources: Resource[] = [
    {
      id: '1',
      title: 'Understanding Anxiety',
      description: 'Learn about anxiety symptoms, causes, and coping strategies',
      type: 'article',
      duration: '8 min read',
      icon: 'document-text-outline',
      color: '#6366F1'
    },
    {
      id: '2',
      title: 'Sleep Hygiene Guide',
      description: 'Practical tips for better sleep quality and establishing healthy routines',
      type: 'guide',
      duration: '12 min read',
      icon: 'book-outline',
      color: '#8B5CF6'
    },
    {
      id: '3',
      title: 'Mindfulness in Daily Life',
      description: 'How to incorporate mindfulness practices into your everyday activities',
      type: 'video',
      duration: '15 min watch',
      icon: 'play-circle-outline',
      color: '#10B981'
    },
    {
      id: '4',
      title: 'Calming Soundscape',
      description: 'Nature sounds and ambient music for relaxation and focus',
      type: 'audio',
      duration: '30 min',
      icon: 'musical-notes-outline',
      color: '#F59E0B'
    }
  ];
  
  const filteredActivities = selectedCategory === 'all' 
    ? activities 
    : activities.filter(activity => activity.category === selectedCategory);
  
  const featuredActivities = activities.filter(activity => activity.featured);
  
  const startActivity = (activity: Activity) => {
    Alert.alert(
      activity.title,
      `Ready to start "${activity.title}"? This will take about ${activity.duration}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start', onPress: () => {
          // Navigate to activity screen
          console.log('Starting activity:', activity.title);
        }}
      ]
    );
  };
  
  const openResource = (resource: Resource) => {
    Alert.alert(
      resource.title,
      resource.description,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open', onPress: () => {
          // Navigate to resource
          console.log('Opening resource:', resource.title);
        }}
      ]
    );
  };
  
  const renderCategory = (category: Category) => (
    <TouchableOpacity
      key={category.id}
      style={[
        styles.categoryButton,
        selectedCategory === category.id && styles.categoryButtonActive
      ]}
      onPress={() => setSelectedCategory(category.id)}
      activeOpacity={0.7}
    >
      <View style={[
        styles.categoryIcon,
        selectedCategory === category.id 
          ? { backgroundColor: category.color }
          : styles.categoryIconDefault
      ]}>
        <Icon 
          name={category.icon} 
          size={20} 
          color={selectedCategory === category.id ? "#FFFFFF" : "rgba(255, 255, 255, 0.8)"} 
        />
      </View>
      <Text style={[
        styles.categoryText,
        selectedCategory === category.id && styles.categoryTextActive
      ]}>
        {category.name}
      </Text>
    </TouchableOpacity>
  );
  
  const renderActivity = (activity: Activity, featured = false) => (
    <TouchableOpacity
      key={activity.id}
      style={[
        styles.activityCard,
        featured && styles.featuredActivityCard
      ]}
      onPress={() => startActivity(activity)}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.05)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.activityGradient}
      >
        <View style={styles.activityHeader}>
          <View style={[styles.activityIcon, { backgroundColor: activity.color }]}>
            <Icon name={activity.icon} size={24} color="#FFFFFF" />
          </View>
          <View style={styles.activityMeta}>
            <Text style={styles.activityDuration}>{activity.duration}</Text>
            <View style={[styles.difficultyBadge, { backgroundColor: `${activity.color}20` }]}>
              <Text style={[styles.difficultyText, { color: activity.color }]}>
                {activity.difficulty}
              </Text>
            </View>
          </View>
        </View>
        <Text style={styles.activityTitle}>{activity.title}</Text>
        <Text style={styles.activityDescription}>{activity.description}</Text>
        <TouchableOpacity style={styles.startButton}>
          <Text style={styles.startButtonText}>Start Activity</Text>
          <Icon name="play" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </LinearGradient>
    </TouchableOpacity>
  );
  
  const renderResource = (resource: Resource) => (
    <TouchableOpacity
      key={resource.id}
      style={styles.resourceCard}
      onPress={() => openResource(resource)}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.resourceGradient}
      >
        <View style={styles.resourceHeader}>
          <View style={[styles.resourceIcon, { backgroundColor: resource.color }]}>
            <Icon name={resource.icon} size={20} color="#FFFFFF" />
          </View>
          <View style={styles.resourceMeta}>
            <Text style={styles.resourceType}>{resource.type.toUpperCase()}</Text>
            {resource.duration && (
              <Text style={styles.resourceDuration}>{resource.duration}</Text>
            )}
          </View>
        </View>
        <View style={styles.resourceContent}>
          <Text style={styles.resourceTitle}>{resource.title}</Text>
          <Text style={styles.resourceDescription}>{resource.description}</Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  const handleEmergencyHelp = () => {
    Alert.alert(
      '🚨 Crisis Support',
      'If you\'re in crisis or having thoughts of self-harm, reach out for immediate help.',
      [
        {
          text: 'Call 988',
          onPress: () => {
            // Link to crisis line
          }
        },
        {
          text: 'Campus Counseling',
          onPress: () => {
            // Navigate to campus resources
          }
        },
        {
          text: 'Text Crisis Line',
          onPress: () => {
            // Link to text crisis line
          }
        },
        {
          text: 'Cancel',
          style: 'cancel'
        }
      ]
    );
  };

  const handleOpenChat = () => {
    try {
      navigation.navigate('Chat' as never);
    } catch (error) {
      console.error('Navigation error:', error);
      Alert.alert(
        'Navigation Error',
        'Unable to open chat. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <SafeScreen
      backgroundColor="#6366F1"
      statusBarStyle="light-content"
      excludeBottom={true}
      edges={['top']}
    >
      {/* Background Gradient */}
      <LinearGradient
        colors={[
          '#6366F1', // Modern indigo
          '#8B5CF6', // Vibrant purple  
          '#EC4899', // Bright pink
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, styles.gradientOffset]}
      />
      
      {/* Animated background shapes */}
      <View style={styles.backgroundShapes}>
        <View style={styles.shape1} />
        <View style={styles.shape2} />
        <View style={styles.shape3} />
      </View>
      
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }]
            }
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>AI Mental Health Companion</Text>
            <Text style={styles.headerSubtitle}>Experience local AI-powered mental health support</Text>
          </View>

          {/* AI Chat Demo Section - Main Focus */}
          <View style={styles.section}>
            <View style={styles.aiChatCard}>
              <LinearGradient
                colors={['rgba(139, 92, 246, 0.25)', 'rgba(236, 72, 153, 0.15)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.aiChatGradient}
              >
                <View style={styles.aiChatHeader}>
                  <View style={styles.aiChatIconContainer}>
                    <LinearGradient
                      colors={['#8B5CF6', '#EC4899']}
                      style={styles.aiChatIcon}
                    >
                      <Icon name="chatbubble-ellipses" size={32} color="#FFFFFF" />
                    </LinearGradient>
                  </View>
                  <View style={styles.aiChatBadges}>
                    <View style={styles.privateBadge}>
                      <Icon name="shield-checkmark" size={14} color="#10B981" />
                      <Text style={styles.privateBadgeText}>100% Private</Text>
                    </View>
                    <View style={styles.localBadge}>
                      <Icon name="hardware-chip" size={14} color="#8B5CF6" />
                      <Text style={styles.localBadgeText}>Local AI</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.aiChatContentContainer}>
                  <View style={styles.aiChatContent}>
                    <Text style={styles.aiChatTitle}>Vana AI Companion Demo</Text>
                    <Text style={styles.aiChatDescription}>
                      Experience our local AI mental health companion. This demo runs entirely on your device for complete privacy - no data is sent to external servers.
                    </Text>
                    
                    <View style={styles.aiChatFeatures}>
                      <Text style={styles.featuresTitle}>🌟 Key Features:</Text>
                      <View style={styles.featureItem}>
                        <Icon name="checkmark-circle" size={18} color="#10B981" />
                        <Text style={styles.featureText}>Crisis detection & emergency support</Text>
                      </View>
                      <View style={styles.featureItem}>
                        <Icon name="checkmark-circle" size={18} color="#10B981" />
                        <Text style={styles.featureText}>Personalized mental health guidance</Text>
                      </View>
                      <View style={styles.featureItem}>
                        <Icon name="checkmark-circle" size={18} color="#10B981" />
                        <Text style={styles.featureText}>24/7 availability, even offline</Text>
                      </View>
                      <View style={styles.featureItem}>
                        <Icon name="checkmark-circle" size={18} color="#10B981" />
                        <Text style={styles.featureText}>Specialized responses for stress & anxiety</Text>
                      </View>
                      <View style={styles.featureItem}>
                        <Icon name="checkmark-circle" size={18} color="#10B981" />
                        <Text style={styles.featureText}>Academic stress support for students</Text>
                      </View>
                      <View style={styles.featureItem}>
                        <Icon name="checkmark-circle" size={18} color="#10B981" />
                        <Text style={styles.featureText}>Conversation history tracking</Text>
                      </View>
                    </View>

                    <View style={styles.techSpecs}>
                      <Text style={styles.techSpecsTitle}>🔧 Technical Specifications:</Text>
                      <View style={styles.specItem}>
                        <Icon name="cpu-chip" size={16} color="#8B5CF6" />
                        <Text style={styles.specText}>Runs locally on your device</Text>
                      </View>
                      <View style={styles.specItem}>
                        <Icon name="shield-half" size={16} color="#8B5CF6" />
                        <Text style={styles.specText}>No internet required for operation</Text>
                      </View>
                      <View style={styles.specItem}>
                        <Icon name="lock-closed" size={16} color="#8B5CF6" />
                        <Text style={styles.specText}>Zero data transmission to servers</Text>
                      </View>
                      <View style={styles.specItem}>
                        <Icon name="flash" size={16} color="#8B5CF6" />
                        <Text style={styles.specText}>Optimized for mobile performance</Text>
                      </View>
                    </View>

                    <View style={styles.demoInfo}>
                      <Text style={styles.demoInfoTitle}>📱 Demo Information:</Text>
                      <Text style={styles.demoInfoText}>
                        This demonstration uses pre-programmed responses to simulate a local Large Language Model (LLM). 
                        In a production version, this would be replaced with actual local AI models like Phi-3-mini or TinyLlama 
                        for real conversational AI capabilities.
                      </Text>
                    </View>
                  </View>
                </View>

                <TouchableOpacity 
                  style={styles.aiChatButton}
                  onPress={handleOpenChat}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={['#8B5CF6', '#EC4899']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.aiChatButtonGradient}
                  >
                    <Icon name="chatbubble-ellipses" size={24} color="#FFFFFF" />
                    <Text style={styles.aiChatButtonText}>Launch AI Companion Demo</Text>
                    <Icon name="arrow-forward" size={20} color="#FFFFFF" />
                  </LinearGradient>
                </TouchableOpacity>

                <View style={styles.demoNotice}>
                  <Icon name="information-circle" size={16} color="rgba(255, 255, 255, 0.8)" />
                  <Text style={styles.demoNoticeText}>
                    Demo Mode: Simulated AI responses for demonstration purposes
                  </Text>
                </View>
              </LinearGradient>
            </View>
          </View>

          {/* Emergency Resources - Simplified */}
          <View style={styles.section}>
            <View style={styles.emergencyCard}>
              <LinearGradient
                colors={['rgba(239, 68, 68, 0.2)', 'rgba(239, 68, 68, 0.1)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.emergencyGradient}
              >
                <View style={styles.emergencyContent}>
                  <Icon name="medical" size={28} color="#EF4444" />
                  <View style={styles.emergencyText}>
                    <Text style={styles.emergencyTitle}>Need Crisis Support?</Text>
                    <Text style={styles.emergencyDescription}>
                      If you're in crisis, reach out for immediate professional help.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity 
                  style={styles.emergencyButton}
                  onPress={handleEmergencyHelp}
                  activeOpacity={0.8}
                >
                  <Text style={styles.emergencyButtonText}>Get Help Now</Text>
                  <Icon name="call" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </LinearGradient>
            </View>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  gradientOffset: {
    top: -50,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100, // Account for tab bar
  },
  backgroundShapes: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  shape1: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.1,
    right: -100,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  shape2: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.4,
    left: -80,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  shape3: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.6,
    right: SCREEN_WIDTH * 0.2,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  content: {
    flex: 1,
    zIndex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
    fontFamily: 'System',
  },
  headerSubtitle: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'System',
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    paddingHorizontal: 24,
    fontFamily: 'System',
  },
  activityCount: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'System',
  },
  featuredContainer: {
    paddingHorizontal: 24,
    gap: 16,
  },
  categoriesContainer: {
    paddingHorizontal: 24,
    gap: 12,
  },
  categoryButton: {
    alignItems: 'center',
    minWidth: 80,
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  categoryIconDefault: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    fontFamily: 'System',
  },
  categoryTextActive: {
    color: '#FFFFFF',
  },
  categoryButtonActive: {
    transform: [{ scale: 1.05 }],
  },
  activitiesGrid: {
    paddingHorizontal: 24,
    gap: 16,
  },
  activityCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 8,
  },
  featuredActivityCard: {
    width: SCREEN_WIDTH * 0.8,
  },
  activityGradient: {
    padding: 20,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  activityIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityMeta: {
    alignItems: 'flex-end',
  },
  activityDuration: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
    fontFamily: 'System',
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'System',
  },
  activityTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
    fontFamily: 'System',
  },
  activityDescription: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 20,
    marginBottom: 16,
    fontFamily: 'System',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
  },
  startButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  resourcesGrid: {
    paddingHorizontal: 24,
    gap: 12,
  },
  resourceCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  resourceGradient: {
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  resourceHeader: {
    alignItems: 'center',
    marginRight: 16,
  },
  resourceIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  resourceMeta: {
    alignItems: 'center',
  },
  resourceType: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'System',
  },
  resourceDuration: {
    fontSize: 10,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.6)',
    fontFamily: 'System',
  },
  resourceContent: {
    flex: 1,
  },
  resourceTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
    fontFamily: 'System',
  },
  resourceDescription: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'System',
  },
  emergencyCard: {
    marginHorizontal: 24,
    borderRadius: 20,
    overflow: 'hidden',
  },
  emergencyGradient: {
    padding: 20,
  },
  emergencyContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  emergencyText: {
    marginLeft: 16,
    flex: 1,
  },
  emergencyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
    fontFamily: 'System',
  },
  emergencyDescription: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 20,
    fontFamily: 'System',
  },
  emergencyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
  },
  emergencyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  // AI Chat Demo Styles
  aiChatCard: {
    marginHorizontal: 24,
    borderRadius: 24,
    overflow: 'hidden',
  },
  aiChatGradient: {
    padding: 24,
  },
  aiChatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  aiChatIconContainer: {
    marginRight: 16,
  },
  aiChatIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  aiChatBadges: {
    gap: 8,
  },
  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  privateBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#10B981',
    fontFamily: 'System',
  },
  localBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  localBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8B5CF6',
    fontFamily: 'System',
  },
  aiChatContent: {
    marginBottom: 24,
  },
  aiChatTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 12,
    fontFamily: 'System',
  },
  aiChatDescription: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 24,
    marginBottom: 20,
    fontFamily: 'System',
  },
  aiChatFeatures: {
    gap: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: 'System',
  },
  aiChatButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    elevation: 6,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  aiChatButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    gap: 12,
  },
  aiChatButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  demoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  demoNoticeText: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'System',
    textAlign: 'center',
  },
  // Content container instead of nested scroll
  aiChatContentContainer: {
    marginBottom: 20,
  },
  featuresTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    fontFamily: 'System',
  },
  techSpecs: {
    gap: 8,
    marginTop: 20,
  },
  techSpecsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 12,
    fontFamily: 'System',
  },
  specItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  specText: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: 'System',
  },
  demoInfo: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
  },
  demoInfoTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
    fontFamily: 'System',
  },
  demoInfoText: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    lineHeight: 20,
    fontFamily: 'System',
  },
});

export default ResourcesScreen;