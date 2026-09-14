import { Platform, PermissionsAndroid } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

export interface LocationMetrics {
  totalDistanceToday: number; // in meters
  averageSpeed: number; // km/h
  timeAtHome: number; // in minutes
  timeAtWork: number; // in minutes
  timeAtSocial: number; // in minutes
  placesVisited: number;
  movingTime: number; // in minutes
  stationaryTime: number; // in minutes
}

export interface PlaceClassification {
  id: string;
  name: string;
  type: 'home' | 'work' | 'social' | 'gym' | 'shop' | 'transport' | 'other';
  latitude: number;
  longitude: number;
  radius: number; // in meters
  timeSpent: number; // total time in minutes
  visitCount: number;
  lastVisit?: Date;
}

export interface LocationPermissions {
  fine: boolean;
  coarse: boolean;
  background: boolean;
  canRequest: boolean;
}

export interface ActivityState {
  activity: 'still' | 'on_foot' | 'walking' | 'running' | 'on_bicycle' | 'in_vehicle' | 'unknown';
  confidence: number;
  timestamp: Date;
}

export interface LocationPoint {
  latitude: number;
  longitude: number;
  timestamp: number;
  accuracy?: number;
  speed?: number;
}

class SimpleLocationTrackingService {
  private static instance: SimpleLocationTrackingService;
  private isInitialized = false;
  private isTracking = false;
  private watchId: number | null = null;
  private currentActivity: ActivityState | null = null;
  private places: PlaceClassification[] = [];
  private todayLocations: LocationPoint[] = [];
  private lastLocation: LocationPoint | null = null;

  private constructor() {}

  public static getInstance(): SimpleLocationTrackingService {
    if (!SimpleLocationTrackingService.instance) {
      SimpleLocationTrackingService.instance = new SimpleLocationTrackingService();
    }
    return SimpleLocationTrackingService.instance;
  }

  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }

    try {
      // Check permissions first
      const permissions = await this.checkPermissions();
      if (!permissions.fine) {
        console.warn('Fine location permission required for location tracking');
        return false;
      }

      // Configure Geolocation for high accuracy
      Geolocation.setRNConfiguration({
        skipPermissionRequests: false,
        authorizationLevel: 'always',
        enableBackgroundLocationUpdates: false,
        locationProvider: 'auto'
      });

      // Load existing places from storage (if any)
      await this.loadPlacesFromStorage();
      
      this.isInitialized = true;
      console.log('✅ SimpleLocationTrackingService initialized');
      return true;

    } catch (error) {
      console.error('Failed to initialize SimpleLocationTrackingService:', error);
      return false;
    }
  }

  async checkPermissions(): Promise<LocationPermissions> {
    if (Platform.OS === 'ios') {
      // iOS permissions are handled automatically by the geolocation library
      return { fine: true, coarse: true, background: false, canRequest: true };
    }

    try {
      const fineLocation = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      const coarseLocation = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION
      );
      const backgroundLocation = Platform.Version >= 29 ? 
        await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION) : 
        true;

      return {
        fine: fineLocation,
        coarse: coarseLocation,
        background: backgroundLocation,
        canRequest: !fineLocation || !coarseLocation
      };
    } catch (error) {
      console.error('Error checking location permissions:', error);
      return { fine: false, coarse: false, background: false, canRequest: false };
    }
  }

  async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'ios') {
      // iOS permissions are handled automatically by the library
      return true;
    }

    try {
      const permissions = [
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      ];

      const results = await PermissionsAndroid.requestMultiple(permissions);
      
      const fineGranted = results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] === 
        PermissionsAndroid.RESULTS.GRANTED;
      const coarseGranted = results[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] === 
        PermissionsAndroid.RESULTS.GRANTED;

      // Request background location separately (Android 10+)
      if (fineGranted && Platform.Version >= 29) {
        const backgroundResult = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
          {
            title: 'Background Location Permission',
            message: 'This app needs background location access to track your movement patterns for mental health insights.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        console.log('Background location permission:', backgroundResult);
      }

      return fineGranted && coarseGranted;
    } catch (error) {
      console.error('Error requesting location permissions:', error);
      return false;
    }
  }

  async startTracking(): Promise<boolean> {
    if (!this.isInitialized) {
      const initialized = await this.initialize();
      if (!initialized) {
        return false;
      }
    }

    if (this.isTracking) {
      return true;
    }

    try {
      // Check location permissions properly
      let hasPermission = false;
      
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        hasPermission = granted;
      } else {
        // On iOS, we'll try to get location and handle errors
        hasPermission = true;
      }
      
      if (!hasPermission) {
        console.warn('Location permission not granted');
        return false;
      }

      // Start watching position using community geolocation (more emulator-friendly)
      this.watchId = Geolocation.watchPosition(
        (position) => {
          const locationPoint: LocationPoint = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            timestamp: position.timestamp,
            accuracy: position.coords.accuracy,
            speed: position.coords.speed || undefined,
          };

          console.log('📍 New location:', locationPoint);
          this.todayLocations.push(locationPoint);
          this.processLocationForPlaceClassification(locationPoint);
          this.lastLocation = locationPoint;

          // Estimate activity based on speed
          this.estimateActivityFromSpeed(position.coords.speed || 0);
        },
        (error) => {
          console.error('❌ Location error:', error);
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 10000,
          distanceFilter: 10, // meters
        }
      );

      this.isTracking = true;
      console.log('✅ Location tracking started');
      return true;
    } catch (error) {
      console.error('Failed to start location tracking (this is normal in emulators without Google Play Services):', error);
      // Don't fail completely - location tracking is optional
      return false;
    }
  }

  async stopTracking(): Promise<void> {
    try {
      if (this.watchId !== null) {
        Geolocation.clearWatch(this.watchId);
        this.watchId = null;
      }
      this.isTracking = false;
      console.log('✅ Location tracking stopped');
    } catch (error) {
      console.error('Failed to stop location tracking:', error);
    }
  }

  async getCurrentLocation(): Promise<LocationPoint | null> {
    try {
      const position = await new Promise<any>((resolve, reject) => {
        Geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false, // Use false for faster response
          timeout: 30000, // Increased to 30 seconds
          maximumAge: 60000, // Accept cached location up to 1 minute old
        });
      });

      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        timestamp: position.timestamp,
        accuracy: position.coords.accuracy,
        speed: position.coords.speed || undefined,
      };
    } catch (error: any) {
      // Don't log as error since this is expected behavior when GPS is slow
      console.log('⚠️ Could not get current location (timeout or unavailable), will retry later');
      return null;
    }
  }

  private estimateActivityFromSpeed(speedMps: number): void {
    // Convert m/s to km/h
    const speedKmh = speedMps * 3.6;
    
    let activity: ActivityState['activity'] = 'still';
    let confidence = 70;

    if (speedKmh < 1) {
      activity = 'still';
      confidence = 80;
    } else if (speedKmh < 7) {
      activity = 'walking';
      confidence = 75;
    } else if (speedKmh < 15) {
      activity = 'running';
      confidence = 70;
    } else if (speedKmh < 25) {
      activity = 'on_bicycle';
      confidence = 65;
    } else {
      activity = 'in_vehicle';
      confidence = 80;
    }

    this.currentActivity = {
      activity,
      confidence,
      timestamp: new Date()
    };
  }

  private async processLocationForPlaceClassification(location: LocationPoint): Promise<void> {
    const threshold = 100; // meters
    
    // Check if this location is near any existing places
    let nearbyPlace = this.places.find(place => {
      const distance = this.calculateDistance(
        location.latitude,
        location.longitude,
        place.latitude,
        place.longitude
      );
      return distance <= threshold;
    });

    if (nearbyPlace) {
      // Update existing place
      nearbyPlace.visitCount++;
      nearbyPlace.lastVisit = new Date(location.timestamp);
    } else {
      // Check if we have enough recent locations at this spot to create a new place
      const recentLocations = this.todayLocations.slice(-5);
      const isStationary = recentLocations.length >= 3 && recentLocations.every(loc => {
        const distance = this.calculateDistance(
          location.latitude,
          location.longitude,
          loc.latitude,
          loc.longitude
        );
        return distance <= threshold;
      });

      if (isStationary) {
        // Create new place
        const newPlace: PlaceClassification = {
          id: `place_${Date.now()}`,
          name: `Location ${this.places.length + 1}`,
          type: 'other',
          latitude: location.latitude,
          longitude: location.longitude,
          radius: threshold,
          timeSpent: 0,
          visitCount: 1,
          lastVisit: new Date(location.timestamp),
        };

        this.places.push(newPlace);
        console.log('📍 New place detected:', newPlace.name);
        await this.savePlacesToStorage();
      }
    }
  }

  async getTodayLocationMetrics(): Promise<LocationMetrics> {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    
    const todayLocations = this.todayLocations.filter(
      loc => new Date(loc.timestamp) >= startOfDay
    );

    if (todayLocations.length === 0) {
      return {
        totalDistanceToday: 0,
        averageSpeed: 0,
        timeAtHome: 0,
        timeAtWork: 0,
        timeAtSocial: 0,
        placesVisited: 0,
        movingTime: 0,
        stationaryTime: 0,
      };
    }

    // Calculate total distance
    let totalDistance = 0;
    for (let i = 1; i < todayLocations.length; i++) {
      const prev = todayLocations[i - 1];
      const curr = todayLocations[i];
      totalDistance += this.calculateDistance(
        prev.latitude,
        prev.longitude,
        curr.latitude,
        curr.longitude
      );
    }

    // Calculate average speed
    const speeds = todayLocations
      .map(loc => loc.speed || 0)
      .filter(speed => speed > 0);
    const averageSpeed = speeds.length > 0 
      ? (speeds.reduce((a, b) => a + b, 0) / speeds.length) * 3.6 // Convert m/s to km/h
      : 0;

    // Calculate time at different place types
    const homePlace = this.places.find(p => p.type === 'home');
    const workPlace = this.places.find(p => p.type === 'work');
    const socialPlaces = this.places.filter(p => p.type === 'social');

    return {
      totalDistanceToday: Math.round(totalDistance),
      averageSpeed: Math.round(averageSpeed * 100) / 100,
      timeAtHome: homePlace?.timeSpent || 0,
      timeAtWork: workPlace?.timeSpent || 0,
      timeAtSocial: socialPlaces.reduce((sum, place) => sum + place.timeSpent, 0),
      placesVisited: this.places.filter(p => p.lastVisit && 
        new Date(p.lastVisit) >= startOfDay).length,
      movingTime: 0, // Would need continuous tracking to calculate
      stationaryTime: 0, // Would need continuous tracking to calculate
    };
  }

  getCurrentActivity(): ActivityState | null {
    return this.currentActivity;
  }

  getPlaces(): PlaceClassification[] {
    return [...this.places];
  }

  async updatePlace(placeId: string, updates: Partial<PlaceClassification>): Promise<boolean> {
    const placeIndex = this.places.findIndex(p => p.id === placeId);
    if (placeIndex === -1) return false;

    this.places[placeIndex] = { ...this.places[placeIndex], ...updates };
    await this.savePlacesToStorage();
    return true;
  }

  async addGeofence(place: PlaceClassification): Promise<boolean> {
    // Simple implementation - just add to places array
    // Real geofencing would require additional native modules
    const existingIndex = this.places.findIndex(p => p.id === place.id);
    if (existingIndex >= 0) {
      this.places[existingIndex] = place;
    } else {
      this.places.push(place);
    }
    await this.savePlacesToStorage();
    return true;
  }

  async removeGeofence(placeId: string): Promise<boolean> {
    const index = this.places.findIndex(p => p.id === placeId);
    if (index >= 0) {
      this.places.splice(index, 1);
      await this.savePlacesToStorage();
      return true;
    }
    return false;
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  private async loadPlacesFromStorage(): Promise<void> {
    // TODO: Implement AsyncStorage loading
    // For now, create some default places for testing
    if (this.places.length === 0) {
      console.log('Loading default places for testing');
      // We could add some sample places here if needed
    }
  }

  private async savePlacesToStorage(): Promise<void> {
    // TODO: Implement AsyncStorage saving
    console.log('Saving places to storage (not implemented yet)');
  }

  async getDebugInfo(): Promise<any> {
    return {
      isInitialized: this.isInitialized,
      isTracking: this.isTracking,
      watchId: this.watchId,
      locationsCount: this.todayLocations.length,
      placesCount: this.places.length,
      currentActivity: this.currentActivity,
      lastLocation: this.lastLocation,
      permissions: await this.checkPermissions(),
    };
  }

  cleanup(): void {
    if (this.isTracking) {
      this.stopTracking();
    }
  }
}

export default SimpleLocationTrackingService;