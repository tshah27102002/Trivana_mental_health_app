import React from 'react';
import { View, StyleSheet, SafeAreaView } from 'react-native';
import ActivityRecognitionComparison from '../../components/ActivityRecognitionComparison';

const ActivityAccuracyTestScreen: React.FC = () => {
  return (
    <SafeAreaView style={styles.container}>
      <ActivityRecognitionComparison />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
});

export default ActivityAccuracyTestScreen;