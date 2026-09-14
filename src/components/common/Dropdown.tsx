import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Modal, 
  FlatList, 
  ViewStyle, 
  TextStyle 
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { BorderRadius } from '../../theme';

interface DropdownOption {
  label: string;
  value: string;
}

interface DropdownProps {
  label?: string;
  placeholder?: string;
  options: DropdownOption[];
  value: string;
  onSelect: (value: string) => void;
  error?: string;
  style?: ViewStyle;
  required?: boolean;
  leftIcon?: string;
}

const Dropdown: React.FC<DropdownProps> = ({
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
  const [isOpen, setIsOpen] = useState(false);
  

  const selectedOption = options.find(option => option.value === value);
  
  const getBorderColor = () => {
    if (error) return theme.colors.error;
    return 'rgba(255, 255, 255, 0.2)';
  };

  const handleSelect = (selectedValue: string) => {
    onSelect(selectedValue);
    setIsOpen(false);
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
        onPress={() => setIsOpen(true)}
        activeOpacity={0.8}
        hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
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
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={20}
          color="rgba(255, 255, 255, 0.6)"
        />
      </TouchableOpacity>
      
      {error && (
        <Text style={[styles.errorText, { color: theme.colors.error }]}>
          {error}
        </Text>
      )}

      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
        statusBarTranslucent
        supportedOrientations={['portrait']}
        hardwareAccelerated
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsOpen(false)}
        >
          <TouchableOpacity
            style={styles.modalContent}
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{label || 'Select Option'}</Text>
              <TouchableOpacity onPress={() => setIsOpen(false)}>
                <Icon name="close" size={24} color="#6366F1" />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={options}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.option,
                    item.value === value && styles.selectedOption
                  ]}
                  onPress={() => handleSelect(item.value)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      item.value === value && styles.selectedOptionText
                    ]}
                  >
                    {item.label}
                  </Text>
                  {item.value === value && (
                    <Icon name="checkmark" size={20} color="#6366F1" />
                  )}
                </TouchableOpacity>
              )}
              style={styles.optionsList}
              showsVerticalScrollIndicator={false}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalContent: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    backdropFilter: 'blur(20px)',
    borderRadius: BorderRadius['2xl'],
    width: '100%',
    maxHeight: '75%',
    shadowColor: 'rgba(0, 0, 0, 0.25)',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.4,
    shadowRadius: 30,
    elevation: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(99, 102, 241, 0.1)',
    backgroundColor: 'rgba(99, 102, 241, 0.05)',
    borderTopLeftRadius: BorderRadius['2xl'],
    borderTopRightRadius: BorderRadius['2xl'],
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#6366F1',
    fontFamily: 'System',
    letterSpacing: 0.2,
  },
  optionsList: {
    maxHeight: 350,
  },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(0, 0, 0, 0.08)',
  },
  selectedOption: {
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
  },
  optionText: {
    fontSize: 16,
    color: '#374151',
    fontFamily: 'System',
    fontWeight: '500',
  },
  selectedOptionText: {
    color: '#6366F1',
    fontWeight: '600',
  },
});

export default Dropdown;