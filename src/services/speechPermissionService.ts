import { Platform, PermissionsAndroid, Alert, Linking } from 'react-native';
import { SpeechPermissionStatus, SpeechErrorCode } from '../types/speech';

class SpeechPermissionService {
  private permissionStatus: SpeechPermissionStatus = {
    granted: false,
    canAsk: true,
    blocked: false,
  };

  async checkPermission(): Promise<SpeechPermissionStatus> {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        );
        
        this.permissionStatus = {
          granted,
          canAsk: !granted,
          blocked: false,
        };
      } else {
        // iOS - We'll handle this with the Voice library's built-in permission handling
        // For now, assume permission needs to be requested
        this.permissionStatus = {
          granted: false,
          canAsk: true,
          blocked: false,
        };
      }
      
      return this.permissionStatus;
    } catch (error) {
      console.error('Error checking speech permission:', error);
      return {
        granted: false,
        canAsk: true,
        blocked: false,
      };
    }
  }

  async requestPermission(): Promise<boolean> {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'Trivana needs access to your microphone to convert speech to text for journal entries.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );

        const isGranted = granted === PermissionsAndroid.RESULTS.GRANTED;
        
        this.permissionStatus = {
          granted: isGranted,
          canAsk: granted !== PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
          blocked: granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
        };

        return isGranted;
      } else {
        // iOS permissions are handled by the Voice library
        // We'll return true here and let the Voice library handle the permission request
        return true;
      }
    } catch (error) {
      console.error('Error requesting speech permission:', error);
      this.permissionStatus = {
        granted: false,
        canAsk: false,
        blocked: true,
      };
      return false;
    }
  }

  async handlePermissionDenied(): Promise<void> {
    if (this.permissionStatus.blocked) {
      Alert.alert(
        'Microphone Permission Required',
        'Speech-to-text functionality requires microphone access. Please enable it in your device settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Open Settings', 
            onPress: () => Linking.openSettings() 
          }
        ]
      );
    } else if (this.permissionStatus.canAsk) {
      Alert.alert(
        'Microphone Permission',
        'To use speech-to-text for your journal entries, please grant microphone permission.',
        [
          { text: 'Not Now', style: 'cancel' },
          { 
            text: 'Grant Permission', 
            onPress: () => this.requestPermission() 
          }
        ]
      );
    }
  }

  getPermissionStatus(): SpeechPermissionStatus {
    return this.permissionStatus;
  }

  async ensurePermission(): Promise<boolean> {
    const status = await this.checkPermission();
    
    if (status.granted) {
      return true;
    }
    
    if (status.canAsk) {
      return await this.requestPermission();
    }
    
    await this.handlePermissionDenied();
    return false;
  }

  getErrorForPermissionStatus(): SpeechErrorCode | null {
    if (this.permissionStatus.blocked) {
      return SpeechErrorCode.PERMISSION_DENIED;
    }
    return null;
  }
}

export default new SpeechPermissionService();