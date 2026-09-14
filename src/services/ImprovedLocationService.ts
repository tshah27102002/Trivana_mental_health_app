/**
 * IMPROVED LOCATION SERVICE
 * - Loads home coordinates from signup data (AsyncStorage)
 * - Implements getLocationContextsInTimeRange (CRITICAL for correlation)
 * - Saves location contexts with timestamps
 * - Auto-detects study/social/workout locations
 * - Comprehensive debug logging
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Geolocation from '@react-native-community/geolocation';
import { Platform, PermissionsAndroid } from 'react-native';
import BackgroundTimer from 'react-native-background-timer';

interface LocationPoint {
  timestamp: number;
  latitude: number;
  longitude: number;
  accuracy: number;
}

interface LocationContext {
  timestamp: number;
  latitude: number;
  longitude: number;
  semanticLocation: string;
  duration: number;
}

interface Geofence {
  id: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  radius: number;
}

interface DailyLocationSummary {
  date: string;
  durations: {
    loc_home_dur: number;
    loc_leisure_dur: number;
    loc_social_dur: number;
    loc_study_dur: number;
    loc_workout_dur: number;
  };
  contexts: LocationContext[];
}

class ImprovedLocationService {
  private static instance: ImprovedLocationService;
  private isInitialized = false;
  private geofences: Geofence[] = [];
  private currentLocation: LocationPoint | null = null;
  private locationHistory: LocationPoint[] = [];
  private updateInterval: any = null;
  private readonly UPDATE_INTERVAL = 60000; // 1 minute
  private readonly GEOFENCE_RADIUS = 100; // 100 meters

  private constructor() {}

  static getInstance(): ImprovedLocationService {
    if (!ImprovedLocationService.instance) {
      ImprovedLocationService.instance = new ImprovedLocationService();
    }
    return ImprovedLocationService.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('=� ImprovedLocationService already initialized');
      return;
    }

    try {
      console.log('\n=� PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');
      console.log('=� INITIALIZING IMPROVED LOCATION SERVICE');
      console.log('=� PPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP');

      await this.requestLocationPermissions();
      await this.loadHomeGeofence();
      await this.loadGeofences();
      await this.startLocationTracking();

      this.isInitialized = true;
      console.log('\n ImprovedLocationService initialized');
      console.log(`   Geofences loaded: ${this.geofences.length}`);
      this.debugGeofences();
    } catch (error) {
      console.error('L ImprovedLocationService initialization failed:', error);
      throw error;
    }
  }

  /**
   * CRITICAL METHOD - Required for location-unlock correlation
   * This method was MISSING in old implementation causing correlation to fail
   */
  async getLocationContextsInTimeRange(startTime: number, endTime: number): Promise<LocationContext[]> {
    console.log(`\n=� PPP getLocationContextsInTimeRange PPP`);
    console.log(`   Start: ${new Date(startTime).toLocaleString()}`);
    console.log(`   End: ${new Date(endTime).toLocaleString()}`);

    try {
      const keys = await AsyncStorage.getAllKeys();
      const contextKeys = keys.filter(k => k.startsWith('location_context_'));

      const contexts: LocationContext[] = [];

      for (const key of contextKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          const context = JSON.parse(data) as LocationContext;
          const contextEnd = context.timestamp + context.duration;
          const overlaps = (context.timestamp <= endTime && contextEnd >= startTime);

          if (overlaps) {
            contexts.push(context);
          }
        }
      }

      contexts.sort((a, b) => a.timestamp - b.timestamp);

      console.log(`    Found ${contexts.length} location contexts in range`);
      if (contexts.length > 0) {
        const locationCounts = contexts.reduce((acc, ctx) => {
          acc[ctx.semanticLocation] = (acc[ctx.semanticLocation] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);
        console.log(`   =� Locations:`, locationCounts);
      }

      return contexts;
    } catch (error) {
      console.error('L Error getting location contexts:', error);
      return [];
    }
  }

  /**
   * Get daily location summary for a specific date
   */
  async getDailyLocationSummary(dateString: string): Promise<DailyLocationSummary | null> {
    console.log(`\n=� PPP COLLECTING LOCATION FEATURES (20-26) FOR ${dateString} PPP`);

    // Validate home geofence exists
    this.hasHomeGeofence();

    try {
      const { startTime, endTime } = this.parseDateRange(dateString);
      const contexts = await this.getLocationContextsInTimeRange(startTime, endTime);

      if (contexts.length === 0) {
        console.log('   �  No location data for this date');
        return null;
      }

      const durations = {
        loc_home_dur: 0,
        loc_leisure_dur: 0,
        loc_social_dur: 0,
        loc_study_dur: 0,
        loc_workout_dur: 0,
      };

      for (const context of contexts) {
        const durationMinutes = Math.round(context.duration / 60000);

        switch (context.semanticLocation) {
          case 'home':
            durations.loc_home_dur += durationMinutes;
            break;
          case 'leisure':
            durations.loc_leisure_dur += durationMinutes;
            break;
          case 'social':
            durations.loc_social_dur += durationMinutes;
            break;
          case 'study':
            durations.loc_study_dur += durationMinutes;
            break;
          case 'workout':
            durations.loc_workout_dur += durationMinutes;
            break;
        }
      }

      console.log(`\n    Location Features Collected:`);
      console.log(`      [20] loc_home_dur: ${durations.loc_home_dur} min`);
      console.log(`      [21] loc_leisure_dur: ${durations.loc_leisure_dur} min`);
      console.log(`      [24] loc_social_dur: ${durations.loc_social_dur} min`);
      console.log(`      [25] loc_study_dur: ${durations.loc_study_dur} min`);
      console.log(`      [26] loc_workout_dur: ${durations.loc_workout_dur} min`);

      return {
        date: dateString,
        durations,
        contexts,
      };
    } catch (error) {
      console.error('L Error getting daily location summary:', error);
      return null;
    }
  }

  // ==================== PRIVATE METHODS ====================

  private async loadHomeGeofence(): Promise<void> {
    try {
      console.log('   <� Loading home coordinates from signup...');

      // Try to load from user profile (stored during login/signup)
      const userData = await AsyncStorage.getItem('user');

      if (userData) {
        const user = JSON.parse(userData);
        const coordinates = user.address?.coordinates;

        if (coordinates?.latitude && coordinates?.longitude) {
          const { latitude, longitude } = coordinates;

          this.geofences.push({
            id: 'home_from_profile',
            name: 'Home',
            category: 'home',
            latitude,
            longitude,
            radius: this.GEOFENCE_RADIUS,
          });

          console.log(`   ✅ Home from profile: (${latitude.toFixed(4)}, ${longitude.toFixed(4)}) - ${user.address?.fullAddress || ''}`);

          await this.saveGeofences();
          return;
        }
      }

      // Fallback: check legacy storage key
      const homeCoords = await AsyncStorage.getItem('user_home_coordinates');

      if (homeCoords) {
        const { latitude, longitude } = JSON.parse(homeCoords);

        this.geofences.push({
          id: 'home_from_signup',
          name: 'Home',
          category: 'home',
          latitude,
          longitude,
          radius: this.GEOFENCE_RADIUS,
        });

        console.log(`    Home geofence loaded: (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);

        await this.saveGeofences();
      } else {
        console.log('   �  No home coordinates found from signup');
        console.log('   =� Home coordinates should be saved during signup in AddressScreen');
      }
    } catch (error) {
      console.error('   L Error loading home geofence:', error);
    }
  }

  /**
   * Set current location as home (called during initialization if missing)
   */
  async setCurrentLocationAsHome(): Promise<void> {
    return new Promise((resolve) => {
      console.log('   Detecting current location as home...');

      Geolocation.getCurrentPosition(
        async (position) => {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;

          // Save to AsyncStorage
          await AsyncStorage.setItem(
            'user_home_coordinates',
            JSON.stringify({ latitude, longitude })
          );

          // Add to geofences
          this.geofences.push({
            id: 'home_auto_detected',
            name: 'Home (Auto-detected)',
            category: 'home',
            latitude,
            longitude,
            radius: this.GEOFENCE_RADIUS,
          });

          await this.saveGeofences();

          console.log(`   Home set to current location: (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
          resolve();
        },
        (error) => {
          console.warn('   Could not get current location:', error.message);
          console.warn('   Location features will use time-based classification only');
          resolve();
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    });
  }

  private async loadGeofences(): Promise<void> {
    try {
      const saved = await AsyncStorage.getItem('location_geofences');
      if (saved) {
        const savedGeofences = JSON.parse(saved) as Geofence[];
        for (const geofence of savedGeofences) {
          if (!this.geofences.find(g => g.id === geofence.id)) {
            this.geofences.push(geofence);
          }
        }
      }
    } catch (error) {
      console.error('   L Error loading geofences:', error);
    }
  }

  private async saveGeofences(): Promise<void> {
    try {
      await AsyncStorage.setItem('location_geofences', JSON.stringify(this.geofences));
    } catch (error) {
      console.error('L Error saving geofences:', error);
    }
  }

  private async requestLocationPermissions(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
          PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION,
        ]);

        const fineLocation = granted['android.permission.ACCESS_FINE_LOCATION'];
        const coarseLocation = granted['android.permission.ACCESS_COARSE_LOCATION'];

        if (fineLocation !== PermissionsAndroid.RESULTS.GRANTED &&
            coarseLocation !== PermissionsAndroid.RESULTS.GRANTED) {
          console.warn('�  Location permissions denied');
          return false;
        }

        console.log('    Location permissions granted');
        return true;
      } catch (error) {
        console.error('L Error requesting location permissions:', error);
        return false;
      }
    } else {
      console.log('    iOS location permissions (handled by plist)');
      return true;
    }
  }

  private async startLocationTracking(): Promise<void> {
    console.log('   =� Starting location tracking...');

    this.updateInterval = BackgroundTimer.setInterval(() => {
      this.getCurrentLocationAndProcess();
    }, this.UPDATE_INTERVAL);

    this.getCurrentLocationAndProcess();

    console.log('    Location tracking started (updates every 1 min)');
  }

  /**
   * Public method to trigger an immediate location capture.
   * Called by BackgroundCollectionOrchestrator during snapshots.
   */
  captureNow(): void {
    this.getCurrentLocationAndProcess();
  }

  private getCurrentLocationAndProcess(): void {
    Geolocation.getCurrentPosition(
      async (position) => {
        const locationPoint: LocationPoint = {
          timestamp: Date.now(),
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };

        this.currentLocation = locationPoint;
        this.locationHistory.push(locationPoint);

        const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
        this.locationHistory = this.locationHistory.filter(l => l.timestamp > oneDayAgo);

        const semanticLocation = this.classifyLocation(locationPoint);

        await this.saveLocationContext({
          timestamp: locationPoint.timestamp,
          latitude: locationPoint.latitude,
          longitude: locationPoint.longitude,
          semanticLocation,
          duration: this.UPDATE_INTERVAL,
        });
      },
      (error) => {
        console.warn('�  Location error:', error.message);
      },
      {
        enableHighAccuracy: false,
        timeout: 20000,
        maximumAge: 30000,
      }
    );
  }

  private classifyLocation(location: LocationPoint): string {
    for (const geofence of this.geofences) {
      const distance = this.calculateDistance(
        location.latitude,
        location.longitude,
        geofence.latitude,
        geofence.longitude
      );

      if (distance <= geofence.radius) {
        return geofence.category;
      }
    }

    // If no geofence match, use time-based heuristics
    const hour = new Date(location.timestamp).getHours();
    const dayOfWeek = new Date(location.timestamp).getDay();
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;

    // Night hours (10 PM - 7 AM) = home
    if (hour >= 22 || hour < 7) {
      return 'home';
    }

    // Weekday work/study hours (8 AM - 5 PM)
    if (isWeekday && hour >= 8 && hour < 17) {
      return 'study';
    }

    // Weekend daytime = social
    if (!isWeekday && hour >= 7 && hour < 22) {
      return 'social';
    }

    // Weekday evening (5 PM - 10 PM) = leisure
    return 'leisure';
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3;
    const phi1 = lat1 * Math.PI / 180;
    const phi2 = lat2 * Math.PI / 180;
    const deltaPhi = (lat2 - lat1) * Math.PI / 180;
    const deltaLambda = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
              Math.cos(phi1) * Math.cos(phi2) *
              Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  private async saveLocationContext(context: LocationContext): Promise<void> {
    try {
      const key = `location_context_${context.timestamp}`;
      await AsyncStorage.setItem(key, JSON.stringify(context));
    } catch (error) {
      console.error('L Error saving location context:', error);
    }
  }

  private parseDateRange(dateString: string): { startTime: number; endTime: number } {
    const year = parseInt(dateString.substring(0, 4));
    const month = parseInt(dateString.substring(4, 6)) - 1;
    const day = parseInt(dateString.substring(6, 8));

    const startTime = new Date(year, month, day, 0, 0, 0).getTime();
    const endTime = new Date(year, month, day, 23, 59, 59).getTime();

    return { startTime, endTime };
  }

  private debugGeofences(): void {
    console.log('\n=� PPP GEOFENCES DEBUG PPP');
    if (this.geofences.length === 0) {
      console.log('   �  No geofences configured');
      console.log('   =� Home should be added from signup coordinates');
    } else {
      this.geofences.forEach(g => {
        console.log(`   ${g.name} (${g.category}): (${g.latitude.toFixed(4)}, ${g.longitude.toFixed(4)}) radius=${g.radius}m`);
      });
    }
    console.log('PPPPPPPPPPPPPPPPPPPPPPP\n');
  }

  /**
   * Validate that home geofence exists
   */
  private hasHomeGeofence(): boolean {
    const homeGeofence = this.geofences.find(g => g.category === 'home');

    if (!homeGeofence) {
      console.log('\n⚠️  WARNING: HOME GEOFENCE NOT FOUND');
      console.log('⚠️  Location features (loc_home_dur, loc_home_unlock_ratio) may be inaccurate');
      console.log('⚠️  Home coordinates should be saved during signup\n');
      return false;
    }

    return true;
  }

  /**
   * Clear all location contexts for a specific date
   * Useful when location classification logic changes
   */
  async clearLocationDataForDate(dateString: string): Promise<void> {
    try {
      console.log(`\n🗑️  Clearing location data for ${dateString}...`);
      const { startTime, endTime } = this.parseDateRange(dateString);
      const keys = await AsyncStorage.getAllKeys();
      const contextKeys = keys.filter(k => k.startsWith('location_context_'));

      let cleared = 0;
      for (const key of contextKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          const context = JSON.parse(data) as LocationContext;
          if (context.timestamp >= startTime && context.timestamp <= endTime) {
            await AsyncStorage.removeItem(key);
            cleared++;
          }
        }
      }

      console.log(`✅ Cleared ${cleared} location contexts for ${dateString}`);
      console.log(`   Location will be re-collected with corrected classification logic`);
    } catch (error) {
      console.error('❌ Error clearing location data:', error);
    }
  }

  async cleanup(): Promise<void> {
    if (this.updateInterval) {
      BackgroundTimer.clearInterval(this.updateInterval);
    }
  }
}

export default ImprovedLocationService.getInstance();
export { ImprovedLocationService, LocationContext, DailyLocationSummary };
