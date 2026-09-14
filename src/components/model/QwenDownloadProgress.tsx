import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { ModelDownloadProgress } from '../../services/qwenModelService';

interface QwenDownloadProgressProps {
  visible: boolean;
  progress: ModelDownloadProgress | null;
  onCancel?: () => void;
}

const { width } = Dimensions.get('window');

const QwenDownloadProgress: React.FC<QwenDownloadProgressProps> = ({
  visible,
  progress,
  onCancel
}) => {
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.9)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.9,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, fadeAnim, scaleAnim]);

  if (!visible || !progress) {
    return null;
  }

  const getStageText = () => {
    switch (progress.stage) {
      case 'downloading':
        return 'Downloading AI Model...';
      case 'initializing':
        return 'Initializing Model...';
      case 'complete':
        return 'Model Ready!';
      case 'error':
        return 'Download Failed';
      default:
        return 'Processing...';
    }
  };

  const getStageIcon = () => {
    switch (progress.stage) {
      case 'downloading':
        return 'download-outline';
      case 'initializing':
        return 'settings-outline';
      case 'complete':
        return 'checkmark-circle';
      case 'error':
        return 'alert-circle';
      default:
        return 'hourglass-outline';
    }
  };

  const getProgressColor = () => {
    switch (progress.stage) {
      case 'downloading':
        return ['#3B82F6', '#1D4ED8'];
      case 'initializing':
        return ['#F59E0B', '#D97706'];
      case 'complete':
        return ['#10B981', '#059669'];
      case 'error':
        return ['#EF4444', '#DC2626'];
      default:
        return ['#6B7280', '#4B5563'];
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const progressPercentage = Math.round(progress.progress * 100);
  const progressColors = getProgressColor();

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }]
        }
      ]}
    >
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.9)']}
        style={styles.card}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <LinearGradient
              colors={progressColors}
              style={styles.iconGradient}
            >
              <Icon name={getStageIcon()} size={24} color="#FFFFFF" />
            </LinearGradient>
          </View>
          <View style={styles.headerText}>
            <Text style={styles.title}>{getStageText()}</Text>
            <Text style={styles.subtitle}>
              Setting up your personal AI assistant
            </Text>
          </View>
        </View>

        {/* Progress Bar */}
        {progress.stage === 'downloading' && (
          <View style={styles.progressSection}>
            <View style={styles.progressBar}>
              <LinearGradient
                colors={progressColors}
                style={[
                  styles.progressFill,
                  { width: `${progressPercentage}%` }
                ]}
              />
            </View>
            <View style={styles.progressInfo}>
              <Text style={styles.progressText}>
                {progressPercentage}%
              </Text>
              <Text style={styles.progressSize}>
                {formatBytes(progress.bytesWritten)} / {formatBytes(progress.contentLength)}
              </Text>
            </View>
          </View>
        )}

        {/* Status Messages */}
        <View style={styles.statusSection}>
          {progress.stage === 'downloading' && (
            <Text style={styles.statusText}>
              🧠 This powerful mental health model will enable private, offline conversations
            </Text>
          )}
          {progress.stage === 'initializing' && (
            <Text style={styles.statusText}>
              ⚡ Setting up AI for optimal mental health support...
            </Text>
          )}
          {progress.stage === 'complete' && (
            <Text style={[styles.statusText, styles.successText]}>
              ✅ Your personal AI assistant is ready! All conversations are private and offline.
            </Text>
          )}
          {progress.stage === 'error' && (
            <Text style={[styles.statusText, styles.errorText]}>
              ❌ {progress.error || 'Something went wrong. Please try again.'}
            </Text>
          )}
        </View>

        {/* Estimated Time (for downloads) */}
        {progress.stage === 'downloading' && progress.bytesWritten > 0 && (
          <View style={styles.estimateSection}>
            <Text style={styles.estimateText}>
              📱 First-time setup • Secure & Private • Offline-ready
            </Text>
          </View>
        )}
      </LinearGradient>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 100,
    left: 16,
    right: 16,
    zIndex: 1000,
    elevation: 10,
  },
  card: {
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconContainer: {
    marginRight: 12,
  },
  iconGradient: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  progressSection: {
    marginBottom: 16,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  progressSize: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  statusSection: {
    marginBottom: 12,
  },
  statusText: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 20,
    textAlign: 'center',
    fontWeight: '500',
  },
  successText: {
    color: '#059669',
  },
  errorText: {
    color: '#DC2626',
  },
  estimateSection: {
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 12,
  },
  estimateText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    fontWeight: '500',
  },
});

export default QwenDownloadProgress;