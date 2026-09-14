import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface ModelStatusIndicatorProps {
  isModelLoaded: boolean;
  currentModel?: string;
  isDownloading?: boolean;
  downloadProgress?: number;
  offlineModeEnabled: boolean;
  onPress?: () => void;
}

export const ModelStatusIndicator: React.FC<ModelStatusIndicatorProps> = ({
  isModelLoaded,
  currentModel,
  isDownloading = false,
  downloadProgress = 0,
  offlineModeEnabled,
  onPress,
}) => {
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    if (isDownloading) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.7,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [isDownloading, pulseAnim]);

  const getStatusInfo = () => {
    if (isDownloading) {
      return {
        color: '#FF9800',
        icon: 'download',
        text: `Downloading ${downloadProgress.toFixed(0)}%`,
        bgColor: '#FFF3E0',
      };
    }
    
    if (!offlineModeEnabled) {
      return {
        color: '#757575',
        icon: 'cloud-offline',
        text: 'Offline mode disabled',
        bgColor: '#F5F5F5',
      };
    }

    if (isModelLoaded && currentModel) {
      return {
        color: '#4CAF50',
        icon: 'checkmark-circle',
        text: 'AI Ready',
        bgColor: '#E8F5E8',
      };
    }

    return {
      color: '#F44336',
      icon: 'warning',
      text: 'No model loaded',
      bgColor: '#FFEBEE',
    };
  };

  const status = getStatusInfo();

  return (
    <TouchableOpacity 
      style={[styles.container, { backgroundColor: status.bgColor }]}
      onPress={onPress}
      disabled={!onPress}
    >
      <Animated.View 
        style={[
          styles.content,
          isDownloading && { opacity: pulseAnim }
        ]}
      >
        {isDownloading ? (
          <ActivityIndicator size="small" color={status.color} />
        ) : (
          <Icon 
            name={status.icon} 
            size={16} 
            color={status.color} 
          />
        )}
        
        <Text style={[styles.statusText, { color: status.color }]}>
          {status.text}
        </Text>

        {onPress && (
          <Icon 
            name="chevron-forward" 
            size={14} 
            color={status.color} 
            style={styles.chevron}
          />
        )}
      </Animated.View>

      {/* Progress bar for downloading */}
      {isDownloading && (
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill,
                { 
                  width: `${downloadProgress}%`,
                  backgroundColor: status.color,
                }
              ]} 
            />
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 8,
    marginHorizontal: 16,
    marginVertical: 4,
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
    flex: 1,
  },
  chevron: {
    marginLeft: 4,
  },
  progressContainer: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  progressBar: {
    height: 3,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 1.5,
  },
});