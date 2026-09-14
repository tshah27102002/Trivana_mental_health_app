import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Alert,
  Switch 
} from 'react-native';
import ActivityDebugLogger from '../services/activityDebugLogger';

const ActivityDebugDashboard: React.FC = () => {
  const [debugEntries, setDebugEntries] = useState<any[]>([]);
  const [comparisonData, setComparisonData] = useState<any>({});
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showConflicts, setShowConflicts] = useState(true);

  useEffect(() => {
    const refreshData = () => {
      const recent = ActivityDebugLogger.getRecentEntries(20);
      const comparison = ActivityDebugLogger.getComparisonData(300000); // Last 5 minutes
      
      setDebugEntries(recent);
      setComparisonData(comparison);
    };

    // Initial load
    refreshData();

    // Auto-refresh every 5 seconds
    let interval: NodeJS.Timeout;
    if (autoRefresh) {
      interval = setInterval(refreshData, 5000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [autoRefresh]);

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const getSourceColor = (source: string) => {
    switch (source) {
      case 'native': return '#4CAF50';
      case 'custom': return '#FF9800';
      case 'simplified': return '#9E9E9E';
      default: return '#000';
    }
  };

  const getSourceIcon = (source: string) => {
    switch (source) {
      case 'native': return '🥇';
      case 'custom': return '🥈';
      case 'simplified': return '🥉';
      default: return '❓';
    }
  };

  const showDetailedReport = () => {
    ActivityDebugLogger.printDebugReport();
    Alert.alert('Debug Report', 'Detailed report printed to console. Check your logs!');
  };

  const clearDebugData = async () => {
    await ActivityDebugLogger.clearDebugData();
    setDebugEntries([]);
    setComparisonData({});
    Alert.alert('Cleared', 'Debug data cleared successfully');
  };

  const exportData = () => {
    const data = ActivityDebugLogger.exportDebugData();
    console.log('📋 EXPORTED DEBUG DATA:\n', data);
    Alert.alert('Exported', 'Debug data exported to console. Check your logs!');
  };

  const DebugEntry = ({ entry }: { entry: any }) => (
    <View style={[styles.entryCard, { borderLeftColor: getSourceColor(entry.source) }]}>
      <View style={styles.entryHeader}>
        <Text style={styles.entrySource}>
          {getSourceIcon(entry.source)} {entry.source.toUpperCase()}
        </Text>
        <Text style={styles.entryTime}>{formatTime(entry.timestamp)}</Text>
      </View>
      
      <View style={styles.entryContent}>
        <Text style={styles.entryActivity}>{entry.detected_activity}</Text>
        <Text style={styles.entryConfidence}>{entry.confidence.toFixed(1)}%</Text>
      </View>
      
      <Text style={styles.entryAccuracy}>{entry.accuracy_level}</Text>
      
      {entry.classification_reason && (
        <Text style={styles.entryReason}>{entry.classification_reason}</Text>
      )}
      
      {entry.sensor_features && (
        <View style={styles.sensorData}>
          <Text style={styles.sensorTitle}>📡 Sensor Features:</Text>
          <Text style={styles.sensorText}>
            Mag: {entry.sensor_features.meanMagnitude?.toFixed(2)} | 
            Std: {entry.sensor_features.stdMagnitude?.toFixed(2)} | 
            Freq: {entry.sensor_features.dominantFrequency?.toFixed(2)}Hz
          </Text>
        </View>
      )}
    </View>
  );

  const ConflictsList = () => {
    if (!comparisonData.conflicts || comparisonData.conflicts.length === 0) {
      return (
        <View style={styles.noConflicts}>
          <Text style={styles.noConflictsText}>✅ No conflicts detected</Text>
        </View>
      );
    }

    return (
      <View style={styles.conflictsContainer}>
        <Text style={styles.conflictsTitle}>⚠️ Conflicts Detected</Text>
        {comparisonData.conflicts.map((conflict: any, index: number) => (
          <View key={index} style={styles.conflictItem}>
            <Text style={styles.conflictTime}>{conflict.time}</Text>
            <View style={styles.conflictPredictions}>
              {conflict.native && (
                <Text style={[styles.conflictPrediction, { color: getSourceColor('native') }]}>
                  🥇 {conflict.native}
                </Text>
              )}
              {conflict.custom && (
                <Text style={[styles.conflictPrediction, { color: getSourceColor('custom') }]}>
                  🥈 {conflict.custom}
                </Text>
              )}
              {conflict.simplified && (
                <Text style={[styles.conflictPrediction, { color: getSourceColor('simplified') }]}>
                  🥉 {conflict.simplified}
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>
    );
  };

  const SourceSummary = ({ source, entries, color }: { 
    source: string; 
    entries: any[]; 
    color: string; 
  }) => {
    const avgConfidence = entries.length > 0 
      ? entries.reduce((sum, e) => sum + e.confidence, 0) / entries.length 
      : 0;

    const activityCounts = entries.reduce((counts, e) => {
      counts[e.detected_activity] = (counts[e.detected_activity] || 0) + 1;
      return counts;
    }, {} as Record<string, number>);

    const topActivity = Object.entries(activityCounts)
      .sort(([,a], [,b]) => (b as number) - (a as number))[0];

    return (
      <View style={[styles.summaryCard, { borderLeftColor: color }]}>
        <Text style={[styles.summaryTitle, { color }]}>
          {getSourceIcon(source)} {source.toUpperCase()}
        </Text>
        <Text style={styles.summaryCount}>{entries.length} predictions</Text>
        <Text style={styles.summaryConfidence}>
          Avg Confidence: {avgConfidence.toFixed(1)}%
        </Text>
        {topActivity && (
          <Text style={styles.summaryTop}>
            Most: {topActivity[0]} ({topActivity[1]}x)
          </Text>
        )}
      </View>
    );
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🔍 Activity Recognition Debug Dashboard</Text>
        <Text style={styles.subtitle}>Live Comparison: Native vs Custom vs Simplified</Text>
      </View>

      <View style={styles.controls}>
        <View style={styles.switchContainer}>
          <Text style={styles.switchLabel}>Auto Refresh</Text>
          <Switch value={autoRefresh} onValueChange={setAutoRefresh} />
        </View>
        
        <View style={styles.switchContainer}>
          <Text style={styles.switchLabel}>Show Conflicts</Text>
          <Switch value={showConflicts} onValueChange={setShowConflicts} />
        </View>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.button} onPress={showDetailedReport}>
          <Text style={styles.buttonText}>📋 Detailed Report</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.button} onPress={exportData}>
          <Text style={styles.buttonText}>📤 Export Data</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={[styles.button, styles.clearButton]} onPress={clearDebugData}>
          <Text style={styles.buttonText}>🗑️ Clear</Text>
        </TouchableOpacity>
      </View>

      {/* Source Summaries */}
      <View style={styles.summariesContainer}>
        <SourceSummary 
          source="native" 
          entries={comparisonData.native || []} 
          color={getSourceColor('native')} 
        />
        <SourceSummary 
          source="custom" 
          entries={comparisonData.custom || []} 
          color={getSourceColor('custom')} 
        />
        <SourceSummary 
          source="simplified" 
          entries={comparisonData.simplified || []} 
          color={getSourceColor('simplified')} 
        />
      </View>

      {/* Conflicts */}
      {showConflicts && <ConflictsList />}

      {/* Recent Entries */}
      <View style={styles.entriesContainer}>
        <Text style={styles.entriesTitle}>📊 Recent Activity Predictions</Text>
        {debugEntries.map((entry, index) => (
          <DebugEntry key={index} entry={entry} />
        ))}
        {debugEntries.length === 0 && (
          <Text style={styles.noEntries}>No debug entries yet. Start activity recognition to see predictions.</Text>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 20,
    backgroundColor: '#2196F3',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 15,
    backgroundColor: 'white',
  },
  switchContainer: {
    alignItems: 'center',
  },
  switchLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 10,
    backgroundColor: 'white',
    marginBottom: 10,
  },
  button: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
  },
  clearButton: {
    backgroundColor: '#F44336',
  },
  buttonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  summariesContainer: {
    flexDirection: 'row',
    padding: 10,
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: 'white',
    padding: 10,
    borderRadius: 8,
    borderLeftWidth: 3,
  },
  summaryTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  summaryCount: {
    fontSize: 10,
    color: '#666',
  },
  summaryConfidence: {
    fontSize: 10,
    color: '#666',
  },
  summaryTop: {
    fontSize: 10,
    color: '#333',
    fontWeight: '600',
  },
  conflictsContainer: {
    margin: 10,
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#FF5722',
  },
  conflictsTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#FF5722',
  },
  conflictItem: {
    marginBottom: 10,
    padding: 10,
    backgroundColor: '#fff3e0',
    borderRadius: 5,
  },
  conflictTime: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  conflictPredictions: {
    flexDirection: 'row',
    gap: 15,
  },
  conflictPrediction: {
    fontSize: 11,
    fontWeight: '600',
  },
  noConflicts: {
    margin: 10,
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#4CAF50',
    alignItems: 'center',
  },
  noConflictsText: {
    color: '#4CAF50',
    fontWeight: 'bold',
  },
  entriesContainer: {
    margin: 10,
  },
  entriesTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  entryCard: {
    backgroundColor: 'white',
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    borderLeftWidth: 4,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  entrySource: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#333',
  },
  entryTime: {
    fontSize: 10,
    color: '#666',
  },
  entryContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  entryActivity: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  entryConfidence: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  entryAccuracy: {
    fontSize: 11,
    color: '#666',
    marginBottom: 5,
  },
  entryReason: {
    fontSize: 11,
    color: '#333',
    fontStyle: 'italic',
    marginBottom: 5,
  },
  sensorData: {
    backgroundColor: '#f8f9fa',
    padding: 8,
    borderRadius: 4,
  },
  sensorTitle: {
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  sensorText: {
    fontSize: 9,
    color: '#666',
  },
  noEntries: {
    textAlign: 'center',
    color: '#999',
    fontStyle: 'italic',
    padding: 20,
  },
});

export default ActivityDebugDashboard;