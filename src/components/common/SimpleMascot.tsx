import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts';

interface SimpleMascotProps {
  message?: string;
  position?: 'bottom-right' | 'bottom-left' | 'center';
}

const SimpleMascot: React.FC<SimpleMascotProps> = ({ 
  message = "Hi! I'm Luna, here to help! 🌟",
  position = 'bottom-right'
}) => {
  const { theme } = useTheme();
  
  const getPositionStyle = () => {
    switch (position) {
      case 'bottom-left':
        return { bottom: 20, left: 20 };
      case 'center':
        return { bottom: '50%', left: '50%', transform: [{ translateX: -50 }, { translateY: 50 }] };
      default:
        return { bottom: 20, right: 20 };
    }
  };

  return (
    <View style={[styles.container, getPositionStyle()]}>
      <View style={[
        styles.bubble,
        {
          backgroundColor: theme.isDark ? theme.colors.dark.surface : theme.colors.light.surface,
          borderColor: theme.colors.primary[300],
        }
      ]}>
        <Text style={[
          styles.message,
          {
            color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
            fontFamily: theme.typography.fontFamily.regular,
          }
        ]}>
          {message}
        </Text>
      </View>
      
      <View style={[
        styles.mascot,
        { backgroundColor: theme.colors.primary[400] }
      ]}>
        <Text style={styles.mascotEmoji}>🤖</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 100,
  },
  bubble: {
    maxWidth: 200,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  message: {
    fontSize: 14,
    lineHeight: 18,
    textAlign: 'center',
  },
  mascot: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mascotEmoji: {
    fontSize: 24,
  },
});

export default SimpleMascot;