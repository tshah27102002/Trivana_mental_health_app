import { LocationBucket } from './phase1DataService';

// Simple rule-based POI categorization without external APIs
interface LocationContext {
  latitude: number;
  longitude: number;
  address?: string;
  timeOfDay: number; // 0-23 hour
  dayOfWeek: number; // 0-6, Sunday = 0
  dwellDuration: number; // minutes
}

// Location pattern for rule-based categorization
interface LocationPattern {
  bucket: LocationBucket;
  addressKeywords: string[];
  timePatterns: {
    weekday?: { start: number; end: number }[];
    weekend?: { start: number; end: number }[];
  };
  minDwellTime: number; // minutes
  confidence: number;
}

// Rule-based patterns for location categorization
const LOCATION_PATTERNS: LocationPattern[] = [
  // Home patterns
  {
    bucket: 'home',
    addressKeywords: ['home', 'house', 'apartment', 'residence', 'residential'],
    timePatterns: {
      weekday: [{ start: 18, end: 24 }, { start: 0, end: 8 }],
      weekend: [{ start: 0, end: 24 }]
    },
    minDwellTime: 120, // 2+ hours suggests home
    confidence: 90
  },
  
  // Study patterns (weekday daytime)
  {
    bucket: 'study',
    addressKeywords: ['university', 'college', 'library', 'school', 'campus', 'academic', 'education'],
    timePatterns: {
      weekday: [{ start: 8, end: 18 }],
      weekend: [{ start: 10, end: 16 }]
    },
    minDwellTime: 45,
    confidence: 85
  },
  
  // Workout patterns
  {
    bucket: 'workout',
    addressKeywords: ['gym', 'fitness', 'sport', 'recreation', 'pool', 'track', 'court'],
    timePatterns: {
      weekday: [{ start: 6, end: 9 }, { start: 17, end: 22 }],
      weekend: [{ start: 8, end: 20 }]
    },
    minDwellTime: 30,
    confidence: 90
  },
  
  // Social patterns (evenings/weekends)
  {
    bucket: 'social',
    addressKeywords: ['restaurant', 'bar', 'cafe', 'mall', 'park', 'entertainment', 'social', 'friend'],
    timePatterns: {
      weekday: [{ start: 18, end: 23 }],
      weekend: [{ start: 10, end: 24 }]
    },
    minDwellTime: 60,
    confidence: 75
  },
  
  // Leisure patterns
  {
    bucket: 'leisure',
    addressKeywords: ['shop', 'store', 'mall', 'market', 'cinema', 'theater', 'museum', 'park'],
    timePatterns: {
      weekday: [{ start: 10, end: 20 }],
      weekend: [{ start: 9, end: 21 }]
    },
    minDwellTime: 30,
    confidence: 70
  }
];

class POICategorizationService {
  private static instance: POICategorizationService;
  private homeLocation: { latitude: number; longitude: number } | null = null;
  private manualCategories: Map<string, { bucket: LocationBucket; confidence: number }> = new Map();

  static getInstance(): POICategorizationService {
    if (!POICategorizationService.instance) {
      POICategorizationService.instance = new POICategorizationService();
    }
    return POICategorizationService.instance;
  }

  // Initialize service (no API key needed)
  initialize(apiKey?: string): void {
    // No external API initialization needed
    console.log('🗺️ POICategorizationService initialized with rule-based categorization');
  }

  // Set home location for better categorization
  setHomeLocation(latitude: number, longitude: number): void {
    this.homeLocation = { latitude, longitude };
    console.log('🏠 Home location set for POI categorization');
  }

  // Manually set category for a location
  setManualCategory(
    latitude: number, 
    longitude: number, 
    bucket: LocationBucket, 
    confidence: number = 100
  ): void {
    const key = this.getLocationKey(latitude, longitude);
    this.manualCategories.set(key, { bucket, confidence });
  }

  // Main categorization method
  async categorizeLocation(
    latitude: number,
    longitude: number,
    address?: string,
    dwellDuration: number = 0
  ): Promise<{ bucket: LocationBucket; confidence: number; method: string }> {
    
    // Check manual categories first
    const manualCategory = this.getManualCategory(latitude, longitude);
    if (manualCategory) {
      return {
        bucket: manualCategory.bucket,
        confidence: manualCategory.confidence,
        method: 'manual'
      };
    }

    // Check if it's home location
    if (this.homeLocation && this.isNearLocation(latitude, longitude, this.homeLocation, 100)) {
      return {
        bucket: 'home',
        confidence: 95,
        method: 'home_proximity'
      };
    }

    // Use rule-based categorization
    const context: LocationContext = {
      latitude,
      longitude,
      address,
      timeOfDay: new Date().getHours(),
      dayOfWeek: new Date().getDay(),
      dwellDuration
    };

    const category = this.categorizeByRules(context);
    return {
      bucket: category.bucket,
      confidence: category.confidence,
      method: 'rule_based'
    };
  }

  // Rule-based categorization
  private categorizeByRules(context: LocationContext): { bucket: LocationBucket; confidence: number } {
    let bestMatch: { bucket: LocationBucket; confidence: number } = {
      bucket: 'other_dorm', // Default fallback
      confidence: 20
    };

    for (const pattern of LOCATION_PATTERNS) {
      let score = 0;

      // Check address keywords
      if (context.address) {
        const addressLower = context.address.toLowerCase();
        const keywordMatches = pattern.addressKeywords.filter(keyword => 
          addressLower.includes(keyword.toLowerCase())
        );
        if (keywordMatches.length > 0) {
          score += 40;
        }
      }

      // Check time patterns
      const isWeekend = context.dayOfWeek === 0 || context.dayOfWeek === 6;
      const timePatterns = isWeekend ? pattern.timePatterns.weekend : pattern.timePatterns.weekday;
      
      if (timePatterns) {
        const isInTimeRange = timePatterns.some(range => 
          context.timeOfDay >= range.start && context.timeOfDay <= range.end
        );
        if (isInTimeRange) {
          score += 30;
        }
      }

      // Check dwell duration
      if (context.dwellDuration >= pattern.minDwellTime) {
        score += 20;
      }

      // Apply pattern confidence
      const finalScore = (score / 90) * pattern.confidence;

      if (finalScore > bestMatch.confidence) {
        bestMatch = {
          bucket: pattern.bucket,
          confidence: Math.min(finalScore, 90) // Cap at 90% for rule-based
        };
      }
    }

    return bestMatch;
  }

  // Check if location is near another location (within radius in meters)
  private isNearLocation(
    lat1: number, 
    lon1: number, 
    location2: { latitude: number; longitude: number }, 
    radiusMeters: number
  ): boolean {
    const distance = this.calculateDistance(lat1, lon1, location2.latitude, location2.longitude);
    return distance <= radiusMeters;
  }

  // Calculate distance between two points in meters
  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  }

  // Get location key for manual categories
  private getLocationKey(latitude: number, longitude: number): string {
    // Round to ~10m precision for grouping nearby locations
    const roundedLat = Math.round(latitude * 10000) / 10000;
    const roundedLon = Math.round(longitude * 10000) / 10000;
    return `${roundedLat},${roundedLon}`;
  }

  // Get manual category if exists
  private getManualCategory(latitude: number, longitude: number): { bucket: LocationBucket; confidence: number } | null {
    const key = this.getLocationKey(latitude, longitude);
    return this.manualCategories.get(key) || null;
  }

  // Clear cached data
  clearCache(): void {
    this.manualCategories.clear();
    console.log('🧹 POI categorization cache cleared');
  }

  // Get categorization statistics
  getStats(): {
    homeLocationSet: boolean;
    manualCategoriesCount: number;
    supportedBuckets: LocationBucket[];
  } {
    return {
      homeLocationSet: this.homeLocation !== null,
      manualCategoriesCount: this.manualCategories.size,
      supportedBuckets: ['home', 'study', 'workout', 'social', 'leisure', 'other_dorm', 'self_dorm']
    };
  }
}

export default POICategorizationService.getInstance();