/**
 * usePermissions Hook
 * Provides safe permission handling for React Native components
 */

import { useState, useEffect, useCallback } from 'react';
import SafePermissionService, { SafePermissionResult } from '../services/safePermissionService';

export interface UsePermissionsResult {
  // Permission states
  permissions: Record<string, SafePermissionResult>;
  isLoading: boolean;
  
  // Functions
  requestPermission: (type: string, showRationale?: boolean) => Promise<SafePermissionResult>;
  requestMultiple: (types: string[], showRationale?: boolean) => Promise<Record<string, SafePermissionResult>>;
  checkPermission: (type: string) => Promise<SafePermissionResult>;
  refreshPermissions: () => Promise<void>;
  
  // Feature-specific helpers
  requestLocationPermission: () => Promise<SafePermissionResult>;
  requestVoicePermission: () => Promise<SafePermissionResult>;
  requestCameraPermission: () => Promise<SafePermissionResult>;
  requestActivityPermission: () => Promise<SafePermissionResult>;
}

export const usePermissions = (initialTypes?: string[]): UsePermissionsResult => {
  const [permissions, setPermissions] = useState<Record<string, SafePermissionResult>>({});
  const [isLoading, setIsLoading] = useState(false);

  // Initialize permissions on mount
  useEffect(() => {
    if (initialTypes && initialTypes.length > 0) {
      checkMultiplePermissions(initialTypes);
    }
  }, []);

  // Check multiple permissions
  const checkMultiplePermissions = useCallback(async (types: string[]) => {
    setIsLoading(true);
    try {
      const results: Record<string, SafePermissionResult> = {};
      
      for (const type of types) {
        try {
          results[type] = await SafePermissionService.checkPermission(type);
        } catch (error) {
          console.error(`Error checking ${type} permission:`, error);
          results[type] = {
            granted: false,
            canAskAgain: false,
            shouldShowRationale: false,
            error: `Failed to check ${type} permission`
          };
        }
      }
      
      setPermissions(prev => ({ ...prev, ...results }));
    } catch (error) {
      console.error('Error checking multiple permissions:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Request a single permission
  const requestPermission = useCallback(async (
    type: string, 
    showRationale: boolean = true
  ): Promise<SafePermissionResult> => {
    setIsLoading(true);
    try {
      const result = await SafePermissionService.requestPermission(type, showRationale);
      
      // Update state
      setPermissions(prev => ({
        ...prev,
        [type]: result
      }));
      
      return result;
    } catch (error) {
      console.error(`Error requesting ${type} permission:`, error);
      const errorResult: SafePermissionResult = {
        granted: false,
        canAskAgain: false,
        shouldShowRationale: false,
        error: `Exception during ${type} permission request`
      };
      
      setPermissions(prev => ({
        ...prev,
        [type]: errorResult
      }));
      
      return errorResult;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Request multiple permissions
  const requestMultiple = useCallback(async (
    types: string[], 
    showRationale: boolean = true
  ): Promise<Record<string, SafePermissionResult>> => {
    setIsLoading(true);
    try {
      const results = await SafePermissionService.requestMultiplePermissions(types, showRationale);
      
      // Update state
      setPermissions(prev => ({
        ...prev,
        ...results
      }));
      
      return results;
    } catch (error) {
      console.error('Error requesting multiple permissions:', error);
      const errorResults: Record<string, SafePermissionResult> = {};
      
      types.forEach(type => {
        errorResults[type] = {
          granted: false,
          canAskAgain: false,
          shouldShowRationale: false,
          error: `Exception during ${type} permission request`
        };
      });
      
      setPermissions(prev => ({ ...prev, ...errorResults }));
      return errorResults;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Check a single permission
  const checkPermission = useCallback(async (type: string): Promise<SafePermissionResult> => {
    try {
      const result = await SafePermissionService.checkPermission(type);
      
      // Update state
      setPermissions(prev => ({
        ...prev,
        [type]: result
      }));
      
      return result;
    } catch (error) {
      console.error(`Error checking ${type} permission:`, error);
      const errorResult: SafePermissionResult = {
        granted: false,
        canAskAgain: false,
        shouldShowRationale: false,
        error: `Failed to check ${type} permission`
      };
      
      setPermissions(prev => ({
        ...prev,
        [type]: errorResult
      }));
      
      return errorResult;
    }
  }, []);

  // Refresh all permissions
  const refreshPermissions = useCallback(async () => {
    const currentTypes = Object.keys(permissions);
    if (currentTypes.length > 0) {
      await checkMultiplePermissions(currentTypes);
    }
  }, [permissions, checkMultiplePermissions]);

  // Feature-specific helpers
  const requestLocationPermission = useCallback(async (): Promise<SafePermissionResult> => {
    return await requestPermission('location', true);
  }, [requestPermission]);

  const requestVoicePermission = useCallback(async (): Promise<SafePermissionResult> => {
    return await requestPermission('microphone', true);
  }, [requestPermission]);

  const requestCameraPermission = useCallback(async (): Promise<SafePermissionResult> => {
    return await requestPermission('camera', true);
  }, [requestPermission]);

  const requestActivityPermission = useCallback(async (): Promise<SafePermissionResult> => {
    return await requestPermission('activity', true);
  }, [requestPermission]);

  return {
    permissions,
    isLoading,
    requestPermission,
    requestMultiple,
    checkPermission,
    refreshPermissions,
    requestLocationPermission,
    requestVoicePermission,
    requestCameraPermission,
    requestActivityPermission,
  };
};

// Specific hooks for common permission combinations
export const useLocationPermission = () => {
  const { permissions, requestLocationPermission, checkPermission, isLoading } = usePermissions(['location']);
  
  return {
    locationPermission: permissions.location,
    requestLocationPermission,
    checkLocationPermission: () => checkPermission('location'),
    isLoading,
    hasLocationPermission: permissions.location?.granted || false,
  };
};

export const useVoicePermission = () => {
  const { permissions, requestVoicePermission, checkPermission, isLoading } = usePermissions(['microphone']);
  
  return {
    voicePermission: permissions.microphone,
    requestVoicePermission,
    checkVoicePermission: () => checkPermission('microphone'),
    isLoading,
    hasVoicePermission: permissions.microphone?.granted || false,
  };
};

export const useCameraPermission = () => {
  const { permissions, requestCameraPermission, checkPermission, isLoading } = usePermissions(['camera']);
  
  return {
    cameraPermission: permissions.camera,
    requestCameraPermission,
    checkCameraPermission: () => checkPermission('camera'),
    isLoading,
    hasCameraPermission: permissions.camera?.granted || false,
  };
};

export const useActivityPermission = () => {
  const { permissions, requestActivityPermission, checkPermission, isLoading } = usePermissions(['activity']);
  
  return {
    activityPermission: permissions.activity,
    requestActivityPermission,
    checkActivityPermission: () => checkPermission('activity'),
    isLoading,
    hasActivityPermission: permissions.activity?.granted || false,
  };
};

export default usePermissions;