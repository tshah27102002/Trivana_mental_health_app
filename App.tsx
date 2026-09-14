/**
 * Trivana - Mental Health Detection App
 * Built with React Native CLI
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import { StatusBar, Platform, LogBox } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Ignore specific warnings
LogBox.ignoreLogs([
  '`new NativeEventEmitter()` was called with a non-null argument without the required `addListener` method.',
  '`new NativeEventEmitter()` was called with a non-null argument without the required `removeListeners` method.',
  'Location request timed out',
  'Location error:',
  'API Request failed:'
]);
import { ThemeProvider, AuthProvider, ModelDownloadProvider } from './src/contexts';
import { SpeechProvider } from './src/contexts/SpeechContext';
import { RewardsProvider } from './src/contexts/RewardsContext';
import { GoalsProvider } from './src/contexts/GoalsContext';
import { UnifiedMLFeaturesProvider } from './src/contexts/UnifiedMLFeaturesContext';
import { DataCollectionProvider } from './src/contexts/DataCollectionContext';
import { WellnessCardProvider } from './src/contexts/WellnessCardContext';
import { ModelDownloadBanner } from './src/components/common';
import RootNavigator from './src/navigation';
import RewardToast, { ToastManager, ToastData } from './src/components/RewardToast';
import ExecutorchEmbeddingProvider from './src/components/ExecutorchEmbeddingProvider';

function App() {
  // Note: Permissions are now requested after user authentication and signup completion
  // This prevents asking for permissions before the user has even created an account

  // Toast state for global reward notifications
  const [toastVisible, setToastVisible] = useState(false);
  const [toastData, setToastData] = useState<ToastData | null>(null);

  useEffect(() => {
    // Subscribe to toast notifications
    const unsubscribe = ToastManager.subscribe((data: ToastData | null) => {
      if (data) {
        setToastData(data);
        setToastVisible(true);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleToastHide = () => {
    setToastVisible(false);
    setToastData(null);
  };

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <DataCollectionProvider>
          <UnifiedMLFeaturesProvider>
            <RewardsProvider>
            <GoalsProvider>
              <ThemeProvider>
                <WellnessCardProvider>
                <ModelDownloadProvider>
                  <SpeechProvider>
                    <ExecutorchEmbeddingProvider>
                      <StatusBar
                        translucent
                        backgroundColor="transparent"
                        barStyle={Platform.OS === 'ios' ? 'light-content' : 'light-content'}
                      />
                      <RootNavigator />
                      <ModelDownloadBanner />

                      {/* Global Reward Toast */}
                      {toastData && (
                        <RewardToast
                          visible={toastVisible}
                          data={toastData}
                          onHide={handleToastHide}
                        />
                      )}
                    </ExecutorchEmbeddingProvider>
                  </SpeechProvider>
                </ModelDownloadProvider>
                </WellnessCardProvider>
              </ThemeProvider>
            </GoalsProvider>
            </RewardsProvider>
          </UnifiedMLFeaturesProvider>
        </DataCollectionProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

export default App;
