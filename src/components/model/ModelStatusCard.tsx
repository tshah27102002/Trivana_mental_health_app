/* eslint-disable react-hooks/exhaustive-deps */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';

interface ModelStatusCardProps {
  modelName: string;
  modelSize: string;
  description: string;
  isDownloaded: boolean;
  isLoaded: boolean;
  isDownloading: boolean;
  downloadProgress: number;
  onDownload: () => void;
  onLoad: () => void;
  onDelete: () => void;
  onTest: () => void;
}

export const ModelStatusCard: React.FC<ModelStatusCardProps> = ({
  modelName,
  modelSize,
  description,
  isDownloaded,
  isLoaded,
  isDownloading,
  downloadProgress,
  onDownload,
  onLoad,
  onDelete,
  onTest,
}) => {
  const progressAnim = new Animated.Value(downloadProgress);

  React.useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: downloadProgress,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [downloadProgress]);

  const getStatusColor = () => {
    if (isLoaded) return '#4CAF50';
    if (isDownloaded) return '#2196F3';
    if (isDownloading) return '#FF9800';
    return '#757575';
  };

  const getStatusText = () => {
    if (isLoaded) return 'Loaded & Ready';
    if (isDownloading) return `Downloading ${downloadProgress.toFixed(1)}%`;
    if (isDownloaded) return 'Downloaded';
    return 'Not Downloaded';
  };

  const getStatusIcon = () => {
    if (isLoaded) return 'checkmark-circle';
    if (isDownloading) return 'download';
    if (isDownloaded) return 'cloud-done';
    return 'cloud-download';
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={isLoaded ? ['#E8F5E8', '#F3F9F3'] : ['#F5F5F5', '#FAFAFA']}
        style={styles.gradient}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <Text style={styles.modelName}>{modelName}</Text>
            <Text style={styles.modelSize}>{modelSize}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor() }]}>
            <Icon name={getStatusIcon()} size={16} color="white" />
          </View>
        </View>

        {/* Description */}
        <Text style={styles.description}>{description}</Text>

        {/* Status */}
        <View style={styles.statusContainer}>
          <Icon 
            name={getStatusIcon()} 
            size={18} 
            color={getStatusColor()} 
            style={styles.statusIcon}
          />
          <Text style={[styles.statusText, { color: getStatusColor() }]}>
            {getStatusText()}
          </Text>
          {isDownloading && (
            <ActivityIndicator 
              size="small" 
              color={getStatusColor()} 
              style={styles.spinner}
            />
          )}
        </View>

        {/* Progress Bar */}
        {isDownloading && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBarBackground}>
              <Animated.View
                style={[
                  styles.progressBarFill,
                  {
                    width: progressAnim.interpolate({
                      inputRange: [0, 100],
                      outputRange: ['0%', '100%'],
                      extrapolate: 'clamp',
                    }),
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionContainer}>
          {!isDownloaded && !isDownloading && (
            <TouchableOpacity
              style={[styles.actionButton, styles.downloadButton]}
              onPress={onDownload}
            >
              <Icon name="download" size={16} color="white" />
              <Text style={styles.actionButtonText}>Download</Text>
            </TouchableOpacity>
          )}

          {isDownloaded && !isLoaded && !isDownloading && (
            <TouchableOpacity
              style={[styles.actionButton, styles.loadButton]}
              onPress={onLoad}
            >
              <Icon name="play" size={16} color="white" />
              <Text style={styles.actionButtonText}>Load</Text>
            </TouchableOpacity>
          )}

          {isDownloaded && (
            <TouchableOpacity
              style={[styles.actionButton, styles.testButton]}
              onPress={onTest}
              disabled={!isLoaded}
            >
              <Icon name="flash" size={16} color={isLoaded ? "white" : "#999"} />
              <Text style={[styles.actionButtonText, !isLoaded && styles.disabledText]}>
                Test
              </Text>
            </TouchableOpacity>
          )}

          {isDownloaded && !isLoaded && (
            <TouchableOpacity
              style={[styles.actionButton, styles.deleteButton]}
              onPress={onDelete}
            >
              <Icon name="trash" size={16} color="white" />
              <Text style={styles.actionButtonText}>Delete</Text>
            </TouchableOpacity>
          )}
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
    marginHorizontal: 16,
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  gradient: {
    padding: 16,
    borderRadius: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  titleContainer: {
    flex: 1,
  },
  modelName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  modelSize: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  description: {
    fontSize: 14,
    color: '#555',
    lineHeight: 20,
    marginBottom: 12,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusIcon: {
    marginRight: 6,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  spinner: {
    marginLeft: 8,
  },
  progressContainer: {
    marginBottom: 16,
  },
  progressBarBackground: {
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FF9800',
    borderRadius: 3,
  },
  actionContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 80,
    justifyContent: 'center',
  },
  downloadButton: {
    backgroundColor: '#4CAF50',
  },
  loadButton: {
    backgroundColor: '#2196F3',
  },
  testButton: {
    backgroundColor: '#FF9800',
  },
  deleteButton: {
    backgroundColor: '#F44336',
  },
  actionButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 4,
  },
  disabledText: {
    color: '#999',
  },
});