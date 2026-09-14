import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Modal,
  TextInput,
  Alert,
  ScrollView,
  Dimensions
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { sessionService } from '../../services/sessionService';
import MoodAnimalIcon from './MoodAnimalSVGs';
import { soundService } from '../../services/soundService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface MoodOption {
  value: number;
  label: string;
  emoji: string;
  color: string;
  description: string;
}

interface MoodTrackerProps {
  visible: boolean;
  onClose: () => void;
  onMoodSubmit?: (mood: number, notes?: string) => void;
  currentMood?: number;
  showNotes?: boolean;
}

const MoodTracker: React.FC<MoodTrackerProps> = ({
  visible,
  onClose,
  onMoodSubmit,
  currentMood,
  showNotes = true
}) => {
  const [selectedMood, setSelectedMood] = useState<number | null>(currentMood || null);
  const [notes, setNotes] = useState('');
  const [showNotesInput, setShowNotesInput] = useState(false);
  
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  const moodOptions: MoodOption[] = [
    {
      value: 1,
      label: 'Terrible',
      emoji: '😰',
      color: '#EF4444',
      description: 'Feeling very distressed'
    },
    {
      value: 2,
      label: 'Bad',
      emoji: '😔',
      color: '#F97316',
      description: 'Having a tough time'
    },
    {
      value: 3,
      label: 'Low',
      emoji: '😟',
      color: '#EAB308',
      description: 'Feeling down'
    },
    {
      value: 4,
      label: 'Poor',
      emoji: '😐',
      color: '#A3A3A3',
      description: 'Not great'
    },
    {
      value: 5,
      label: 'Okay',
      emoji: '🙂',
      color: '#6B7280',
      description: 'Neutral/Average'
    },
    {
      value: 6,
      label: 'Fair',
      emoji: '😊',
      color: '#10B981',
      description: 'Somewhat positive'
    },
    {
      value: 7,
      label: 'Good',
      emoji: '😄',
      color: '#059669',
      description: 'Feeling good'
    },
    {
      value: 8,
      label: 'Great',
      emoji: '😍',
      color: '#0891B2',
      description: 'Very positive'
    },
    {
      value: 9,
      label: 'Excellent',
      emoji: '🤩',
      color: '#7C3AED',
      description: 'Fantastic mood'
    },
    {
      value: 10,
      label: 'Amazing',
      emoji: '🥳',
      color: '#C026D3',
      description: 'Euphoric/Ecstatic'
    }
  ];

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.back(1.2)),
          useNativeDriver: true,
        })
      ]).start();
    } else {
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.8);
      slideAnim.setValue(30);
    }
  }, [visible]);

  const handleMoodSelect = (mood: number) => {
    soundService.play('complete');
    setSelectedMood(mood);
    
    // Animate selection
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1.05,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      })
    ]).start();
  };

  const handleSubmit = async () => {
    if (selectedMood === null) {
      Alert.alert('Please select a mood', 'Choose how you\'re feeling right now');
      return;
    }

    try {
      // Update session with mood
      await sessionService.updateMood(selectedMood, notes || undefined);
      
      // Call parent callback if provided
      if (onMoodSubmit) {
        onMoodSubmit(selectedMood, notes || undefined);
      }
      
      // Reset form
      setSelectedMood(null);
      setNotes('');
      setShowNotesInput(false);
      
      // Close modal
      onClose();
      
    } catch (error) {
      console.error('Failed to track mood:', error);
      Alert.alert('Error', 'Failed to save mood. Please try again.');
    }
  };

  const handleClose = () => {
    setSelectedMood(null);
    setNotes('');
    setShowNotesInput(false);
    onClose();
  };

  const renderMoodOption = (option: MoodOption) => {
    const isSelected = selectedMood === option.value;
    
    return (
      <TouchableOpacity
        key={option.value}
        style={[
          styles.moodOption,
          isSelected && { ...styles.moodOptionSelected, borderColor: option.color,
            shadowColor: option.color, shadowOffset: {width: 0, height: 2},
            shadowOpacity: 0.4, shadowRadius: 6, elevation: 4 }
        ]}
        onPress={() => handleMoodSelect(option.value)}
        activeOpacity={0.7}
      >
        <MoodAnimalIcon moodValue={option.value} size={isSelected ? 42 : 36} />
        <Text style={[
          styles.moodLabel,
          isSelected && { color: '#FFFFFF', fontWeight: '700' }
        ]}>
          {option.label}
        </Text>
      </TouchableOpacity>
    );
  };

  const selectedMoodOption = moodOptions.find(m => m.value === selectedMood);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.modalBackground}
          activeOpacity={1}
          onPress={handleClose}
        />
        
        <Animated.View
          style={[
            styles.modalContainer,
            {
              opacity: fadeAnim,
              transform: [
                { scale: scaleAnim },
                { translateY: slideAnim }
              ]
            }
          ]}
        >
          <LinearGradient
            colors={['#6366F1', '#8B5CF6', '#EC4899']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.modalGradient}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>How are you feeling?</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={handleClose}
                activeOpacity={0.7}
              >
                <Icon name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            
            <ScrollView 
              style={styles.moodGrid}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.moodOptionsContainer}>
                {moodOptions.map(renderMoodOption)}
              </View>
            </ScrollView>
            
            {selectedMoodOption && (
              <View style={styles.selectedMoodInfo}>
                <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12}}>
                  <MoodAnimalIcon moodValue={selectedMoodOption.value} size={32} />
                  <View style={{flex: 1}}>
                    <Text style={styles.selectedMoodText}>
                      {selectedMoodOption.label}
                    </Text>
                    <Text style={{fontSize: 13, color: 'rgba(255,255,255,0.8)', fontFamily: 'System'}}>
                      {selectedMoodOption.description}
                    </Text>
                  </View>
                </View>
              </View>
            )}
            
            {showNotes && (
              <View style={styles.notesSection}>
                <TouchableOpacity
                  style={styles.notesToggle}
                  onPress={() => setShowNotesInput(!showNotesInput)}
                  activeOpacity={0.7}
                >
                  <Icon 
                    name={showNotesInput ? 'chevron-up' : 'chevron-down'} 
                    size={20} 
                    color="rgba(255, 255, 255, 0.8)" 
                  />
                  <Text style={styles.notesToggleText}>
                    {showNotesInput ? 'Hide' : 'Add'} Notes
                  </Text>
                </TouchableOpacity>
                
                {showNotesInput && (
                  <TextInput
                    style={styles.notesInput}
                    placeholder="What's on your mind? (optional)"
                    placeholderTextColor="rgba(255, 255, 255, 0.6)"
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    maxLength={500}
                  />
                )}
              </View>
            )}
            
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleSubmit}
                activeOpacity={0.8}
                disabled={selectedMood === null}
              >
                <LinearGradient
                  colors={selectedMood !== null ? ['#10B981', '#059669'] : ['#6B7280', '#4B5563']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.submitGradient}
                >
                  <Text style={styles.submitText}>Track Mood</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContainer: {
    width: SCREEN_WIDTH * 0.9,
    maxHeight: '85%',
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: 'rgba(0, 0, 0, 0.3)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  modalGradient: {
    flex: 1,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodGrid: {
    flex: 1,
    marginBottom: 16,
  },
  moodOptionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  moodOption: {
    width: (SCREEN_WIDTH * 0.9 - 48 - 24) / 5,
    aspectRatio: 0.85,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderWidth: 2.5,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    marginBottom: 8,
  },
  moodOptionSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderWidth: 2.5,
    transform: [{ scale: 1.08 }],
  },
  moodLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    fontFamily: 'System',
    marginBottom: 2,
  },
  moodValue: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'System',
  },
  selectedMoodInfo: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  selectedMoodText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    fontFamily: 'System',
  },
  notesSection: {
    marginBottom: 16,
  },
  notesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  notesToggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    marginLeft: 8,
    fontFamily: 'System',
  },
  notesInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: '#FFFFFF',
    fontFamily: 'System',
    minHeight: 80,
    textAlignVertical: 'top',
    marginTop: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  submitButton: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  submitGradient: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
});

export default MoodTracker;