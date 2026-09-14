/**
 * Safe Permission Service
 * Handles permission requests gracefully with proper context and error handling
 * Ensures the app never crashes due to permission-related issues
 */

import { Platform, Alert } from 'react-native';
import { check, request, PERMISSIONS, RESULTS, openSettings } from 'react-native-permissions';

export interface SafePermissionResult {
  granted: boolean;
  canAskAgain: boolean;
  shouldShowRationale: boolean;
  error?: string;
}

export interface PermissionContext {
  title: string;
  message: string;
  feature: string;
  importance: 'required' | 'recommended' | 'optional';
}

class SafePermissionService {
  private static instance: SafePermissionService;

  static getInstance(): SafePermissionService {
    if (!SafePermissionService.instance) {
      SafePermissionService.instance = new SafePermissionService();
    }
    return SafePermissionService.instance;
  }

  // Permission contexts for different features
  private getPermissionContexts(): Record<string, PermissionContext> {
    return {
      location: {
        title: 'Location Access',
        message: 'Trivana uses your location to provide personalized wellness insights based on your environment and daily patterns. This helps us understand your stress levels and suggest nearby resources.',
        feature: 'Location-based insights',
        importance: 'recommended'
      },
      activity: {
        title: 'Activity Recognition',
        message: 'Trivana monitors your physical activity to better understand your wellness patterns and provide personalized recommendations for maintaining mental health.',
        feature: 'Activity tracking',
        importance: 'recommended'
      },
      microphone: {
        title: 'Microphone Access',
        message: 'Trivana uses your microphone for voice journaling and mood analysis through speech patterns. Your voice data is processed locally and never shared.',
        feature: 'Voice journaling',
        importance: 'optional'
      },
      camera: {
        title: 'Camera Access',
        message: 'Trivana needs camera access to let you take photos for your journal entries and visual mood tracking.',
        feature: 'Photo journaling',
        importance: 'optional'
      },
      contacts: {
        title: 'Contacts Access',
        message: 'Trivana can help you connect with your support network by accessing your contacts for emergency situations.',
        feature: 'Emergency contacts',
        importance: 'optional'
      },
      phone: {
        title: 'Phone Access',
        message: 'Trivana monitors call patterns to understand social interaction levels, which can indicate changes in mental wellbeing.',
        feature: 'Social activity tracking',
        importance: 'optional'
      },
      storage: {
        title: 'Storage Access',
        message: 'Trivana needs storage access to save your journal entries, photos, and wellness data securely on your device.',
        feature: 'Data storage',
        importance: 'required'
      }
    };
  }

  // Get permission based on platform and type
  private getPermission(type: string): string | null {
    const permissions = {
      android: {
        location: PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
        locationCoarse: PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION,
        locationBackground: PERMISSIONS.ANDROID.ACCESS_BACKGROUND_LOCATION,
        activity: PERMISSIONS.ANDROID.ACTIVITY_RECOGNITION,
        microphone: PERMISSIONS.ANDROID.RECORD_AUDIO,
        camera: PERMISSIONS.ANDROID.CAMERA,
        contacts: PERMISSIONS.ANDROID.READ_CONTACTS,
        phone: PERMISSIONS.ANDROID.READ_PHONE_STATE,
        callLogs: PERMISSIONS.ANDROID.READ_CALL_LOG,
        storage: PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE,
      },
      ios: {
        location: PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
        locationAlways: PERMISSIONS.IOS.LOCATION_ALWAYS_AND_WHEN_IN_USE,
        activity: PERMISSIONS.IOS.MOTION,
        microphone: PERMISSIONS.IOS.MICROPHONE,
        camera: PERMISSIONS.IOS.CAMERA,
        contacts: PERMISSIONS.IOS.CONTACTS,
        storage: PERMISSIONS.IOS.PHOTO_LIBRARY,
      }
    };

    const platformPermissions = Platform.OS === 'android' ? permissions.android : permissions.ios;
    return platformPermissions[type as keyof typeof platformPermissions] || null;
  }

  // Check if permission is already granted
  async checkPermission(type: string): Promise<SafePermissionResult> {
    try {
      const permission = this.getPermission(type);
      if (!permission) {
        return {
          granted: false,
          canAskAgain: false,
          shouldShowRationale: false,
          error: 'Permission not available on this platform'
        };
      }

      const result = await check(permission);
      
      return {
        granted: result === RESULTS.GRANTED,
        canAskAgain: result !== RESULTS.BLOCKED,
        shouldShowRationale: result === RESULTS.DENIED,
        error: undefined
      };
    } catch (error) {
      console.error(`Error checking ${type} permission:`, error);
      return {
        granted: false,
        canAskAgain: false,
        shouldShowRationale: false,
        error: `Failed to check ${type} permission`
      };
    }
  }

  // Safely request permission with context
  async requestPermission(
    type: string,
    showRationale: boolean = true
  ): Promise<SafePermissionResult> {
    try {
      const permission = this.getPermission(type);
      const context = this.getPermissionContexts()[type];
      
      if (!permission || !context) {
        return {
          granted: false,
          canAskAgain: false,
          shouldShowRationale: false,
          error: `${type} permission not supported`
        };
      }

      // First check current status
      const currentStatus = await this.checkPermission(type);
      
      if (currentStatus.granted) {
        return currentStatus;
      }

      // If permission is blocked, guide user to settings
      if (!currentStatus.canAskAgain) {
        return await this.handleBlockedPermission(type, context);
      }

      // Show rationale if needed and requested
      if (showRationale && currentStatus.shouldShowRationale) {
        const shouldProceed = await this.showPermissionRationale(context);
        if (!shouldProceed) {
          return {
            granted: false,
            canAskAgain: true,
            shouldShowRationale: true,
            error: 'User declined to grant permission'
          };
        }
      }

      // Request the permission
      const result = await request(permission);
      
      return {
        granted: result === RESULTS.GRANTED,
        canAskAgain: result !== RESULTS.BLOCKED,
        shouldShowRationale: result === RESULTS.DENIED,
        error: undefined
      };

    } catch (error) {
      console.error(`Error requesting ${type} permission:`, error);
      return {
        granted: false,
        canAskAgain: false,
        shouldShowRationale: false,
        error: `Failed to request ${type} permission: ${error}`
      };
    }
  }

  // Show permission rationale dialog
  private showPermissionRationale(context: PermissionContext): Promise<boolean> {
    return new Promise((resolve) => {
      const importanceText = {
        required: 'This permission is required for the app to function properly.',
        recommended: 'This permission is recommended for the best experience.',
        optional: 'This permission is optional but adds useful features.'
      };

      Alert.alert(
        context.title,
        `${context.message}\n\n${importanceText[context.importance]}`,
        [
          {
            text: 'Not Now',
            style: 'cancel',
            onPress: () => resolve(false)
          },
          {
            text: 'Allow',
            style: 'default',
            onPress: () => resolve(true)
          }
        ],
        { cancelable: true, onDismiss: () => resolve(false) }
      );
    });
  }

  // Handle blocked permission
  private handleBlockedPermission(
    type: string,
    context: PermissionContext
  ): Promise<SafePermissionResult> {
    return new Promise((resolve) => {
      Alert.alert(
        `${context.title} Blocked`,
        `${context.feature} is currently disabled because permission was denied. You can enable it in your device settings to unlock this feature.`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve({
              granted: false,
              canAskAgain: false,
              shouldShowRationale: false,
              error: 'Permission blocked by user'
            })
          },
          {
            text: 'Open Settings',
            style: 'default',
            onPress: () => {
              openSettings().catch(err => {
                console.error('Failed to open settings:', err);
              });
              resolve({
                granted: false,
                canAskAgain: false,
                shouldShowRationale: false,
                error: 'Permission blocked - user directed to settings'
              });
            }
          }
        ],
        { cancelable: true, onDismiss: () => resolve({
          granted: false,
          canAskAgain: false,
          shouldShowRationale: false,
          error: 'Permission blocked by user'
        }) }
      );
    });
  }

  // Request multiple permissions with proper error handling
  async requestMultiplePermissions(
    types: string[],
    showRationale: boolean = true
  ): Promise<Record<string, SafePermissionResult>> {
    const results: Record<string, SafePermissionResult> = {};

    for (const type of types) {
      try {
        results[type] = await this.requestPermission(type, showRationale);
        
        // Small delay between requests to avoid overwhelming user
        if (types.indexOf(type) < types.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (error) {
        console.error(`Failed to request ${type} permission:`, error);
        results[type] = {
          granted: false,
          canAskAgain: false,
          shouldShowRationale: false,
          error: `Exception during ${type} permission request`
        };
      }
    }

    return results;
  }

  // Safe way to request permission for a specific feature
  async requestPermissionForFeature(
    feature: 'location' | 'voice' | 'camera' | 'activity' | 'contacts' | 'phone' | 'storage',
    context?: string
  ): Promise<SafePermissionResult> {
    console.log(`🛡️ Safely requesting ${feature} permission${context ? ` for ${context}` : ''}`);

    try {
      const result = await this.requestPermission(feature, true);
      
      if (result.granted) {
        console.log(`✅ ${feature} permission granted`);
      } else {
        console.log(`❌ ${feature} permission denied: ${result.error || 'User denied'}`);
      }

      return result;
    } catch (error) {
      console.error(`💥 Error requesting ${feature} permission:`, error);
      return {
        granted: false,
        canAskAgain: false,
        shouldShowRationale: false,
        error: `Unexpected error requesting ${feature} permission`
      };
    }
  }

  // Get permission status summary for debugging
  async getPermissionSummary(): Promise<Record<string, SafePermissionResult>> {
    const permissionTypes = ['location', 'activity', 'microphone', 'camera', 'contacts', 'phone', 'storage'];
    const summary: Record<string, SafePermissionResult> = {};

    for (const type of permissionTypes) {
      try {
        summary[type] = await this.checkPermission(type);
      } catch (error) {
        console.error(`Error checking ${type} permission:`, error);
        summary[type] = {
          granted: false,
          canAskAgain: false,
          shouldShowRationale: false,
          error: `Failed to check ${type}`
        };
      }
    }

    return summary;
  }
}

export default SafePermissionService.getInstance();