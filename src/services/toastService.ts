import { Alert, Vibration } from 'react-native';

export interface ToastConfig {
  title: string;
  message: string;
  type: 'success' | 'achievement' | 'streak' | 'points' | 'warning' | 'error';
  points?: number;
  icon?: string;
  duration?: number;
  vibrate?: boolean;
}

class ToastService {
  private activeToasts: Set<string> = new Set();

  show(configOrMessage: ToastConfig | string, type?: 'success' | 'error' | 'warning' | 'info') {
    // Support both old string interface and new object interface
    let config: ToastConfig;
    
    if (typeof configOrMessage === 'string') {
      config = {
        title: type === 'error' ? 'Error' : type === 'success' ? 'Success' : type === 'warning' ? 'Warning' : 'Info',
        message: configOrMessage,
        type: type || 'success'
      };
    } else {
      config = configOrMessage;
    }
    
    const toastId = Date.now().toString();
    
    // Prevent duplicate toasts
    if (this.activeToasts.has(config.title)) {
      return;
    }
    
    this.activeToasts.add(config.title);
    
    // Optional vibration
    if (config.vibrate !== false) {
      this.vibrate(config.type);
    }
    
    const { title, icon } = this.getTypeConfig(config.type, config);
    
    Alert.alert(
      title,
      config.message,
      [
        {
          text: 'OK',
          style: 'default',
          onPress: () => {
            this.activeToasts.delete(config.title);
          }
        }
      ],
      { 
        cancelable: true,
        onDismiss: () => {
          this.activeToasts.delete(config.title);
        }
      }
    );
    
    // Auto dismiss after duration
    setTimeout(() => {
      this.activeToasts.delete(config.title);
    }, config.duration || 3000);
  }

  private vibrate(type: ToastConfig['type']) {
    switch (type) {
      case 'achievement':
        Vibration.vibrate([0, 100, 50, 100, 50, 200]);
        break;
      case 'streak':
        Vibration.vibrate([0, 50, 100, 50]);
        break;
      case 'points':
        Vibration.vibrate([0, 50, 50, 50]);
        break;
      case 'success':
        Vibration.vibrate(100);
        break;
      case 'warning':
      case 'error':
        Vibration.vibrate([0, 200, 100, 200]);
        break;
      default:
        Vibration.vibrate(50);
    }
  }

  private getTypeConfig(type: ToastConfig['type'], config: ToastConfig) {
    switch (type) {
      case 'achievement':
        return {
          title: `🏆 ${config.title}`,
          icon: 'trophy'
        };
      case 'streak':
        return {
          title: `🔥 ${config.title}`,
          icon: 'flame'
        };
      case 'points':
        return {
          title: `⭐ +${config.points} Points!`,
          icon: 'star'
        };
      case 'success':
        return {
          title: `✅ ${config.title}`,
          icon: 'checkmark-circle'
        };
      case 'warning':
        return {
          title: `⚠️ ${config.title}`,
          icon: 'warning'
        };
      case 'error':
        return {
          title: `❌ ${config.title}`,
          icon: 'close-circle'
        };
      default:
        return {
          title: config.title,
          icon: config.icon || 'information-circle'
        };
    }
  }

  // Quick helper methods
  showPoints(points: number, activity: string) {
    this.show({
      title: 'Points Earned!',
      message: `Great job! You earned ${points} points for ${activity}. Keep up the amazing work! 🌟`,
      type: 'points',
      points,
      vibrate: true
    });
  }

  showStreak(streakCount: number) {
    const streakMessages = [
      'You\'re on fire! 🔥',
      'Incredible consistency! 💪',
      'Streak master! ⚡',
      'Unstoppable! 🚀',
      'Amazing dedication! 🌟'
    ];
    
    const message = streakMessages[Math.min(streakCount % streakMessages.length, streakMessages.length - 1)];
    
    this.show({
      title: `${streakCount} Day Streak!`,
      message: `${message} You've maintained your wellness streak for ${streakCount} days!`,
      type: 'streak',
      vibrate: true
    });
  }

  showAchievement(title: string, description: string) {
    this.show({
      title: 'Achievement Unlocked!',
      message: `🏆 ${title}\n\n${description}`,
      type: 'achievement',
      vibrate: true,
      duration: 5000
    });
  }

  showWeeklyReward(points: number, week: number) {
    this.show({
      title: 'Weekly Bonus!',
      message: `Congratulations! You've completed week ${week} and earned ${points} bonus points! 🎉`,
      type: 'achievement',
      points,
      vibrate: true,
      duration: 4000
    });
  }

  showMoodTracked(mood: string) {
    this.show({
      title: 'Mood Recorded',
      message: `Thanks for sharing that you're feeling ${mood}. Your emotional awareness is important! 💙`,
      type: 'success',
      vibrate: false,
      duration: 2000
    });
  }
}

export const toastService = new ToastService();