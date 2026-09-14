import Geolocation from '@react-native-community/geolocation';
import { Platform, Alert, AppState, AppStateStatus } from 'react-native';
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import Phase1DataService, { DwellLocation, LocationBucket } from './phase1DataService';
import POICategorizationService from './poiCategorizationService';

// Simple location tracking interface
interface SimpleLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
  address?: string;
}

// Location tracking configuration
interface LocationConfig {
  enableHighAccuracy: boolean;
  timeout: number;
  maximumAge: number;
  distanceFilter: number; // meters
  dwellThreshold: number; // meters for dwell detection
  dwellMinDuration: number; // minutes for minimum dwell time
}

class SimpleLocationService {
  private static instance: SimpleLocationService;
  private isTracking = false;
  private initialized = false;
  private watchId: number | null = null;
  private lastLocation: SimpleLocation | null = null;
  private currentDwell: DwellLocation | null = null;
  private dwellStartTime: number | null = null;
  private homeLocation: { lat: number; lng: number } | null = null;
  private config: LocationConfig;
  private appStateSubscription: any = null;
  private locationBuffer: SimpleLocation[] = [];

  static getInstance(): SimpleLocationService {
    if (!SimpleLocationService.instance) {
      SimpleLocationService.instance = new SimpleLocationService();
    }
    return SimpleLocationService.instance;
  }

  constructor() {
    this.config = {
      enableHighAccuracy: true,
      timeout: 15000, // 15 seconds
      maximumAge: 60000, // 1 minute
      distanceFilter: 10, // 10 meters
      dwellThreshold: 50, // 50 meters for dwell detection
      dwellMinDuration: 5, // 5 minutes minimum dwell
    };
  }

  // Initialize the location service
  async initialize(): Promise<boolean> {
    if (this.initialized) return true;

    try {
      await Phase1DataService.initialize();

      // Configure geolocation
      Geolocation.setRNConfiguration({
        skipPermissionRequests: false,
        authorizationLevel: 'whenInUse',
        enableBackgroundLocationUpdates: false,
        locationProvider: 'auto'
      });

      // Set up app state monitoring
      this.setupAppStateMonitoring();

      this.initialized = true;
      // Service initialized silently
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize SimpleLocationService:', error);
      return false;
    }
  }

  // Start location tracking
  async startTracking(): Promise<boolean> {
    if (!this.initialized) {
      const initSuccess = await this.initialize();
      if (!initSuccess) return false;
    }

    const hasPermission = await this.requestPermissions();
    if (!hasPermission) return false;

    if (this.isTracking) {
      console.log('ℹ️ Location tracking already active');
      return true;
    }

    try {
      console.log('🚀 Starting location tracking...');

      this.watchId = Geolocation.watchPosition(
        this.onLocationUpdate.bind(this),
        this.onLocationError.bind(this),
        {
          enableHighAccuracy: this.config.enableHighAccuracy,
          timeout: this.config.timeout,
          maximumAge: this.config.maximumAge,
          distanceFilter: this.config.distanceFilter,
        }
      );

      this.isTracking = true;
      console.log('✅ Location tracking started with watch ID:', this.watchId);
      return true;
    } catch (error) {
      console.error('❌ Failed to start location tracking:', error);
      return false;
    }
  }

  // Stop location tracking
  async stopTracking(): Promise<void> {
    if (!this.isTracking) {
      console.log('ℹ️ Location tracking not active');
      return;
    }

    try {
      if (this.watchId !== null) {
        Geolocation.clearWatch(this.watchId);
        this.watchId = null;
      }

      // Process any remaining location data
      await this.processLocationBuffer();

      // End any current dwell
      await this.endCurrentDwell();

      this.isTracking = false;
      console.log('🛑 Location tracking stopped');
    } catch (error) {
      console.error('❌ Failed to stop location tracking:', error);
    }
  }

  // Handle location updates
  private async onLocationUpdate(position: any): Promise<void> {
    const location: SimpleLocation = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      timestamp: position.timestamp,
    };

    // Location update received

    // Add to buffer for processing
    this.locationBuffer.push(location);

    // Process location for dwell detection
    await this.processLocationForDwell(location);

    // Keep buffer size reasonable
    if (this.locationBuffer.length > 50) {
      this.locationBuffer = this.locationBuffer.slice(-25);
    }

    this.lastLocation = location;
  }

  // Handle location errors
  private onLocationError(error: any): void {
    const errorMessages = {
      1: 'Location permission denied',
      2: 'Location service unavailable', 
      3: 'Location request timeout',
      4: 'Location service disabled',
      5: 'Location service error'
    };
    
    const message = errorMessages[error.code] || error.message || 'Unknown location error';
    
    // Only show detailed errors for debugging, don't spam user with alerts
    if (error.code === 3) {
      // Timeout is common indoors, just log it
      console.warn('📍 Location timeout (normal indoors)');
    } else {
      console.error(`📍 Location error (${error.code}): ${message}`);
    }
  }

  // Request location permissions
  async requestPermissions(): Promise<boolean> {
    try {
      let permission;
      
      if (Platform.OS === 'android') {
        permission = PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
      } else {
        permission = PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;
      }

      const result = await request(permission);
      const granted = result === RESULTS.GRANTED;
      
      console.log(`📍 Location permission ${granted ? 'granted' : 'denied'}`);
      return granted;
    } catch (error) {
      console.error('❌ Failed to request location permissions:', error);
      return false;
    }
  }

  // Get current permission status
  async getPermissionStatus(): Promise<number> {
    try {
      let permission;
      
      if (Platform.OS === 'android') {
        permission = PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
      } else {
        permission = PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;
      }

      const result = await check(permission);
      
      // Map to background geolocation style constants for compatibility
      switch (result) {
        case RESULTS.GRANTED:
          return 3; // AUTHORIZED_ALWAYS equivalent
        case RESULTS.DENIED:
          return 1; // DENIED
        case RESULTS.BLOCKED:
          return 2; // RESTRICTED
        default:
          return 0; // NOT_DETERMINED
      }
    } catch (error) {
      console.error('❌ Failed to check permission status:', error);
      return 1; // DENIED
    }
  }

  // Set home location
  async setHomeLocation(lat: number, lng: number): Promise<void> {
    this.homeLocation = { lat, lng };
    console.log('🏠 Home location set:', { lat, lng });
  }

  // Process location for dwell detection
  private async processLocationForDwell(location: SimpleLocation): Promise<void> {
    // If we have a current dwell and we've moved significantly, end it
    if (this.currentDwell && this.hasMovedSignificantly(location)) {
      await this.endCurrentDwell();
    }

    // If no current dwell and we're stationary enough, start one
    if (!this.currentDwell && this.isStationaryEnough(location)) {
      await this.startPotentialDwell(location);
    }
  }

  // Check if location indicates stationary behavior
  private isStationaryEnough(location: SimpleLocation): boolean {
    if (!this.lastLocation) return false;

    const distance = this.calculateDistance(
      this.lastLocation.latitude,
      this.lastLocation.longitude,
      location.latitude,
      location.longitude
    );

    return distance <= this.config.dwellThreshold;
  }

  // Check if moved significantly from current dwell
  private hasMovedSignificantly(location: SimpleLocation): boolean {
    if (!this.currentDwell) return false;
    
    const distance = this.calculateDistance(
      this.currentDwell.latitude,
      this.currentDwell.longitude,
      location.latitude,
      location.longitude
    );
    
    return distance > this.config.dwellThreshold;
  }

  // Start a potential dwell
  private async startPotentialDwell(location: SimpleLocation): Promise<void> {
    if (this.currentDwell) {
      await this.endCurrentDwell();
    }

    // Classify the location
    const bucket = await this.classifyLocation(location);
    
    this.currentDwell = {
      latitude: location.latitude,
      longitude: location.longitude,
      bucket,
      start_time: Date.now(),
      end_time: 0,
      duration_minutes: 0,
      confidence: Math.max(0, 1 - (location.accuracy / 100)),
      address: location.address,
    };
    
    this.dwellStartTime = Date.now();
    
    console.log(`📍 Started potential dwell at ${bucket}:`, {
      lat: location.latitude,
      lng: location.longitude,
    });
  }

  // End current dwell and save it
  private async endCurrentDwell(): Promise<void> {
    if (!this.currentDwell || !this.dwellStartTime) return;

    const endTime = Date.now();
    const durationMinutes = Math.floor((endTime - this.dwellStartTime) / (1000 * 60));
    
    // Only save dwells that lasted at least the minimum duration
    if (durationMinutes >= this.config.dwellMinDuration) {
      this.currentDwell.end_time = endTime;
      this.currentDwell.duration_minutes = durationMinutes;
      
      // Save to Phase1DataService
      await Phase1DataService.addDwellLocation(this.currentDwell);
      
      console.log(`✅ Ended dwell at ${this.currentDwell.bucket}: ${durationMinutes} minutes`);
    } else {
      console.log(`⏱️ Discarded short dwell (${durationMinutes} minutes)`);
    }
    
    this.currentDwell = null;
    this.dwellStartTime = null;
  }

  // Classify location into a bucket
  private async classifyLocation(location: SimpleLocation): Promise<LocationBucket> {
    const { latitude, longitude } = location;
    
    // Check if it's home (if home location is set)
    if (this.homeLocation && this.isNearLocation(latitude, longitude, this.homeLocation.lat, this.homeLocation.lng, 100)) {
      return 'home';
    }

    // Check if it's self_dorm (could be same as home for now)
    if (this.homeLocation && this.isNearLocation(latitude, longitude, this.homeLocation.lat, this.homeLocation.lng, 50)) {
      return 'self_dorm';
    }

    // Use POI categorization service
    try {
      const result = await POICategorizationService.categorizeLocation(latitude, longitude, location.address);
      return result.bucket;
    } catch (error) {
      console.warn('🔍 POI categorization failed, using default:', error);
      return 'leisure'; // Default fallback
    }
  }

  // Check if a location is near another location
  private isNearLocation(lat1: number, lng1: number, lat2: number, lng2: number, radiusMeters: number): boolean {
    const distance = this.calculateDistance(lat1, lng1, lat2, lng2);
    return distance <= radiusMeters;
  }

  // Calculate distance between two points in meters (Haversine formula)
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  }

  // Process location buffer (for batch processing)
  private async processLocationBuffer(): Promise<void> {
    if (this.locationBuffer.length === 0) return;

    console.log(`📊 Processing ${this.locationBuffer.length} buffered locations`);

    // For now, just clear the buffer
    // In a more sophisticated implementation, you might:
    // - Detect patterns in the movement
    // - Classify activities based on speed/movement
    // - Improve dwell detection with historical data
    
    this.locationBuffer = [];
  }

  // Set up app state monitoring
  private setupAppStateMonitoring(): void {
    this.appStateSubscription = AppState.addEventListener('change', this.handleAppStateChange.bind(this));
  }

  // Handle app state changes
  private async handleAppStateChange(nextAppState: AppStateStatus): Promise<void> {
    console.log('📱 App state changed to:', nextAppState);

    if (nextAppState === 'background' || nextAppState === 'inactive') {
      // App going to background - process current data
      if (this.isTracking) {
        await this.processLocationBuffer();
        console.log('📱 App backgrounded - processed location data');
      }
    } else if (nextAppState === 'active') {
      // App coming to foreground - resume if needed
      if (this.isTracking) {
        console.log('📱 App foregrounded - location tracking continues');
      }
    }
  }

  // Get current location once
  async getCurrentLocation(): Promise<SimpleLocation | null> {
    return new Promise((resolve) => {
      Geolocation.getCurrentPosition(
        (position) => {
          const location: SimpleLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
          };
          resolve(location);
        },
        (error) => {
          console.error('❌ Failed to get current location:', error);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000,
        }
      );
    });
  }

  // Check if tracking is active
  isLocationTracking(): boolean {
    return this.isTracking;
  }

  // Get last known location
  getLastLocation(): SimpleLocation | null {
    return this.lastLocation;
  }

  // Cleanup
  async cleanup(): Promise<void> {
    await this.stopTracking();
    
    if (this.appStateSubscription) {
      this.appStateSubscription?.remove();
      this.appStateSubscription = null;
    }

    this.initialized = false;
    console.log('🧹 SimpleLocationService cleaned up');
  }
}

export default SimpleLocationService.getInstance();