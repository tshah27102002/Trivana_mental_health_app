import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeScreen } from '../../components/common';
import ActivityTrackingComponent from '../../components/ActivityTrackingComponent';
import { useAuth } from '../../contexts';

const ActivityTrackingScreen: React.FC = () => {
  const { user } = useAuth();

  return (
    <SafeScreen style={styles.container}>
      <ActivityTrackingComponent 
        userId={user?.id || 'default-user'} 
        onDataUpdate={(data) => {
          // Handle data updates if needed
          console.log('Activity data updated:', data);
        }}
      />
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
});

export default ActivityTrackingScreen;