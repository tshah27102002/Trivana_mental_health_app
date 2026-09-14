import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Modal,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SpeechButton } from './index';
import { SpeechErrorCode } from '../../types/speech';

const { width, height } = Dimensions.get('window');

interface JournalSpeechHelperProps {
  onTextReceived: (text: string, section: string) => void;
  currentSection: string;
  isVisible: boolean;
  onClose: () => void;
  suggestions?: string[];
}

const JournalSpeechHelper: React.FC<JournalSpeechHelperProps> = ({
  onTextReceived,
  currentSection,
  isVisible,
  onClose,
  suggestions = [],
}) => {
  const [isListening, setIsListening] = useState(false);

  const handleTextReceived = useCallback((text: string) => {
    if (text.trim()) {
      onTextReceived(text, currentSection);
      onClose();
    }
  }, [onTextReceived, currentSection, onClose]);

  const handleSpeechStart = useCallback(() => {
    setIsListening(true);
  }, []);

  const handleSpeechEnd = useCallback(() => {
    setIsListening(false);
  }, []);

  const handleSpeechError = useCallback((error: any) => {
    setIsListening(false);
    
    let errorMessage = 'Speech recognition failed. Please try again.';
    
    switch (error.code) {
      case SpeechErrorCode.PERMISSION_DENIED:
        errorMessage = 'Please enable microphone permission to use speech-to-text.';
        break;
      case SpeechErrorCode.NETWORK_ERROR:
        errorMessage = 'Network connection required for speech recognition.';
        break;
      case SpeechErrorCode.TIMEOUT:
        errorMessage = 'Speech recognition timed out. Please try again.';
        break;
    }
    
    Alert.alert('Speech Recognition', errorMessage);
  }, []);

  const getSectionTitle = () => {
    switch (currentSection) {
      case 'title':
        return 'Journal Title';
      case 'content':
        return 'Journal Content';
      case 'gratitude':
        return 'Gratitude Entry';
      default:
        return 'Speech to Text';
    }
  };

  const getSectionPrompt = () => {
    switch (currentSection) {
      case 'title':
        return 'Speak a title for your journal entry';
      case 'content':
        return 'Share your thoughts and feelings';
      case 'gratitude':
        return 'Tell me what you\'re grateful for';
      default:
        return 'Start speaking when ready';
    }
  };

  const getSuggestions = () => {
    if (suggestions.length > 0) {
      return suggestions;
    }
    
    switch (currentSection) {
      case 'title':
        return [
          'My day today',
          'Reflections on...',
          'Today I learned...',
          'Feeling grateful for...',
        ];
      case 'content':
        return [
          'Today I feel...',
          'I\'m grateful for...',
          'Something that made me smile...',
          'A challenge I faced...',
        ];
      case 'gratitude':
        return [
          'I\'m grateful for my family',
          'Beautiful weather today',
          'A good conversation with...',
          'Making progress on...',
        ];
      default:
        return [];
    }
  };

  return (
    <Modal
      visible={isVisible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <LinearGradient
            colors={['#3B82F6', '#1D4ED8']}
            style={styles.header}
          >
            <Text style={styles.headerTitle}>{getSectionTitle()}</Text>
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={onClose}
            >
              <Text style={styles.closeButtonText}>×</Text>
            </TouchableOpacity>
          </LinearGradient>

          <View style={styles.content}>
            <Text style={styles.prompt}>{getSectionPrompt()}</Text>
            
            <View style={styles.speechContainer}>
              <SpeechButton
                onTextReceived={handleTextReceived}
                size="large"
                variant="primary"
                showWaveform={true}
                placeholder={isListening ? 'Listening...' : 'Tap to speak'}
              />
            </View>

            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsTitle}>Suggestions:</Text>
              <View style={styles.suggestionsList}>
                {getSuggestions().map((suggestion, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.suggestionItem}
                    onPress={() => handleTextReceived(suggestion)}
                  >
                    <Text style={styles.suggestionText}>{suggestion}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <Text style={styles.tip}>
              💡 Tip: Speak clearly and pause briefly between sentences
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: width * 0.9,
    maxHeight: height * 0.8,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  content: {
    padding: 20,
  },
  prompt: {
    fontSize: 18,
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 30,
    fontWeight: '500',
  },
  speechContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  suggestionsContainer: {
    marginBottom: 20,
  },
  suggestionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  suggestionsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  suggestionText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
  tip: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 10,
  },
});

export default JournalSpeechHelper;