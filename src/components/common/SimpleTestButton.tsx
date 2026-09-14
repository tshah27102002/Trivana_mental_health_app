import React from 'react';
import { TouchableOpacity, Text, StyleSheet, Alert } from 'react-native';

interface SimpleTestButtonProps {
  label: string;
}

const SimpleTestButton: React.FC<SimpleTestButtonProps> = ({ label }) => {
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={() => {
        console.log('=== SIMPLE BUTTON PRESSED ===');
        console.log('Label:', label);
        Alert.alert('Touch Test', `Button "${label}" was pressed successfully!`);
      }}
      activeOpacity={0.7}
    >
      <Text style={styles.text}>🔴 TEST: {label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    backgroundColor: 'red',
    padding: 15,
    margin: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  text: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default SimpleTestButton;