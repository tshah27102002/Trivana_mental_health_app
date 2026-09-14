import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Alert,
  ViewStyle
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { BorderRadius } from '../../theme';

interface TestDropdownProps {
  label?: string;
  placeholder?: string;
  options: Array<{label: string; value: string}>;
  value: string;
  onSelect: (value: string) => void;
  error?: string;
  style?: ViewStyle;
  required?: boolean;
  leftIcon?: string;
}

const TestDropdown: React.FC<TestDropdownProps> = ({
  label,
  placeholder = 'Select an option',
  options,
  value,
  onSelect,
  error,
  style,
  required = false,
  leftIcon,
}) => {
  const { theme } = useTheme();
  const selectedOption = options.find(option => option.value === value);
  
  const getBorderColor = () => {
    if (error) return theme.colors.error;
    return 'rgba(255, 255, 255, 0.3)';
  };
  
  const handlePress = () => {
    console.log('TEST DROPDOWN PRESSED!');
    Alert.alert(
      label || 'Select Option',
      'Choose an option:',
      [
        { text: 'Cancel', style: 'cancel' },
        ...options.map(option => ({
          text: option.label,
          onPress: () => {
            console.log('Option selected:', option.value);
            onSelect(option.value);
          }
        }))
      ]
    );
  };

  return (
    <View style={[styles.container, style]}>
      {label && (
        <Text style={[styles.label, { color: 'rgba(255, 255, 255, 0.9)' }]}>
          {label}
          {required && <Text style={{ color: theme.colors.error }}> *</Text>}
        </Text>
      )}
      
      <TouchableOpacity
        style={[
          styles.dropdown,
          {
            borderColor: getBorderColor(),
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
          }
        ]}
        onPress={handlePress}
        activeOpacity={0.8}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        {leftIcon && (
          <Icon
            name={leftIcon}
            size={20}
            color="rgba(255, 255, 255, 0.6)"
            style={styles.leftIcon}
          />
        )}
        
        <Text
          style={[
            styles.dropdownText,
            {
              color: selectedOption ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.6)',
            }
          ]}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        
        <Icon
          name="chevron-down"
          size={20}
          color="rgba(255, 255, 255, 0.6)"
        />
      </TouchableOpacity>
      
      {error && (
        <Text style={[styles.errorText, { color: theme.colors.error }]}>
          {error}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    fontFamily: 'System',
    letterSpacing: 0.2,
  },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderRadius: BorderRadius.xl,
    minHeight: 56,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  leftIcon: {
    marginRight: 12,
  },
  dropdownText: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'System',
    fontWeight: '500',
  },
  errorText: {
    fontSize: 13,
    marginTop: 6,
    marginLeft: 4,
    fontFamily: 'System',
    fontWeight: '500',
  },
});

export default TestDropdown;