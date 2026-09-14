/**
 * RAG Test Component
 * Provides quick setup and testing tools for the RAG system
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import OnDeviceRAGService from '../services/onDeviceRAGService';
import HIPAACompliantDataManager from '../services/hipaaCompliantDataManager';

interface RAGTestComponentProps {
  onNavigateToRAGChat: () => void;
}

const RAGTestComponent: React.FC<RAGTestComponentProps> = ({ onNavigateToRAGChat }) => {
  const [isSetupLoading, setIsSetupLoading] = useState(false);
  const [isIndexing, setIsIndexing] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);

  const sampleData = [
    // Journal entries - detailed personal experiences
    {
      content: "Had a challenging morning feeling anxious about my upcoming exams. Took some deep breaths and went for a 30-minute walk which really helped clear my mind. Feeling more centered now and ready to tackle my studies.",
      type: 'journal' as const,
      source: 'sample_journal_1'
    },
    {
      content: "Amazing day today! Had coffee with my study group and we made great progress on our project. Feeling really grateful for supportive friends. My mood has been consistently better since I started prioritizing social connections.",
      type: 'journal' as const,
      source: 'sample_journal_2'
    },
    {
      content: "Struggled with motivation today. Spent too much time scrolling social media instead of focusing on my coursework. Need to be more mindful about my phone usage. Did manage to complete my evening meditation which helped me reset.",
      type: 'journal' as const,
      source: 'sample_journal_3'
    },

    // Meditation sessions - mindfulness practice
    {
      content: "Morning mindfulness meditation: 15 minutes of focused breathing. Started feeling scattered but by the end felt much more centered and ready for the day. Mood improved from 6/10 to 8/10.",
      type: 'meditation' as const,
      source: 'sample_meditation_1'
    },
    {
      content: "Evening body scan meditation: 20 minutes before bed. Helped me release tension from a stressful day of studying. Sleep quality has improved since maintaining this routine.",
      type: 'meditation' as const,
      source: 'sample_meditation_2'
    },
    {
      content: "Loving-kindness meditation: 10 minutes focusing on self-compassion. Been struggling with self-criticism lately and this practice really helps shift my inner dialogue to be more gentle.",
      type: 'meditation' as const,
      source: 'sample_meditation_3'
    },

    // Sleep patterns - detailed sleep data
    {
      content: "Sleep data for Monday: 7.5 hours total sleep, went to bed at 10:30 PM, fell asleep around 11:00 PM, woke up at 6:30 AM feeling refreshed. Had one brief wake-up around 3 AM but fell back asleep quickly.",
      type: 'sleep' as const,
      source: 'sample_sleep_1'
    },
    {
      content: "Poor sleep night: Only 5.5 hours due to anxiety about upcoming presentation. Went to bed at 11 PM but couldn't fall asleep until 1:30 AM. Woke up at 7 AM feeling groggy and unrested.",
      type: 'sleep' as const,
      source: 'sample_sleep_2'
    },
    {
      content: "Great sleep recovery: 8.5 hours of solid sleep after implementing better sleep hygiene. No screens after 9 PM, chamomile tea, and room temperature at 68°F. Woke up naturally without alarm.",
      type: 'sleep' as const,
      source: 'sample_sleep_3'
    },

    // Physical activity - exercise and movement
    {
      content: "Morning run: 4 miles in 35 minutes along the campus trail. Heart rate averaged 150 BPM, felt energized and accomplished. This is becoming a consistent habit that really improves my mood and stress levels.",
      type: 'activity' as const,
      source: 'sample_activity_1'
    },
    {
      content: "Yoga class: 60-minute vinyasa flow at the campus recreation center. Focused on hip openers and backbends. Feeling more flexible and the mindful movement helped reduce stress from midterm prep.",
      type: 'activity' as const,
      source: 'sample_activity_2'
    },
    {
      content: "Daily step count: 12,300 steps including walk to classes, gym session, and evening stroll with roommate. Exceeded my 10,000 step goal and feeling proud of staying active despite busy schedule.",
      type: 'activity' as const,
      source: 'sample_activity_3'
    },

    // Phone usage patterns - digital wellness
    {
      content: "Phone usage today: 52 unlocks, 4.2 hours screen time. Top apps were Instagram (1.5 hours), Safari for research (1 hour), and messaging (45 minutes). Need to be more mindful about social media consumption.",
      type: 'phone' as const,
      source: 'sample_phone_1'
    },
    {
      content: "Good digital day: Only 28 unlocks, 2.1 hours screen time. Used phone primarily for productive purposes - scheduling, maps, and educational podcasts. Felt less distracted and more present.",
      type: 'phone' as const,
      source: 'sample_phone_2'
    },
    {
      content: "Heavy usage day: 73 unlocks, 5.8 hours screen time during stressful period before exams. Noticed using phone as avoidance mechanism. Planning to implement app time limits and phone-free study sessions.",
      type: 'phone' as const,
      source: 'sample_phone_3'
    },

    // Social interactions - relationships and connections
    {
      content: "Study group session: 3 hours working on group project with Sarah, Mike, and Alex. Great collaborative energy and we made significant progress. Feeling grateful for supportive academic community.",
      type: 'social' as const,
      source: 'sample_social_1'
    },
    {
      content: "Video call home: 45-minute conversation with family. Mom shared updates about her garden and Dad told stories about work. Feeling homesick but also grateful for strong family support system.",
      type: 'social' as const,
      source: 'sample_social_2'
    },
    {
      content: "Lunch with roommate: Had a deep conversation about post-graduation plans and career anxiety. Felt heard and understood. These connections really help normalize the stress of college transitions.",
      type: 'social' as const,
      source: 'sample_social_3'
    },

    // Mood and emotional states
    {
      content: "Mood tracking: Started day at 5/10 feeling overwhelmed by deadline pressure. After exercise and meditation, improved to 7/10. Evening reflection brought me to 8/10 - feeling accomplished and grateful.",
      type: 'mood' as const,
      source: 'sample_mood_1'
    },
    {
      content: "Emotional check-in: Experiencing some anxiety about future career path and whether I'm making the right choices. Talked through feelings with counselor and felt validated. Mood stabilized at 6/10.",
      type: 'mood' as const,
      source: 'sample_mood_2'
    },
    {
      content: "High energy day: Woke up feeling motivated and excited about learning. Maintained 8-9/10 mood throughout day. Factors: good sleep, sunny weather, positive social interactions, and sense of academic progress.",
      type: 'mood' as const,
      source: 'sample_mood_3'
    },

    // Health and wellness summaries
    {
      content: "Weekly health summary: Averaged 7.2 hours sleep, 11,000 daily steps, 3 meditation sessions, 2 social gatherings, moderate stress levels. Overall trending positive with consistent routines supporting mental health.",
      type: 'health_data' as const,
      source: 'sample_health_1'
    },
    {
      content: "Stress management: Identified early warning signs of burnout - increased irritability, sleep disruption, decreased motivation. Implementing self-care strategies: more breaks, saying no to extra commitments.",
      type: 'health_data' as const,
      source: 'sample_health_2'
    }
  ];

  const setupSampleData = async () => {
    setIsSetupLoading(true);
    try {
      Alert.alert(
        'Setup Sample Data',
        'This will add sample personal data to test the RAG system. The data includes journal entries, meditation sessions, sleep logs, and activity data.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Setup',
            onPress: async () => {
              setIsIndexing(true);

              // Initialize services
              await OnDeviceRAGService.initialize();
              await HIPAACompliantDataManager.initialize();

              // Add comprehensive sample data
              console.log('🔄 Adding comprehensive sample data for RAG testing...');

              // First add the bulk sample data
              const addedIds = await OnDeviceRAGService.addBulkDocuments(sampleData);
              console.log(`✅ Added ${addedIds.length} sample documents`);

              // Add multiple journal entries to HIPAA manager
              const journalEntries = [
                {
                  date: new Date().toISOString(),
                  content: "This is a sample journal entry for RAG testing. Today I practiced mindfulness and felt more centered.",
                  mood: 7,
                  tags: ['mindfulness', 'positive', 'sample']
                },
                {
                  date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // Yesterday
                  content: "Had a challenging day with anxiety about upcoming exams. Used breathing exercises to cope and felt better afterwards.",
                  mood: 5,
                  tags: ['anxiety', 'breathing', 'exams']
                },
                {
                  date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago
                  content: "Great social connection day! Had lunch with friends and felt really supported. These connections are so important for my mental health.",
                  mood: 8,
                  tags: ['social', 'friends', 'support']
                }
              ];

              for (const entry of journalEntries) {
                await HIPAACompliantDataManager.saveJournalEntry(entry);
              }

              // Add multiple meditation sessions
              const meditationSessions = [
                {
                  date: new Date().toISOString(),
                  duration: 15,
                  type: 'mindfulness',
                  completionRate: 1.0,
                  notes: 'Morning mindfulness session - felt more focused',
                  moodBefore: 6,
                  moodAfter: 8
                },
                {
                  date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
                  duration: 20,
                  type: 'breathing',
                  completionRate: 0.9,
                  notes: 'Breathing meditation to manage anxiety',
                  moodBefore: 4,
                  moodAfter: 7
                },
                {
                  date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
                  duration: 25,
                  type: 'guided',
                  completionRate: 1.0,
                  notes: 'Guided meditation on self-compassion',
                  moodBefore: 5,
                  moodAfter: 8
                }
              ];

              for (const session of meditationSessions) {
                await HIPAACompliantDataManager.saveMeditationSession(session);
              }

              setIsIndexing(false);
              setSetupComplete(true);

              const totalItems = addedIds.length + journalEntries.length + meditationSessions.length;

              Alert.alert(
                'Setup Complete!',
                `Successfully added ${totalItems} total data items to the RAG system:\n• ${addedIds.length} direct documents\n• ${journalEntries.length} journal entries\n• ${meditationSessions.length} meditation sessions\n\nYou can now test the RAG chat functionality with comprehensive personal data!`,
                [{ text: 'Great!', onPress: () => setSetupLoading(false) }]
              );
            }
          }
        ]
      );
    } catch (error) {
      console.error('❌ Failed to setup sample data:', error);
      Alert.alert('Setup Failed', 'Failed to setup sample data. Check console for details.');
      setIsSetupLoading(false);
      setIsIndexing(false);
    }
  };

  const clearAllData = async () => {
    Alert.alert(
      'Clear All Data',
      'This will remove all RAG data and sample entries. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await OnDeviceRAGService.clearAllData();
              await HIPAACompliantDataManager.clearAllUserData();
              setSetupComplete(false);
              Alert.alert('Data Cleared', 'All RAG data has been cleared.');
            } catch (error) {
              console.error('❌ Failed to clear data:', error);
              Alert.alert('Clear Failed', 'Failed to clear data. Check console for details.');
            }
          }
        }
      ]
    );
  };

  const getRAGStats = async () => {
    try {
      const stats = await OnDeviceRAGService.getStats();
      Alert.alert(
        'RAG Statistics',
        `Total chunks: ${stats.totalChunks}\n` +
        `Embedding dimension: ${stats.embeddingDimension}\n` +
        `Average query time: ${stats.averageQueryTime}ms\n` +
        `Quality score: ${stats.qualityScore.toFixed(2)}\n\n` +
        `Data distribution:\n${Object.entries(stats.dataDistribution)
          .map(([type, count]) => `• ${type}: ${count}`)
          .join('\n')}`
      );
    } catch (error) {
      console.error('❌ Failed to get stats:', error);
      Alert.alert('Stats Error', 'Failed to get RAG statistics.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Icon name="sparkles" size={32} color="#6366F1" />
        <Text style={styles.title}>RAG System Testing</Text>
        <Text style={styles.subtitle}>
          Test the Retrieval-Augmented Generation chat system with sample data
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>1. Setup Sample Data</Text>
        <Text style={styles.sectionDescription}>
          Add sample personal data (journals, meditation, sleep, activities) to test RAG functionality
        </Text>

        <TouchableOpacity
          style={[styles.button, styles.primaryButton]}
          onPress={setupSampleData}
          disabled={isSetupLoading}
        >
          {isIndexing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Icon name="add-circle" size={20} color="#FFFFFF" />
          )}
          <Text style={styles.buttonText}>
            {isIndexing ? 'Adding Sample Data...' : 'Setup Sample Data'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. Test RAG Chat</Text>
        <Text style={styles.sectionDescription}>
          Open the RAG chat interface to ask questions about your data
        </Text>

        <TouchableOpacity
          style={[styles.button, styles.successButton]}
          onPress={onNavigateToRAGChat}
          disabled={!setupComplete}
        >
          <Icon name="chatbubble" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>Open RAG Chat</Text>
        </TouchableOpacity>

        {!setupComplete && (
          <Text style={styles.warningText}>
            Setup sample data first to test RAG functionality
          </Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>3. System Information</Text>
        <Text style={styles.sectionDescription}>
          View RAG system statistics and performance metrics
        </Text>

        <TouchableOpacity
          style={[styles.button, styles.infoButton]}
          onPress={getRAGStats}
        >
          <Icon name="stats-chart" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>View Statistics</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>4. Reset Data</Text>
        <Text style={styles.sectionDescription}>
          Clear all RAG data and sample entries to start fresh
        </Text>

        <TouchableOpacity
          style={[styles.button, styles.dangerButton]}
          onPress={clearAllData}
        >
          <Icon name="trash" size={20} color="#FFFFFF" />
          <Text style={styles.buttonText}>Clear All Data</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.testQueries}>
        <Text style={styles.sectionTitle}>Sample Questions to Try:</Text>
        <Text style={styles.queryText}>• "How has my sleep been lately?"</Text>
        <Text style={styles.queryText}>• "What's my meditation practice like?"</Text>
        <Text style={styles.queryText}>• "How do I handle anxiety?"</Text>
        <Text style={styles.queryText}>• "What helps improve my mood?"</Text>
        <Text style={styles.queryText}>• "Tell me about my social connections"</Text>
        <Text style={styles.queryText}>• "How much screen time do I have?"</Text>
        <Text style={styles.queryText}>• "What activities energize me?"</Text>
        <Text style={styles.queryText}>• "How do I manage stress?"</Text>
        <Text style={styles.queryText}>• "What patterns do you see in my data?"</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  content: {
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
    lineHeight: 20,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    gap: 8,
  },
  primaryButton: {
    backgroundColor: '#6366F1',
  },
  successButton: {
    backgroundColor: '#10B981',
  },
  infoButton: {
    backgroundColor: '#3B82F6',
  },
  dangerButton: {
    backgroundColor: '#EF4444',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  warningText: {
    fontSize: 12,
    color: '#F59E0B',
    marginTop: 8,
    fontStyle: 'italic',
  },
  testQueries: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 20,
    marginTop: 16,
  },
  queryText: {
    fontSize: 14,
    color: '#374151',
    marginBottom: 8,
    fontFamily: 'monospace',
  },
});

export default RAGTestComponent;