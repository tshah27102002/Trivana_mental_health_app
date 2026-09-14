/**
 * Model Download Banner
 * Non-blocking persistent banner showing model download/initialization status
 * iOS: Floating card with blur-style background, Apple-native feel
 * Android: Gradient banner (unchanged)
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  Platform,
  Easing,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import { useModelDownload } from '../../contexts/ModelDownloadContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ================================
// SHARED UTILITIES
// ================================
const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
};

// ================================
// iOS BANNER COMPONENT
// ================================
const IOSBanner: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { isDownloading, isInitializing, progress, error, dismissError, retryDownload } =
    useModelDownload();
  const slideAnim = useRef(new Animated.Value(-200)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Slide + scale in
  useEffect(() => {
    if (isDownloading || isInitializing || error) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          tension: 50,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 7,
          tension: 60,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -200,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isDownloading, isInitializing, error]);

  // Animate progress bar smoothly
  useEffect(() => {
    if (progress) {
      Animated.timing(progressAnim, {
        toValue: progress.progress,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    }
  }, [progress?.progress]);

  // Shimmer for downloading
  useEffect(() => {
    if (isDownloading) {
      const shimmer = Animated.loop(
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      shimmer.start();
      return () => shimmer.stop();
    }
  }, [isDownloading]);

  // Pulse for initializing
  useEffect(() => {
    if (isInitializing) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.5,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isInitializing]);

  if (!isDownloading && !isInitializing && !error) return null;

  const percent = progress ? (progress.progress * 100).toFixed(0) : '0';
  const downloaded = progress ? formatBytes(progress.bytesWritten) : '0 B';
  const total = progress ? formatBytes(progress.contentLength) : '—';

  const shimmerTranslate = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-SCREEN_WIDTH, SCREEN_WIDTH],
  });

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  // — ERROR STATE —
  if (error) {
    return (
      <Animated.View
        style={[
          iosStyles.container,
          {
            top: insets.top + 8,
            transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
          },
        ]}
      >
        <View style={[iosStyles.card, iosStyles.errorCard]}>
          <View style={iosStyles.errorIconWrap}>
            <Icon name="warning" size={20} color="#DC2626" />
          </View>
          <View style={iosStyles.textArea}>
            <Text style={[iosStyles.title, { color: '#DC2626' }]}>Download Failed</Text>
            <Text style={iosStyles.subtitle}>Check connection and try again</Text>
          </View>
          <TouchableOpacity onPress={retryDownload} style={iosStyles.retryPill} activeOpacity={0.7}>
            <Icon name="refresh" size={14} color="#FFF" />
            <Text style={iosStyles.retryPillText}>Retry</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={dismissError} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="close-circle" size={20} color="#999" />
          </TouchableOpacity>
        </View>
      </Animated.View>
    );
  }

  // — INITIALIZING STATE —
  if (isInitializing) {
    return (
      <Animated.View
        style={[
          iosStyles.container,
          {
            top: insets.top + 8,
            transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
          },
        ]}
      >
        <View style={iosStyles.card}>
          <Animated.View style={[iosStyles.sparkleWrap, { opacity: pulseAnim }]}>
            <Text style={{ fontSize: 22 }}>✨</Text>
          </Animated.View>
          <View style={iosStyles.textArea}>
            <Text style={iosStyles.title}>Preparing Vana AI</Text>
            <Text style={iosStyles.subtitle}>Loading model — almost ready</Text>
          </View>
        </View>
      </Animated.View>
    );
  }

  // — DOWNLOADING STATE —
  return (
    <Animated.View
      style={[
        iosStyles.container,
        {
          top: insets.top + 8,
          transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
        },
      ]}
    >
      <View style={iosStyles.card}>
        {/* Top row: icon + text + percentage */}
        <View style={iosStyles.topRow}>
          <View style={iosStyles.aiIconWrap}>
            <LinearGradient
              colors={['#6366F1', '#8B5CF6']}
              style={iosStyles.aiIconGradient}
            >
              <Icon name="cloud-download-outline" size={16} color="#FFF" />
            </LinearGradient>
          </View>
          <View style={iosStyles.textArea}>
            <Text style={iosStyles.title}>Downloading Vana AI</Text>
            <Text style={iosStyles.subtitle}>
              {downloaded} of {total} · You can keep using the app
            </Text>
          </View>
          <View style={iosStyles.percentBadge}>
            <Text style={iosStyles.percentText}>{percent}%</Text>
          </View>
        </View>

        {/* Progress bar */}
        <View style={iosStyles.progressTrack}>
          <Animated.View style={[iosStyles.progressFill, { width: progressWidth }]}>
            <LinearGradient
              colors={['#6366F1', '#8B5CF6', '#A78BFA']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          {/* Shimmer overlay */}
          <Animated.View
            style={[
              iosStyles.shimmer,
              { transform: [{ translateX: shimmerTranslate }] },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
};

const iosStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 9999,
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.06)',
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  aiIconWrap: {
    marginRight: 10,
  },
  aiIconGradient: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sparkleWrap: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  errorIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textArea: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C1C1E',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11.5,
    color: '#8E8E93',
    marginTop: 2,
    letterSpacing: -0.1,
  },
  percentBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginLeft: 8,
  },
  percentText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6366F1',
    fontVariant: ['tabular-nums'],
  },
  retryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F1',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  retryPillText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#F2F2F7',
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderRadius: 3,
  },
});

// ================================
// ANDROID BANNER COMPONENT (UNTOUCHED)
// ================================
const AndroidBanner: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { isDownloading, isInitializing, progress, error, dismissError, retryDownload } =
    useModelDownload();

  if (!isDownloading && !isInitializing && !error) return null;

  const getStatusText = () => {
    if (error) return 'Download failed';
    if (isInitializing) return 'Preparing Vana AI...';
    if (isDownloading && progress) {
      const percent = (progress.progress * 100).toFixed(0);
      const downloaded = formatBytes(progress.bytesWritten);
      const total = formatBytes(progress.contentLength);
      return `Downloading Vana AI: ${percent}% (${downloaded}/${total})`;
    }
    return 'Preparing...';
  };

  return (
    <View style={[androidStyles.container, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={error ? ['#EF4444', '#DC2626'] : ['#6366F1', '#8B5CF6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={androidStyles.gradient}
      >
        <View style={androidStyles.content}>
          <View style={androidStyles.leftSection}>
            {error ? (
              <Icon name="alert-circle" size={20} color="#FFF" />
            ) : (
              <Icon name="cloud-download-outline" size={20} color="#FFF" />
            )}
            <View style={androidStyles.textContainer}>
              <Text style={androidStyles.statusText}>{getStatusText()}</Text>
              {!error && isDownloading && (
                <Text style={androidStyles.subtitleText}>You can continue using the app</Text>
              )}
            </View>
          </View>

          {error && (
            <TouchableOpacity onPress={retryDownload} style={androidStyles.retryButton}>
              <Icon name="refresh" size={18} color="#FFF" />
              <Text style={androidStyles.retryText}>Retry</Text>
            </TouchableOpacity>
          )}

          {error && (
            <TouchableOpacity onPress={dismissError} style={androidStyles.dismissButton}>
              <Icon name="close" size={20} color="#FFF" />
            </TouchableOpacity>
          )}
        </View>

        {!error && isDownloading && progress && (
          <View style={androidStyles.progressBarContainer}>
            <View
              style={[androidStyles.progressBar, { width: `${progress.progress * 100}%` }]}
            />
          </View>
        )}
      </LinearGradient>
    </View>
  );
};

const androidStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
  },
  gradient: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  textContainer: {
    marginLeft: 12,
    flex: 1,
  },
  statusText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  subtitleText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    marginTop: 2,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginRight: 8,
  },
  retryText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
  },
  dismissButton: {
    padding: 4,
  },
  progressBarContainer: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#FFF',
    borderRadius: 2,
  },
});

// ================================
// MAIN EXPORT — Platform Switch
// ================================
export const ModelDownloadBanner: React.FC = () => {
  return Platform.OS === 'ios' ? <IOSBanner /> : <AndroidBanner />;
};
