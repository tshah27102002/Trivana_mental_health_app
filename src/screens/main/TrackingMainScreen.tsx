import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeScreen } from '../../components/common';
import { useAuth } from '../../contexts';

import PhoneUsageTrackingScreen from './PhoneUsageTrackingScreen';
import CallTrackingScreen from './CallTrackingScreen';
import LocationTrackingScreen from './LocationTrackingScreen';
// Removed ActivityRecognitionAccuracyComparison - using sensor-only approach

type TrackingTab = 'phone' | 'calls' | 'location' | 'activity';

const TrackingMainScreen: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TrackingTab>('phone');

  const tabs = [
    { id: 'phone' as TrackingTab, label: '📱 Phone Usage', icon: '📱' },
    { id: 'calls' as TrackingTab, label: '📞 Call Tracking', icon: '📞' },
    { id: 'location' as TrackingTab, label: '📍 Location', icon: '📍' },
    { id: 'activity' as TrackingTab, label: '🏃 Activity', icon: '🏃‍♂️' },
  ];

  const renderTabContent = () => {
    const userId = user?.id || 'default-user';
    
    switch (activeTab) {
      case 'phone':
        return <PhoneUsageTrackingScreen userId={userId} />;
      case 'calls':
        return <CallTrackingScreen userId={userId} />;
      case 'location':
        return <LocationTrackingScreen userId={userId} />;
      case 'activity':
        return (
          <View style={styles.container}>
            <Text style={styles.title}>Activity Recognition</Text>
            <Text style={styles.message}>Activity recognition is running in the background using sensor data.</Text>
          </View>
        );
      default:
        return <PhoneUsageTrackingScreen userId={userId} />;
    }
  };

  return (
    <SafeScreen style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Health Data Tracking</Text>
        <Text style={styles.subtitle}>Mental health insights through behavioral patterns</Text>
      </View>

      <View style={styles.tabContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll}>
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.tab,
                activeTab === tab.id && styles.activeTab,
              ]}
              onPress={() => {
                console.log(`🔄 Switching to ${tab.label} tab`);
                setActiveTab(tab.id);
              }}
            >
              <Text style={styles.tabIcon}>{tab.icon}</Text>
              <Text
                style={[
                  styles.tabText,
                  activeTab === tab.id && styles.activeTabText,
                ]}
              >
                {tab.label.replace(/^[^\s]+ /, '')}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.contentContainer}>
        {renderTabContent()}
      </View>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#4CAF50',
    padding: 20,
    borderRadius: 10,
    margin: 15,
    marginBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  tabContainer: {
    backgroundColor: 'white',
    marginHorizontal: 15,
    marginBottom: 10,
    borderRadius: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  tabScroll: {
    flexGrow: 0,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 90,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#4CAF50',
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
  },
  tabIcon: {
    fontSize: 20,
    marginBottom: 5,
  },
  tabText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
    textAlign: 'center',
  },
  activeTabText: {
    color: '#4CAF50',
    fontWeight: '600',
  },
  contentContainer: {
    flex: 1,
  },
});

export default TrackingMainScreen;