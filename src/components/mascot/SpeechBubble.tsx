import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
} from 'react-native-reanimated';
import { useTheme } from '../../contexts';
import { BorderRadius } from '../../theme';

interface SpeechBubbleProps {
  message: string;
  visible: boolean;
  onDismiss?: () => void;
  position?: 'top' | 'bottom' | 'left' | 'right';
  autoHide?: boolean;
  autoHideDelay?: number;
  onContinue?: () => void;
  showContinueButton?: boolean;
  typewriter?: boolean;
}

const AnimatedView = Animated.createAnimatedComponent(View);
const AnimatedText = Animated.createAnimatedComponent(Text);

const SpeechBubble: React.FC<SpeechBubbleProps> = ({
  message,
  visible,
  onDismiss,
  position = 'top',
  autoHide = false,
  autoHideDelay = 3000,
  onContinue,
  showContinueButton = false,
  typewriter = true,
}) => {
  const { theme } = useTheme();
  
  // Animation values
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.8);
  const textOpacity = useSharedValue(0);
  const typewriterProgress = useSharedValue(0);
  
  // Show/hide animation
  useEffect(() => {
    if (visible) {
      opacity.value = withSpring(1);
      scale.value = withSpring(1);
      
      if (typewriter) {
        typewriterProgress.value = withTiming(1, { duration: message.length * 50 });
        textOpacity.value = withDelay(200, withTiming(1, { duration: 300 }));
      } else {
        textOpacity.value = withDelay(200, withTiming(1, { duration: 300 }));
      }
      
      if (autoHide && !showContinueButton) {
        setTimeout(() => {
          onDismiss?.();
        }, autoHideDelay);
      }
    } else {
      opacity.value = withTiming(0, { duration: 200 });
      scale.value = withTiming(0.8, { duration: 200 });
      textOpacity.value = withTiming(0, { duration: 100 });
      typewriterProgress.value = 0;
    }
  }, [visible, message, autoHide, autoHideDelay, onDismiss, showContinueButton, typewriter, opacity, scale, textOpacity, typewriterProgress]);
  
  // Animated styles
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));
  
  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));
  
  // Get bubble position styles
  const getPositionStyles = () => {
    switch (position) {
      case 'bottom':
        return {
          ...styles.bubbleBottom,
          backgroundColor: theme.isDark ? theme.colors.dark.surface : theme.colors.light.surface,
          borderColor: theme.isDark ? theme.colors.dark.border : theme.colors.light.border,
        };
      case 'left':
        return {
          ...styles.bubbleLeft,
          backgroundColor: theme.isDark ? theme.colors.dark.surface : theme.colors.light.surface,
          borderColor: theme.isDark ? theme.colors.dark.border : theme.colors.light.border,
        };
      case 'right':
        return {
          ...styles.bubbleRight,
          backgroundColor: theme.isDark ? theme.colors.dark.surface : theme.colors.light.surface,
          borderColor: theme.isDark ? theme.colors.dark.border : theme.colors.light.border,
        };
      default: // top
        return {
          ...styles.bubbleTop,
          backgroundColor: theme.isDark ? theme.colors.dark.surface : theme.colors.light.surface,
          borderColor: theme.isDark ? theme.colors.dark.border : theme.colors.light.border,
        };
    }
  };
  
  const displayMessage = typewriter ? 
    message.substring(0, Math.floor(typewriterProgress.value * message.length)) :
    message;

  if (!visible) return null;

  return (
    <AnimatedView style={[styles.container, bubbleStyle]}>
      <View style={[styles.bubble, getPositionStyles()]}>
        <AnimatedText 
          style={[
            styles.messageText,
            textStyle,
            {
              color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
              fontFamily: theme.typography.fontFamily.regular,
              fontSize: theme.typography.fontSize.sm,
              lineHeight: theme.typography.lineHeight.sm,
            }
          ]}
        >
          {displayMessage}
        </AnimatedText>
        
        {showContinueButton && (
          <TouchableOpacity
            style={[
              styles.continueButton,
              {
                backgroundColor: theme.colors.primary[500],
                marginTop: theme.spacing.sm,
              }
            ]}
            onPress={onContinue}
          >
            <Text
              style={[
                styles.continueButtonText,
                {
                  color: '#FFFFFF',
                  fontFamily: theme.typography.fontFamily.medium,
                  fontSize: theme.typography.fontSize.xs,
                }
              ]}
            >
              Continue
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </AnimatedView>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 1000,
  },
  bubble: {
    maxWidth: 200,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  bubbleTop: {
    // Triangle pointing down
  },
  bubbleBottom: {
    // Triangle pointing up
  },
  bubbleLeft: {
    // Triangle pointing right
  },
  bubbleRight: {
    // Triangle pointing left
  },
  messageText: {
    textAlign: 'left',
  },
  continueButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-end',
  },
  continueButtonText: {
    textAlign: 'center',
  },
});

export default SpeechBubble;