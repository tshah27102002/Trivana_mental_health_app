import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Luna from './Luna';
import SpeechBubble from './SpeechBubble';
import { useTheme } from '../../contexts';

interface MascotGuideProps {
  message?: string;
  mood?: 'default' | 'happy' | 'excited' | 'concerned' | 'thinking' | 'encouraging';
  position?: 'bottom-right' | 'bottom-left' | 'center' | 'top-right' | 'top-left';
  showMessage?: boolean;
  onMessageComplete?: () => void;
  onContinue?: () => void;
  showContinueButton?: boolean;
  mascotSize?: number;
  autoHide?: boolean;
  autoHideDelay?: number;
}

const MascotGuide: React.FC<MascotGuideProps> = ({
  message = "Hi! I'm Luna, your wellness companion. I'm here to help! 🌟",
  mood = 'default',
  position = 'bottom-right',
  showMessage = true,
  onMessageComplete,
  onContinue,
  showContinueButton = false,
  mascotSize = 80,
  autoHide = false,
  autoHideDelay = 3000,
}) => {
  const { theme } = useTheme();
  const [messageVisible, setMessageVisible] = useState(false);
  
  useEffect(() => {
    if (showMessage && message) {
      const timer = setTimeout(() => {
        setMessageVisible(true);
      }, 500); // Small delay to let mascot appear first
      return () => clearTimeout(timer);
    } else {
      setMessageVisible(false);
    }
  }, [showMessage, message]);
  
  const handleMessageDismiss = () => {
    setMessageVisible(false);
    onMessageComplete?.();
  };
  
  const getContainerStyle = () => {
    const baseStyle = {
      position: 'absolute' as const,
      zIndex: 100,
    };
    
    switch (position) {
      case 'bottom-right':
        return {
          ...baseStyle,
          bottom: theme.spacing.lg,
          right: theme.spacing.lg,
        };
      case 'bottom-left':
        return {
          ...baseStyle,
          bottom: theme.spacing.lg,
          left: theme.spacing.lg,
        };
      case 'top-right':
        return {
          ...baseStyle,
          top: theme.spacing.lg,
          right: theme.spacing.lg,
        };
      case 'top-left':
        return {
          ...baseStyle,
          top: theme.spacing.lg,
          left: theme.spacing.lg,
        };
      case 'center':
        return {
          ...baseStyle,
          top: '50%',
          left: '50%',
          transform: [{ translateX: -mascotSize / 2 }, { translateY: -mascotSize / 2 }],
        };
      default:
        return {
          ...baseStyle,
          bottom: theme.spacing.lg,
          right: theme.spacing.lg,
        };
    }
  };
  
  const getSpeechBubblePosition = () => {
    switch (position) {
      case 'bottom-right':
      case 'bottom-left':
        return 'top';
      case 'top-right':
      case 'top-left':
        return 'bottom';
      default:
        return 'top';
    }
  };
  
  const getSpeechBubbleStyle = () => {
    const offset = 10;
    
    switch (position) {
      case 'bottom-right':
        return {
          bottom: mascotSize + offset,
          right: 0,
        };
      case 'bottom-left':
        return {
          bottom: mascotSize + offset,
          left: 0,
        };
      case 'top-right':
        return {
          top: mascotSize + offset,
          right: 0,
        };
      case 'top-left':
        return {
          top: mascotSize + offset,
          left: 0,
        };
      case 'center':
        return {
          top: -60,
          left: -60,
        };
      default:
        return {
          bottom: mascotSize + offset,
          right: 0,
        };
    }
  };

  return (
    <View style={[styles.container, getContainerStyle()]}>
      <Luna
        size={mascotSize}
        mood={mood}
        animated={true}
      />
      
      {messageVisible && message && (
        <View style={[styles.speechBubbleContainer, getSpeechBubbleStyle()]}>
          <SpeechBubble
            message={message}
            visible={messageVisible}
            onDismiss={handleMessageDismiss}
            position={getSpeechBubblePosition()}
            autoHide={autoHide}
            autoHideDelay={autoHideDelay}
            onContinue={onContinue}
            showContinueButton={showContinueButton}
            typewriter={true}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  speechBubbleContainer: {
    position: 'absolute',
  },
});

export default MascotGuide;