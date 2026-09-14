import React from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  Platform,
} from 'react-native';
import SimpleSpeechButton from './SimpleSpeechButton';

interface SimpleSpeechInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  style?: any;
  disabled?: boolean;
}

const SimpleSpeechInput: React.FC<SimpleSpeechInputProps> = ({
  value,
  onChangeText,
  placeholder = 'Type or tap microphone to speak...',
  multiline = false,
  style,
  disabled = false,
}) => {
  const handleSpeechResult = (speechText: string) => {
    // Add speech text to existing content
    const newText = value ? `${value} ${speechText}` : speechText;
    onChangeText(newText);
  };

  return (
    <View style={[styles.container, style]}>
      <TextInput
        style={[
          styles.textInput,
          {
            minHeight: multiline ? 80 : 44,
            maxHeight: multiline ? 200 : 44,
            paddingRight: 50, // Space for speech button
          },
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        editable={!disabled}
      />
      
      <View style={styles.speechButtonContainer}>
        <SimpleSpeechButton
          onTextReceived={handleSpeechResult}
          size="small"
          disabled={disabled}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  textInput: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    lineHeight: 24,
    color: '#1F2937',
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
  },
  speechButtonContainer: {
    position: 'absolute',
    right: 8,
    top: 8,
  },
});

export default SimpleSpeechInput;