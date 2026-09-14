import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  AppState,
} from 'react-native';
import { request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import Geolocation from '@react-native-community/geolocation';

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
  address?: string;
}

interface LocationTrackingScreenProps {
  userId: string;
}

const LocationTrackingScreen: React.FC<LocationTrackingScreenProps> = ({ userId }) => {
  const [currentLocation, setCurrentLocation] = useState<LocationData | null>(null);
  const [locationHistory, setLocationHistory] = useState<LocationData[]>([]);
  const [locationPermissionGranted, setLocationPermissionGranted] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [totalDistance, setTotalDistance] = useState(0);
  const [placesVisited, setPlacesVisited] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout>();
  const watchId = useRef<number>();

  useEffect(() => {
    initializeTracking();
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (watchId.current) {
        Geolocation.clearWatch(watchId.current);
      }
    };
  }, [userId]);

  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active') {
        setTimeout(() => {
          checkLocationPermission();
        }, 1000);
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, []);

  const initializeTracking = async () => {
    try {
      await checkLocationPermission();
      startLocationTracking();
    } catch (error) {
      console.error('Failed to initialize location tracking:', error);
    }
  };

  const checkLocationPermission = async () => {
    try {
      let permission;
      if (Platform.OS === 'android') {
        permission = PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
      } else {
        permission = PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;
      }

      const result = await request(permission);
      const granted = result === RESULTS.GRANTED;
      setLocationPermissionGranted(granted);

      if (granted) {
        getCurrentLocation();
      }
    } catch (error) {
      console.error('Permission check failed:', error);
    }
  };

  const getCurrentLocation = () => {
    if (!locationPermissionGranted) return;

    Geolocation.getCurrentPosition(
      (position) => {
        const locationData: LocationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: Date.now(),
        };
        setCurrentLocation(locationData);
        addLocationToHistory(locationData);
      },
      (error) => {
        console.error('Failed to get location:', error);
      },
      {
        enableHighAccuracy: false,
        timeout: 15000,
        maximumAge: 10000,
      }
    );
  };

  const startLocationTracking = () => {
    if (!locationPermissionGranted || isTracking) return;

    try {
      // Watch position for real-time updates
      watchId.current = Geolocation.watchPosition(
        (position) => {
          const locationData: LocationData = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: Date.now(),
          };
          setCurrentLocation(locationData);
          addLocationToHistory(locationData);
        },
        (error) => {
          console.error('Location watch error:', error);
        },
        {
          enableHighAccuracy: false,
          timeout: 20000,
          maximumAge: 60000,
          distanceFilter: 50, // Update every 50 meters
        }
      );

      setIsTracking(true);

      // Periodic location updates every 5 minutes
      intervalRef.current = setInterval(() => {
        getCurrentLocation();
      }, 300000);

    } catch (error) {
      console.error('Failed to start location tracking:', error);
    }
  };

  const addLocationToHistory = (location: LocationData) => {
    setLocationHistory(prev => {
      const newHistory = [location, ...prev.slice(0, 49)]; // Keep last 50 locations
      
      // Calculate distance if we have previous location
      if (prev.length > 0) {
        const distance = calculateDistance(location, prev[0]);
        setTotalDistance(prevTotal => prevTotal + distance);
      }
      
      // Update places visited (simple clustering by distance)
      const nearbyThreshold = 100; // 100 meters
      const isNewPlace = prev.length === 0 || !prev.some(prevLocation => 
        calculateDistance(location, prevLocation) < nearbyThreshold
      );
      
      if (isNewPlace) {
        setPlacesVisited(prev => prev + 1);
      }
      
      return newHistory;
    });
  };

  const calculateDistance = (loc1: LocationData, loc2: LocationData): number => {
    const R = 6371000; // Earth's radius in meters
    const dLat = toRadians(loc2.latitude - loc1.latitude);
    const dLon = toRadians(loc2.longitude - loc1.longitude);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(toRadians(loc1.latitude)) * Math.cos(toRadians(loc2.latitude)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const toRadians = (degrees: number): number => {
    return degrees * (Math.PI / 180);
  };

  const formatDistance = (meters: number): string => {
    if (meters < 1000) {
      return `${Math.round(meters)}m`;
    } else {
      return `${(meters / 1000).toFixed(1)}km`;
    }
  };

  const formatCoordinate = (coord: number): string => {
    return coord.toFixed(6);
  };

  const getAccuracyColor = (accuracy: number): string => {
    if (accuracy <= 10) return '#4CAF50'; // Green for high accuracy
    if (accuracy <= 50) return '#FF9800'; // Orange for medium accuracy
    return '#F44336'; // Red for low accuracy
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>📍 Location Tracking</Text>
        <Text style={styles.subtitle}>Automatic location monitoring</Text>
      </View>

      {/* Status Section */}
      <View style={styles.statusSection}>
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>📊 Tracking Status</Text>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Location Tracking:</Text>
            <Text style={[styles.statusValue, { color: isTracking ? '#4CAF50' : '#FF5722' }]}>
              {isTracking ? '🟢 Active' : '🔴 Inactive'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Permissions:</Text>
            <Text style={[styles.statusValue, { color: locationPermissionGranted ? '#4CAF50' : '#FF9800' }]}>
              {locationPermissionGranted ? '✅ Granted' : '⚠️ Limited'}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>Platform:</Text>
            <Text style={styles.statusValue}>{Platform.OS === 'android' ? '🤖 Android' : '🍎 iOS'}</Text>
          </View>
        </View>
      </View>

      {/* Current Location */}
      {currentLocation && (
        <View style={styles.currentLocationSection}>
          <Text style={styles.sectionTitle}>📍 Current Location</Text>
          <View style={styles.locationCard}>
            <View style={styles.coordinateRow}>
              <Text style={styles.coordinateLabel}>Latitude:</Text>
              <Text style={styles.coordinateValue}>{formatCoordinate(currentLocation.latitude)}</Text>
            </View>
            <View style={styles.coordinateRow}>
              <Text style={styles.coordinateLabel}>Longitude:</Text>
              <Text style={styles.coordinateValue}>{formatCoordinate(currentLocation.longitude)}</Text>
            </View>
            <View style={styles.coordinateRow}>
              <Text style={styles.coordinateLabel}>Accuracy:</Text>
              <Text style={[styles.coordinateValue, { color: getAccuracyColor(currentLocation.accuracy) }]}>
                ±{Math.round(currentLocation.accuracy)}m
              </Text>
            </View>
            <View style={styles.coordinateRow}>
              <Text style={styles.coordinateLabel}>Last Update:</Text>
              <Text style={styles.coordinateValue}>
                {new Date(currentLocation.timestamp).toLocaleTimeString()}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Statistics */}
      <View style={styles.statsSection}>
        <Text style={styles.sectionTitle}>📊 Today's Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{locationHistory.length}</Text>
            <Text style={styles.statLabel}>Location Updates</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{placesVisited}</Text>
            <Text style={styles.statLabel}>Places Visited</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{formatDistance(totalDistance)}</Text>
            <Text style={styles.statLabel}>Distance Traveled</Text>
          </View>
        </View>
      </View>

      {/* Recent Locations */}
      {locationHistory.length > 0 && (
        <View style={styles.historySection}>
          <Text style={styles.sectionTitle}>🕐 Recent Locations</Text>
          <View style={styles.historyList}>
            {locationHistory.slice(0, 5).map((location, index) => (
              <View key={index} style={styles.historyItem}>
                <View style={styles.historyHeader}>
                  <Text style={styles.historyTime}>
                    {new Date(location.timestamp).toLocaleTimeString()}
                  </Text>
                  <Text style={[styles.historyAccuracy, { color: getAccuracyColor(location.accuracy) }]}>
                    ±{Math.round(location.accuracy)}m
                  </Text>
                </View>
                <Text style={styles.historyCoords}>
                  {formatCoordinate(location.latitude)}, {formatCoordinate(location.longitude)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Info Section */}
      <View style={styles.infoSection}>
        <Text style={styles.infoTitle}>ℹ️ About Location Tracking</Text>
        <Text style={styles.infoText}>
          Location tracking automatically monitors your position to understand movement patterns and visited places. 
          Data is stored locally on your device and updated in real-time with minimal battery impact.
        </Text>
        {!locationPermissionGranted && (
          <Text style={styles.warningText}>
            ⚠️ Location permissions required: Grant location access in Settings to enable automatic tracking.
          </Text>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#4CAF50',
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  statusSection: {
    padding: 15,
  },
  statusCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  statusLabel: {
    fontSize: 16,
    color: '#666',
  },
  statusValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  currentLocationSection: {
    padding: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  locationCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  coordinateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  coordinateLabel: {
    fontSize: 16,
    color: '#666',
  },
  coordinateValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    fontFamily: 'monospace',
  },
  statsSection: {
    padding: 15,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 3,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4CAF50',
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  historySection: {
    padding: 15,
  },
  historyList: {
    backgroundColor: 'white',
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  historyItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  historyTime: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  historyAccuracy: {
    fontSize: 12,
    fontWeight: '600',
  },
  historyCoords: {
    fontSize: 13,
    color: '#666',
    fontFamily: 'monospace',
  },
  infoSection: {
    padding: 15,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 10,
  },
  warningText: {
    fontSize: 14,
    color: '#FF9800',
    lineHeight: 20,
    fontStyle: 'italic',
  },
});

export default LocationTrackingScreen;