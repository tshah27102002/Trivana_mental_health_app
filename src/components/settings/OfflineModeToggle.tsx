import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useLocalLlama } from '../../hooks/useLocalLlama';

interface OfflineModeToggleProps {
  onNavigateToModels?: () => void;
}

const OfflineModeToggle: React.FC<OfflineModeToggleProps> = ({ onNavigateToModels }) => {
  const {
    offlineModeEnabled,
    isModelLoaded,
    currentModel,
    downloadedModels,
    availableModels,
    toggleOfflineMode,
    error,
  } = useLocalLlama();

  const handleToggleOfflineMode = async (enabled: boolean) => {
    if (enabled && downloadedModels.length === 0) {
      Alert.alert(
        'No Models Downloaded',
        'You need to download at least one AI model to use offline mode. Would you like to download a model now?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Download Models',
            onPress: () => {
              if (onNavigateToModels) {
                onNavigateToModels();
              }
            },
          },
        ]
      );
      return;
    }

    if (enabled && downloadedModels.length > 0 && !isModelLoaded) {
      Alert.alert(
        'Load Model Required',
        'You have downloaded models but none are currently loaded. Would you like to manage your models?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Manage Models',
            onPress: () => {
              toggleOfflineMode(enabled);
              if (onNavigateToModels) {
                onNavigateToModels();
              }
            },
          },
        ]
      );
      return;
    }

    await toggleOfflineMode(enabled);
  };

  const getStatusText = () => {
    if (error) {
      return 'Error with local AI';
    }

    if (!offlineModeEnabled) {
      return 'Using cloud-based responses';
    }

    if (offlineModeEnabled && isModelLoaded) {
      const model = availableModels.find(m => m.key === currentModel);
      return `Using ${model?.name || 'local model'}`;
    }

    if (offlineModeEnabled && downloadedModels.length > 0) {
      return `${downloadedModels.length} model(s) available`;
    }

    return 'No models downloaded';
  };

  const getStatusColor = () => {
    if (error) return '#f44336';
    if (offlineModeEnabled && isModelLoaded) return '#4CAF50';
    if (offlineModeEnabled) return '#FF9800';
    return '#666';
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Icon 
            name={offlineModeEnabled ? "cloud-off" : "cloud"} 
            size={24} 
            color={offlineModeEnabled ? "#FF9800" : "#667eea"} 
          />
          <View style={styles.textContainer}>
            <Text style={styles.title}>Offline Mode</Text>
            <Text style={[styles.status, { color: getStatusColor() }]}>
              {getStatusText()}
            </Text>
          </View>
        </View>
        
        <Switch
          value={offlineModeEnabled}
          onValueChange={handleToggleOfflineMode}
          trackColor={{ false: '#ccc', true: '#667eea' }}
          thumbColor={offlineModeEnabled ? '#fff' : '#f4f3f4'}
          ios_backgroundColor="#ccc"
        />
      </View>

      <Text style={styles.description}>
        When enabled, Trivana uses AI models stored on your device for complete privacy and offline functionality.
      </Text>

      {onNavigateToModels && (
        <TouchableOpacity 
          style={styles.manageButton}
          onPress={onNavigateToModels}
          activeOpacity={0.7}
        >
          <Icon name="cog" size={20} color="#667eea" />
          <Text style={styles.manageButtonText}>Manage Local Models</Text>
          <Icon name="chevron-right" size={20} color="#667eea" />
        </TouchableOpacity>
      )}

      {error && (
        <View style={styles.errorContainer}>
          <Icon name="alert-circle" size={16} color="#f44336" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 16,
  },
  textContainer: {
    marginLeft: 12,
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  status: {
    fontSize: 14,
    fontWeight: '500',
  },
  description: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 12,
  },
  manageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9ff',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  manageButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#667eea',
    marginLeft: 8,
    flex: 1,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffebee',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#ffcdd2',
  },
  errorText: {
    fontSize: 14,
    color: '#f44336',
    marginLeft: 8,
    flex: 1,
  },
});

export default OfflineModeToggle;