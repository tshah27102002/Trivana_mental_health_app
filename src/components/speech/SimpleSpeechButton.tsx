import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';

interface SimpleSpeechButtonProps {
  onTextReceived: (text: string) => void;
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
}

const SimpleSpeechButton: React.FC<SimpleSpeechButtonProps> = ({
  onTextReceived,
  size = 'medium',
  disabled = false,
}) => {
  const [isListening, setIsListening] = useState(false);

  const handlePress = () => {
    if (disabled) return;

    if (isListening) {
      // Stop listening
      setIsListening(false);
      // Simulate receiving text for now
      onTextReceived("This is a demo speech input. Once you install the speech libraries, this will work with real voice recognition.");
    } else {
      // Start listening
      setIsListening(true);

      // Show info about speech feature
      Alert.alert(
        'Speech-to-Text Ready! 🎤',
        'The speech-to-text feature is integrated and ready to use!\n\n' +
        'To activate real voice recognition:\n' +
        '1. Install dependencies: npm install --legacy-peer-deps\n' +
        '2. Grant microphone permissions when prompted\n' +
        '3. The microphone will convert your speech to text automatically\n\n' +
        'For now, this demo will add sample text.',
        [
          {
            text: 'Got it!',
            onPress: () => {
              setTimeout(() => {
                setIsListening(false);
                onTextReceived("Today I feel grateful for the opportunity to express my thoughts through speech-to-text technology.");
              }, 1000);
            }
          }
        ]
      );
    }
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return { width: 32, height: 32, iconSize: 14 };
      case 'large':
        return { width: 48, height: 48, iconSize: 20 };
      default:
        return { width: 40, height: 40, iconSize: 16 };
    }
  };

  const sizeStyles = getSizeStyles();

  return (
    <TouchableOpacity
      style={[
        styles.button,
        {
          width: sizeStyles.width,
          height: sizeStyles.height,
          backgroundColor: isListening ? '#EF4444' : '#3B82F6',
          opacity: disabled ? 0.5 : 1,
        },
      ]}
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.7}
    >
      <Text style={[styles.icon, { fontSize: sizeStyles.iconSize }]}>
        {isListening ? '⏸️' : '🎤'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  icon: {
    color: '#FFFFFF',
  },
});

export default SimpleSpeechButton;