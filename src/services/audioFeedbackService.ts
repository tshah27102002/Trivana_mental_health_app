import { Platform, NativeModules } from 'react-native';

class AudioFeedbackService {
  private isEnabled = true;

  setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
  }

  async playStartSound() {
    if (!this.isEnabled) return;
    
    try {
      console.log('🔊 Playing start recording sound');
      
      if (Platform.OS === 'android') {
        // Use Android system sounds
        const { SystemSounds } = NativeModules;
        if (SystemSounds && SystemSounds.playSystemSound) {
          SystemSounds.playSystemSound('notification_sound_default');
        }
      } else if (Platform.OS === 'ios') {
        // Use iOS system sounds
        const { AudioServicesPlaySystemSound } = NativeModules;
        if (AudioServicesPlaySystemSound) {
          // System sound ID 1013 is a short beep
          AudioServicesPlaySystemSound.playSystemSound(1013);
        }
      }
    } catch (error) {
      console.log('🔊 Could not play start sound:', error);
      // Fallback to console feedback
      console.log('🎵 *beep* Recording started!');
    }
  }

  async playStopSound() {
    if (!this.isEnabled) return;
    
    try {
      console.log('🔊 Playing stop recording sound');
      
      if (Platform.OS === 'android') {
        const { SystemSounds } = NativeModules;
        if (SystemSounds && SystemSounds.playSystemSound) {
          SystemSounds.playSystemSound('navigation_down');
        }
      } else if (Platform.OS === 'ios') {
        const { AudioServicesPlaySystemSound } = NativeModules;
        if (AudioServicesPlaySystemSound) {
          // System sound ID 1016 is a lower beep
          AudioServicesPlaySystemSound.playSystemSound(1016);
        }
      }
    } catch (error) {
      console.log('🔊 Could not play stop sound:', error);
      console.log('🎵 *boop* Recording stopped!');
    }
  }

  async playSuccessSound() {
    if (!this.isEnabled) return;
    
    try {
      console.log('🔊 Playing success sound');
      
      if (Platform.OS === 'android') {
        const { SystemSounds } = NativeModules;
        if (SystemSounds && SystemSounds.playSystemSound) {
          SystemSounds.playSystemSound('navigation_up');
        }
      } else if (Platform.OS === 'ios') {
        const { AudioServicesPlaySystemSound } = NativeModules;
        if (AudioServicesPlaySystemSound) {
          // System sound ID 1000 is a higher pitched beep
          AudioServicesPlaySystemSound.playSystemSound(1000);
        }
      }
    } catch (error) {
      console.log('🔊 Could not play success sound:', error);
      console.log('🎵 *ding* Text added successfully!');
    }
  }

  async playErrorSound() {
    if (!this.isEnabled) return;
    
    try {
      console.log('🔊 Playing error sound');
      
      if (Platform.OS === 'android') {
        const { SystemSounds } = NativeModules;
        if (SystemSounds && SystemSounds.playSystemSound) {
          SystemSounds.playSystemSound('notification_sound_default');
        }
      } else if (Platform.OS === 'ios') {
        const { AudioServicesPlaySystemSound } = NativeModules;
        if (AudioServicesPlaySystemSound) {
          // System sound ID 1006 is an error beep
          AudioServicesPlaySystemSound.playSystemSound(1006);
        }
      }
    } catch (error) {
      console.log('🔊 Could not play error sound:', error);
      console.log('🎵 *buzzer* Error occurred!');
    }
  }
}

export const audioFeedbackService = new AudioFeedbackService();