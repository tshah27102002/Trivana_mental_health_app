/**
 * @format
 */

// Polyfill TextDecoder/TextEncoder for Hermes (needed by @xenova/transformers)
import 'text-encoding-polyfill';

import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import BackgroundFetch from 'react-native-background-fetch';
import { headlessBackgroundFetchTask } from './src/services/ImprovedBackgroundCollectionService';

AppRegistry.registerComponent(appName, () => App);

// Register HeadlessJS task for cross-platform BackgroundFetch.
//
// iOS: BGTaskScheduler fires this even when the app is terminated.
// Android: WorkManager fires this when the periodic task runs while the JS
//          engine is dead (used as a safety-net under the foreground service).
//
// The task itself calls `ensureReady()` so the same code path that runs
// inside the live app also runs from a cold-start headless context.
BackgroundFetch.registerHeadlessTask(headlessBackgroundFetchTask);
