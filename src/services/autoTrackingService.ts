import { Platform } from 'react-native';
import { request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import Phase1Manager from './phase1Manager';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Auto-tracking initialization service
class AutoTrackingService {
  private static instance: AutoTrackingService;
  private initialized = false;
  private permissionsRequested = false;

  static getInstance(): AutoTrackingService {
    if (!AutoTrackingService.instance) {
      AutoTrackingService.instance = new AutoTrackingService();
    }
    return AutoTrackingService.instance;
  }

  // Initialize and auto-start all tracking
  async initializeAutoTracking(): Promise<boolean> {
    if (this.initialized) return true;

    try {
      // Request all permissions first
      const permissionsGranted = await this.requestAllPermissions();
      
      // Initialize Phase 1 with auto-start enabled
      const phase1Initialized = await Phase1Manager.initialize({
        enableLocationTracking: true,
        enableActivityTracking: true,
        enablePOICategorization: true,
        dataProcessingInterval: 15, // 15 minutes for more frequent updates
        autoStart: true,
      });

      if (phase1Initialized) {
        this.initialized = true;
        return true;
      }

      return false;
    } catch (error) {
      console.error('❌ Auto-tracking initialization failed:', error);
      return false;
    }
  }

  // Request all required permissions automatically
  private async requestAllPermissions(): Promise<boolean> {
    if (this.permissionsRequested) return true;

    try {
      const permissions = [];

      // Location permissions
      if (Platform.OS === 'android') {
        permissions.push(
          PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
          PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION,
          PERMISSIONS.ANDROID.ACTIVITY_RECOGNITION
        );
      } else {
        permissions.push(
          PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
          PERMISSIONS.IOS.MOTION
        );
      }

      // Request all permissions
      const results = await Promise.all(
        permissions.map(permission => request(permission))
      );

      const allGranted = results.every(result => result === RESULTS.GRANTED);
      this.permissionsRequested = true;

      return allGranted;
    } catch (error) {
      console.error('❌ Permission request failed:', error);
      return false;
    }
  }

  // Set home location from user signup address data
  async setHomeLocationFromSignupData(addressData: {
    streetAddress: string;
    apartmentUnit?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    latitude?: number;
    longitude?: number;
  }): Promise<void> {
    try {
      let coordinates = null;

      // Use coordinates from signup if available
      if (addressData.latitude && addressData.longitude) {
        coordinates = {
          latitude: addressData.latitude,
          longitude: addressData.longitude
        };
      } else {
        // Fallback to geocoding
        const fullAddress = `${addressData.streetAddress}, ${addressData.city}, ${addressData.state} ${addressData.zipCode}, ${addressData.country}`;
        coordinates = await this.geocodeAddress(fullAddress);
      }
      
      if (coordinates) {
        await Phase1Manager.setHomeLocation(coordinates.latitude, coordinates.longitude);
        
        // Store for future use
        const fullAddress = `${addressData.streetAddress}, ${addressData.city}, ${addressData.state} ${addressData.zipCode}`;
        await AsyncStorage.setItem('user_home_address', fullAddress);
        await AsyncStorage.setItem('user_home_coordinates', JSON.stringify(coordinates));
      }
    } catch (error) {
      console.error('❌ Failed to set home location from signup data:', error);
    }
  }

  // Set home location from user address string
  async setHomeLocationFromAddress(address: string): Promise<void> {
    try {
      // Use geocoding to convert address to coordinates
      const coordinates = await this.geocodeAddress(address);
      
      if (coordinates) {
        await Phase1Manager.setHomeLocation(coordinates.latitude, coordinates.longitude);
        
        // Store for future use
        await AsyncStorage.setItem('user_home_address', address);
        await AsyncStorage.setItem('user_home_coordinates', JSON.stringify(coordinates));
      }
    } catch (error) {
      console.error('❌ Failed to set home location from address:', error);
    }
  }

  // Simple geocoding (you can enhance this with Google Geocoding API)
  private async geocodeAddress(address: string): Promise<{ latitude: number; longitude: number } | null> {
    try {
      // For now, return null - implement geocoding API call here
      // You would typically call Google Geocoding API:
      // const response = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${API_KEY}`);
      
      return null; // Placeholder
    } catch (error) {
      console.error('❌ Geocoding failed:', error);
      return null;
    }
  }

  // Get stored home location
  async getStoredHomeLocation(): Promise<{ address: string; coordinates: { latitude: number; longitude: number } } | null> {
    try {
      const address = await AsyncStorage.getItem('user_home_address');
      const coordinatesStr = await AsyncStorage.getItem('user_home_coordinates');
      
      if (address && coordinatesStr) {
        const coordinates = JSON.parse(coordinatesStr);
        return { address, coordinates };
      }
      
      return null;
    } catch (error) {
      console.error('❌ Failed to get stored home location:', error);
      return null;
    }
  }

  // Auto-start tracking on app launch
  async autoStartOnAppLaunch(): Promise<void> {
    try {
      const isFirstLaunch = await this.isFirstLaunch();
      
      if (isFirstLaunch) {
        // First launch - initialize and start
        await this.initializeAutoTracking();
        await AsyncStorage.setItem('app_first_launch_complete', 'true');
      } else {
        // Subsequent launches - always try to initialize first (safe to call multiple times)
        await this.initializeAutoTracking();
      }
    } catch (error) {
      // Fallback - try to initialize anyway
      try {
        await this.initializeAutoTracking();
      } catch (fallbackError) {
        // Silent fail - tracking is optional
      }
    }
  }

  // Check if this is the first app launch
  private async isFirstLaunch(): Promise<boolean> {
    try {
      const firstLaunchComplete = await AsyncStorage.getItem('app_first_launch_complete');
      return !firstLaunchComplete;
    } catch (error) {
      return true; // Assume first launch if error
    }
  }

  // Check if auto-tracking is enabled
  isAutoTrackingEnabled(): boolean {
    return this.initialized;
  }

  // Get current tracking status
  async getTrackingStatus(): Promise<{
    autoTracking: boolean;
    permissions: boolean;
    phase1Active: boolean;
  }> {
    try {
      const phase1Status = await Phase1Manager.getStatus();
      
      return {
        autoTracking: this.initialized,
        permissions: phase1Status.permissions.location && phase1Status.permissions.activity,
        phase1Active: phase1Status.tracking,
      };
    } catch (error) {
      return {
        autoTracking: false,
        permissions: false,
        phase1Active: false,
      };
    }
  }
}

export default AutoTrackingService.getInstance();