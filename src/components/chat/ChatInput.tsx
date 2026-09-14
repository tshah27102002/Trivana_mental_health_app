import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';


interface ChatInputProps {
  onSendMessage: (message: string) => void;
  onVoiceRecord?: () => void;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
  showCharacterCount?: boolean;
  isVoiceRecording?: boolean;
  hasVoicePermission?: boolean;
}

const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  onVoiceRecord,
  disabled = false,
  placeholder = "Type a message to Vana...",
  maxLength = 500,
  showCharacterCount = true,
  isVoiceRecording = false,
  hasVoicePermission = false,
}) => {
  const [inputText, setInputText] = useState('');
  const [inputHeight, setInputHeight] = useState(40);
  const [isFocused, setIsFocused] = useState(false);

  const inputRef = useRef<TextInput>(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const borderAnim = useRef(new Animated.Value(0)).current;
  const sendButtonScale = useRef(new Animated.Value(0.8)).current;

  const hasText = inputText.trim().length > 0;
  const isNearLimit = inputText.length > maxLength * 0.8;
  const characterCount = inputText.length;

  useEffect(() => {
    // Border animation on focus
    Animated.timing(borderAnim, {
      toValue: isFocused ? 1 : 0,
      duration: 200,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [isFocused, borderAnim]);

  useEffect(() => {
    // Send button scale animation
    Animated.spring(sendButtonScale, {
      toValue: hasText ? 1 : 0.8,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();
  }, [hasText, sendButtonScale]);

  const handleSend = () => {
    if (!hasText || disabled) return;

    // Animate button press
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    onSendMessage(inputText.trim());
    setInputText('');
    setInputHeight(40);
  };

  const handleContentSizeChange = (event: any) => {
    const newHeight = Math.min(Math.max(event.nativeEvent.contentSize.height, 40), 120);
    setInputHeight(newHeight);
  };

  const handleTextChange = (text: string) => {
    if (text.length <= maxLength) {
      setInputText(text);
    } else {
      // Provide haptic feedback when hitting limit
      Alert.alert(
        'Character Limit',
        `Messages are limited to ${maxLength} characters. Please shorten your message.`
      );
    }
  };

  const getBorderColor = () => {
    return borderAnim.interpolate({
      inputRange: [0, 1],
      outputRange: ['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.4)'],
    });
  };

  const getBackgroundOpacity = () => {
    return borderAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.15, 0.25],
    });
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.keyboardContainer}
    >
      <View style={styles.container}>
        {/* Character count */}
        {showCharacterCount && characterCount > 0 && (
          <View style={styles.characterCountContainer}>
            <Text style={[
              styles.characterCount,
              isNearLimit && styles.characterCountWarning
            ]}>
              {characterCount}/{maxLength}
            </Text>
          </View>
        )}

        {/* Input container */}
        <Animated.View
          style={[
            styles.inputContainer,
            {
              borderColor: getBorderColor(),
              backgroundColor: getBackgroundOpacity().interpolate({
                inputRange: [0, 1],
                outputRange: ['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.25)'],
              }),
            },
          ]}
        >
          <View style={styles.inputWrapper}>
            {/* Text input */}
            <TextInput
              ref={inputRef}
              style={[
                styles.textInput,
                { height: Math.max(40, inputHeight) },
                disabled && styles.textInputDisabled,
              ]}
              placeholder={placeholder}
              placeholderTextColor="rgba(255, 255, 255, 0.6)"
              value={inputText}
              onChangeText={handleTextChange}
              onContentSizeChange={handleContentSizeChange}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              multiline
              textAlignVertical="center"
              editable={!disabled}
              returnKeyType="default"
              blurOnSubmit={false}
              maxLength={maxLength}
            />

            {/* Voice button (only show when no text and voice recording is available) */}
            {!hasText && onVoiceRecord && (
              <Animated.View
                style={[
                  styles.voiceButtonContainer,
                  {
                    transform: [{ scale: scaleAnim }],
                  },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.voiceButton,
                    isVoiceRecording ? styles.voiceButtonRecording : styles.voiceButtonInactive,
                  ]}
                  onPress={onVoiceRecord}
                  disabled={disabled}
                  activeOpacity={0.8}
                >
                  {isVoiceRecording ? (
                    <LinearGradient
                      colors={['#EF4444', '#DC2626']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.voiceButtonGradient}
                    >
                      <Icon name="stop" size={18} color="#FFFFFF" />
                    </LinearGradient>
                  ) : hasVoicePermission ? (
                    <LinearGradient
                      colors={['#10B981', '#059669']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.voiceButtonGradient}
                    >
                      <Icon name="mic" size={18} color="#FFFFFF" />
                    </LinearGradient>
                  ) : (
                    <Icon name="mic-outline" size={18} color="rgba(255, 255, 255, 0.5)" />
                  )}
                </TouchableOpacity>
              </Animated.View>
            )}

            {/* Send button */}
            <Animated.View
              style={[
                styles.sendButtonContainer,
                {
                  transform: [
                    { scale: scaleAnim },
                    { scale: sendButtonScale },
                  ],
                },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  hasText ? styles.sendButtonActive : styles.sendButtonInactive,
                ]}
                onPress={handleSend}
                disabled={!hasText || disabled}
                activeOpacity={0.8}
              >
                {hasText ? (
                  <LinearGradient
                    colors={['#6366F1', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.sendButtonGradient}
                  >
                    <Icon name="send" size={18} color="#FFFFFF" />
                  </LinearGradient>
                ) : (
                  <Icon name="send" size={18} color="rgba(255, 255, 255, 0.5)" />
                )}
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Animated.View>

        {/* Input status */}
        {disabled && (
          <View style={styles.statusContainer}>
            <Icon name="time-outline" size={12} color="rgba(255, 255, 255, 0.6)" />
            <Text style={styles.statusText}>Vana is responding...</Text>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardContainer: {
    backgroundColor: 'transparent',
  },
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 34 : 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  characterCountContainer: {
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  characterCount: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
    fontWeight: '500',
    fontFamily: 'System',
  },
  characterCountWarning: {
    color: '#F59E0B',
  },
  inputContainer: {
    borderRadius: 25,
    borderWidth: 1.5,
    overflow: 'hidden',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 8,
    paddingVertical: 8,
    minHeight: 50,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: 'System',
    minHeight: 40,
    maxHeight: 120,
  },
  textInputDisabled: {
    opacity: 0.6,
  },
  sendButtonContainer: {
    marginLeft: 8,
    marginBottom: 2,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sendButtonActive: {
    shadowColor: 'rgba(99, 102, 241, 0.4)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  sendButtonInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  sendButtonGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceButtonContainer: {
    marginRight: 8,
  },
  voiceButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  voiceButtonInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  voiceButtonRecording: {
    backgroundColor: 'transparent',
  },
  voiceButtonGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  statusText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
    marginLeft: 4,
    fontWeight: '500',
    fontFamily: 'System',
  },
});

export default ChatInput;