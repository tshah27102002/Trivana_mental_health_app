import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NETWORK_IPS, testConnectivity } from '../config/networkDetection';

const NETWORK_STORAGE_KEY = 'selectedNetwork';

interface NetworkSwitcherProps {
  onNetworkChange?: (network: string) => void;
}

export const NetworkSwitcher: React.FC<NetworkSwitcherProps> = ({ onNetworkChange }) => {
  const [selectedNetwork, setSelectedNetwork] = useState<string>('LIBRARY');
  const [connectivity, setConnectivity] = useState<{[key: string]: boolean}>({});
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    loadSavedNetwork();
    testAllNetworks();
  }, []);

  const loadSavedNetwork = async () => {
    try {
      const saved = await AsyncStorage.getItem(NETWORK_STORAGE_KEY);
      if (saved) {
        setSelectedNetwork(saved);
      }
    } catch (error) {
      console.warn('Failed to load saved network:', error);
    }
  };

  const saveNetwork = async (network: string) => {
    try {
      await AsyncStorage.setItem(NETWORK_STORAGE_KEY, network);
    } catch (error) {
      console.warn('Failed to save network:', error);
    }
  };

  const testAllNetworks = async () => {
    setTesting(true);
    const results: {[key: string]: boolean} = {};
    
    for (const [name, ip] of Object.entries(NETWORK_IPS)) {
      if (ip !== 'localhost') {
        results[name] = await testConnectivity(ip);
      }
    }
    
    setConnectivity(results);
    setTesting(false);
  };

  const handleNetworkSelect = async (network: string) => {
    setSelectedNetwork(network);
    await saveNetwork(network);
    onNetworkChange?.(network);
    
    // Test the selected network
    const ip = NETWORK_IPS[network as keyof typeof NETWORK_IPS];
    const isWorking = await testConnectivity(ip);
    
    if (isWorking) {
      Alert.alert(
        'Network Selected',
        `Successfully connected to ${network} network (${ip})`,
        [{ text: 'OK' }]
      );
    } else {
      Alert.alert(
        'Connection Failed',
        `Cannot connect to ${network} network (${ip}). The server might not be running on this network.`,
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Network Selection</Text>
      <Text style={styles.subtitle}>Choose your current location:</Text>
      
      {Object.entries(NETWORK_IPS).map(([name, ip]) => {
        if (ip === 'localhost') return null;
        
        const isSelected = selectedNetwork === name;
        const isConnected = connectivity[name];
        
        return (
          <TouchableOpacity
            key={name}
            style={[
              styles.networkButton,
              isSelected && styles.selectedButton,
              isConnected && styles.connectedButton
            ]}
            onPress={() => handleNetworkSelect(name)}
          >
            <View style={styles.networkInfo}>
              <Text style={[styles.networkName, isSelected && styles.selectedText]}>
                {name} {isSelected ? '✓' : ''}
              </Text>
              <Text style={[styles.networkIP, isSelected && styles.selectedText]}>
                {ip}
              </Text>
            </View>
            <View style={[
              styles.statusIndicator,
              isConnected ? styles.connectedIndicator : styles.disconnectedIndicator
            ]} />
          </TouchableOpacity>
        );
      })}
      
      <TouchableOpacity
        style={styles.refreshButton}
        onPress={testAllNetworks}
        disabled={testing}
      >
        <Text style={styles.refreshText}>
          {testing ? 'Testing...' : 'Refresh Connectivity'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    margin: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  networkButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: 6,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  selectedButton: {
    borderColor: '#007AFF',
    backgroundColor: '#E3F2FD',
  },
  connectedButton: {
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  networkInfo: {
    flex: 1,
  },
  networkName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  networkIP: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  selectedText: {
    color: '#007AFF',
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: 8,
  },
  connectedIndicator: {
    backgroundColor: '#4CAF50',
  },
  disconnectedIndicator: {
    backgroundColor: '#F44336',
  },
  refreshButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 8,
  },
  refreshText: {
    color: '#fff',
    fontWeight: '600',
  },
});

export default NetworkSwitcher;