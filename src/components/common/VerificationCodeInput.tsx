import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  Text,
  Dimensions,
  Platform,
  Keyboard,
  Vibration,
  TouchableWithoutFeedback,
} from 'react-native';
import { useTheme } from '../../contexts';

interface VerificationCodeInputProps {
  length?: number;
  onComplete: (code: string) => void;
  onChangeCode?: (code: string) => void;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
  clearInputs?: boolean;
  onClearInputs?: () => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const VerificationCodeInput: React.FC<VerificationCodeInputProps> = ({
  length = 6,
  onComplete,
  onChangeCode,
  error,
  disabled = false,
  autoFocus = true,
  placeholder = '•',
  clearInputs = false,
  onClearInputs,
}) => {
  const { theme } = useTheme();
  const [code, setCode] = useState<string[]>(new Array(length).fill(''));
  const [focusedIndex, setFocusedIndex] = useState<number>(autoFocus ? 0 : -1);
  const inputRefs = useRef<(TextInput | null)[]>(new Array(length).fill(null));
  const lastActionRef = useRef<'input' | 'backspace' | null>(null);

  // Calculate box size based on screen width with more padding for smaller screens
  const boxSize = Math.min((SCREEN_WIDTH - 100) / length - 10, 56);

  // Clear inputs when clearInputs prop changes
  useEffect(() => {
    if (clearInputs) {
      handleClearAll();
      onClearInputs?.();
    }
  }, [clearInputs]);

  // Auto-focus first input on mount
  useEffect(() => {
    if (autoFocus && !disabled) {
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 100);
    }
  }, [autoFocus, disabled]);

  const handleClearAll = () => {
    const newCode = new Array(length).fill('');
    setCode(newCode);
    setFocusedIndex(0);
    lastActionRef.current = null;
    onChangeCode?.('');
    
    // Focus first input after clearing
    setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 50);
  };

  const handleChangeText = (text: string, index: number) => {
    // Only allow numeric input
    const numericText = text.replace(/[^0-9]/g, '');
    
    if (numericText.length > 1) {
      // Handle paste or multiple character input
      handlePasteInput(numericText, index);
      return;
    }

    const newCode = [...code];
    const previousValue = code[index];
    
    // Handle deletion (when text becomes empty)
    if (numericText === '' && previousValue !== '') {
      newCode[index] = '';
      setCode(newCode);
      onChangeCode?.(newCode.join(''));
      lastActionRef.current = 'backspace';
      
      // Add haptic feedback for deletion
      if (Platform.OS === 'ios') {
        Vibration.vibrate(50);
      }
      
      // Don't move focus on deletion via text change
      return;
    }
    
    // Handle new input
    if (numericText !== '') {
      newCode[index] = numericText;
      setCode(newCode);

      const currentCode = newCode.join('');
      onChangeCode?.(currentCode);
      lastActionRef.current = 'input';

      // Add haptic feedback for input
      if (Platform.OS === 'ios') {
        Vibration.vibrate(30);
      }

      // Move to next input if there's a digit and it's not the last input
      if (index < length - 1) {
        const nextIndex = index + 1;
        setFocusedIndex(nextIndex);
        inputRefs.current[nextIndex]?.focus();
      } else {
        // If it's the last input, keep focus but check completion
        setFocusedIndex(index);
      }

      // Check if code is complete
      if (currentCode.length === length && !currentCode.includes('')) {
        // Add stronger vibration feedback on completion
        if (Platform.OS === 'ios') {
          Vibration.vibrate([0, 100, 50, 100]);
        } else {
          Vibration.vibrate(100);
        }
        
        // Dismiss keyboard and trigger completion
        Keyboard.dismiss();
        setTimeout(() => {
          onComplete(currentCode);
        }, 150);
      }
    }
  };

  const handlePasteInput = (pastedText: string, startIndex: number) => {
    const numericText = pastedText.replace(/[^0-9]/g, '');
    const newCode = [...code];
    
    // Fill inputs starting from the current index
    for (let i = 0; i < Math.min(numericText.length, length - startIndex); i++) {
      newCode[startIndex + i] = numericText[i];
    }
    
    setCode(newCode);
    const currentCode = newCode.join('');
    onChangeCode?.(currentCode);

    // Focus appropriate input after pasting
    const lastFilledIndex = Math.min(startIndex + numericText.length - 1, length - 1);
    const nextFocusIndex = lastFilledIndex < length - 1 ? lastFilledIndex + 1 : lastFilledIndex;
    
    setFocusedIndex(nextFocusIndex);
    setTimeout(() => {
      inputRefs.current[nextFocusIndex]?.focus();
    }, 50);

    // Check completion
    if (currentCode.length === length && !currentCode.includes('')) {
      if (Platform.OS === 'ios') {
        Vibration.vibrate(100);
      }
      Keyboard.dismiss();
      setTimeout(() => {
        onComplete(currentCode);
      }, 150);
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    const { key } = e.nativeEvent;
    
    if (key === 'Backspace') {
      e.preventDefault(); // Prevent default backspace behavior
      
      const newCode = [...code];
      
      if (code[index]) {
        // First backspace: Clear current input and stay on same box
        newCode[index] = '';
        setCode(newCode);
        onChangeCode?.(newCode.join(''));
        lastActionRef.current = 'backspace';
        
        // Add haptic feedback
        if (Platform.OS === 'ios') {
          Vibration.vibrate(50);
        }
      } else {
        // Second backspace on empty box: Move to previous input
        if (index > 0) {
          const prevIndex = index - 1;
          
          // If previous box has content, clear it and move there
          if (code[prevIndex]) {
            newCode[prevIndex] = '';
            setCode(newCode);
            onChangeCode?.(newCode.join(''));
          }
          
          setFocusedIndex(prevIndex);
          lastActionRef.current = 'backspace';
          
          // Add haptic feedback
          if (Platform.OS === 'ios') {
            Vibration.vibrate(50);
          }
          
          setTimeout(() => {
            inputRefs.current[prevIndex]?.focus();
          }, 50);
        }
      }
    }
  };

  const handleFocus = (index: number) => {
    setFocusedIndex(index);
    
    // Select all text in the input when focused (for easier editing)
    setTimeout(() => {
      inputRefs.current[index]?.setSelection(0, 1);
    }, 50);
  };

  const handleBlur = () => {
    setFocusedIndex(-1);
  };

  const getBoxStyle = (index: number) => {
    const isFocused = focusedIndex === index;
    const hasValue = code[index] !== '';
    const hasError = Boolean(error);
    
    let borderColor = 'rgba(255, 255, 255, 0.3)';
    let backgroundColor = 'rgba(255, 255, 255, 0.1)';
    let shadowColor = 'transparent';
    
    if (hasError) {
      borderColor = '#ef4444';
      backgroundColor = 'rgba(239, 68, 68, 0.1)';
    } else if (isFocused) {
      borderColor = '#ffffff';
      backgroundColor = 'rgba(255, 255, 255, 0.15)';
      shadowColor = 'rgba(255, 255, 255, 0.3)';
    } else if (hasValue) {
      borderColor = 'rgba(255, 255, 255, 0.6)';
      backgroundColor = 'rgba(255, 255, 255, 0.12)';
    }

    return {
      ...styles.inputBox,
      width: boxSize,
      height: boxSize,
      borderColor,
      backgroundColor,
      shadowColor,
      shadowOffset: isFocused ? { width: 0, height: 0 } : { width: 0, height: 2 },
      shadowOpacity: isFocused ? 0.5 : 0.1,
      shadowRadius: isFocused ? 10 : 4,
      elevation: isFocused ? 8 : 2,
      transform: [{ scale: isFocused ? 1.05 : 1 }],
    };
  };

  const getTextStyle = (index: number) => {
    const hasValue = code[index] !== '';
    const hasError = Boolean(error);

    return {
      ...styles.inputText,
      fontSize: Math.min(boxSize * 0.45, 24),
      lineHeight: Math.min(boxSize * 0.6, 32),
      color: hasError ? '#ef4444' : hasValue ? '#ffffff' : 'rgba(255, 255, 255, 0.6)',
      fontWeight: hasValue ? '700' : '500',
    };
  };

  return (
    <View style={styles.container}>
      <View style={styles.inputContainer}>
        {Array.from({ length }, (_, index) => (
          <TouchableWithoutFeedback
            key={index}
            onPress={() => {
              if (!disabled) {
                inputRefs.current[index]?.focus();
              }
            }}
          >
            <View style={getBoxStyle(index)}>
              <TextInput
                ref={(ref) => (inputRefs.current[index] = ref)}
                style={getTextStyle(index)}
                value={code[index]}
                onChangeText={(text) => handleChangeText(text, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                onFocus={() => handleFocus(index)}
                onBlur={handleBlur}
                keyboardType="numeric"
                maxLength={1}
                selectTextOnFocus
                editable={!disabled}
                placeholder={code[index] === '' ? placeholder : ''}
                placeholderTextColor="rgba(255, 255, 255, 0.4)"
                textAlign="center"
                textAlignVertical="center"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                contextMenuHidden={true}
                blurOnSubmit={false}
                returnKeyType="default"
                numberOfLines={1}
                underlineColorAndroid="transparent"
                // Accessibility
                accessible={true}
                accessibilityLabel={`Verification code digit ${index + 1} of ${length}`}
                accessibilityHint={`Enter digit ${index + 1} of your ${length}-digit verification code`}
                accessibilityRole="none"
              />
            </View>
          </TouchableWithoutFeedback>
        ))}
      </View>
      
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      
      <View style={styles.hintContainer}>
        <Text style={styles.hintText}>
          Enter the {length}-digit code sent to your email
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    flexWrap: 'nowrap',
    maxWidth: SCREEN_WIDTH - 40,
  },
  inputBox: {
    borderWidth: 2,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 1,
    minWidth: 40,
    overflow: 'hidden',
  },
  inputText: {
    textAlign: 'center',
    textAlignVertical: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    letterSpacing: 0,
    includeFontPadding: false,
    padding: 0,
    margin: 0,
    width: '100%',
    height: '100%',
  },
  errorContainer: {
    marginTop: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    fontFamily: 'System',
  },
  hintContainer: {
    marginTop: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  hintText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
    fontFamily: 'System',
  },
});

export default VerificationCodeInput;