import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Dimensions } from 'react-native';
import { AudioVisualizerProps } from '../../types/speech';

const { width } = Dimensions.get('window');

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  isActive,
  audioLevel = 0,
  size = 60,
  color = '#3B82F6',
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const waveAnims = useRef(
    Array.from({ length: 3 }, () => new Animated.Value(0.3))
  ).current;

  useEffect(() => {
    if (isActive) {
      // Start pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Start wave animations with staggered timing
      waveAnims.forEach((anim, index) => {
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim, {
              toValue: 1,
              duration: 800 + index * 200,
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 0.3,
              duration: 800 + index * 200,
              useNativeDriver: true,
            }),
          ])
        ).start();
      });
    } else {
      // Stop animations
      pulseAnim.setValue(1);
      waveAnims.forEach(anim => anim.setValue(0.3));
    }
  }, [isActive, pulseAnim, waveAnims]);

  // Update wave animations based on audio level
  useEffect(() => {
    if (isActive && audioLevel > 0) {
      waveAnims.forEach((anim, index) => {
        Animated.timing(anim, {
          toValue: Math.min(0.3 + audioLevel * 0.7, 1),
          duration: 100,
          useNativeDriver: true,
        }).start();
      });
    }
  }, [audioLevel, isActive, waveAnims]);

  const renderWave = (anim: Animated.Value, delay: number) => (
    <Animated.View
      key={delay}
      style={[
        styles.wave,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: color,
          opacity: anim,
          transform: [
            {
              scale: anim.interpolate({
                inputRange: [0.3, 1],
                outputRange: [1, 1.5],
              }),
            },
          ],
        },
      ]}
    />
  );

  return (
    <View style={[styles.container, { width: size * 2, height: size * 2 }]}>
      {/* Outer waves */}
      {waveAnims.map((anim, index) => renderWave(anim, index * 200))}
      
      {/* Center circle */}
      <Animated.View
        style={[
          styles.center,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  wave: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  center: {
    position: 'absolute',
    backgroundColor: '#3B82F6',
  },
});

export default AudioVisualizer;