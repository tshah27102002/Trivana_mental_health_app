import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import AdvancedSpeechInput from './AdvancedSpeechInput';


interface JournalSpeechIntegrationProps {
  // Text field props
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  multiline?: boolean;
  numberOfLines?: number;
  style?: any;
  maxLength?: number;
  editable?: boolean;
  
  // Speech specific props
  inputId: string;
  fieldType?: 'title' | 'content' | 'gratitude' | 'reflection';
  
  // Callbacks (these are handled internally by AdvancedSpeechInput)
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
  onSpeechError?: (error: any) => void;
}

const JournalSpeechIntegration: React.FC<JournalSpeechIntegrationProps> = ({
  value,
  onChangeText,
  placeholder,
  multiline = false,
  style,
  fieldType = 'content',
  inputId,
  onSpeechStart,
  onSpeechEnd,
  onSpeechError,
}) => {
  return (
    <View style={styles.container}>
      <AdvancedSpeechInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        multiline={multiline}
        style={style}
        inputId={inputId}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
});

export default JournalSpeechIntegration;