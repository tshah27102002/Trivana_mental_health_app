const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const path = require('path');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const defaultConfig = getDefaultConfig(__dirname);

// Preserve all default asset extensions, then explicitly add audio formats.
// The custom transformer.assetExts list was overriding Metro's defaults and
// dropping mp3/wav, which caused require('./file.mp3') to fail at bundle time.
const defaultAssetExts = defaultConfig.resolver?.assetExts ?? [];
const extraAssetExts = ['mp3', 'wav', 'bin', 'txt', 'wasm'];
const mergedAssetExts = [
  ...defaultAssetExts.filter(ext => !extraAssetExts.includes(ext)),
  ...extraAssetExts,
];

const config = {
  resolver: {
    // Block Metro from scanning backend directory
    blockList: [
      // Ignore backend directory and its node_modules
      new RegExp(`${path.resolve(__dirname, 'backend').replace(/[/\\]/g, '[/\\\\]')}[/\\\\].*`),
      // Also ignore any other common non-RN directories
      /.*\/backend\/.*$/,
      /.*\/server\/.*$/,
      /.*\/api\/.*$/,
      // Ignore backend node_modules specifically
      /.*\/backend\/node_modules\/.*$/,
    ],
    alias: {
      // Support for @xenova/transformers
      'sharp': false,
      'onnxruntime-node': 'onnxruntime-react-native',
      // Fix RxJS module resolution for react-native-sensors
      'rxjs/operators': 'rxjs/operators/index.js',
      'rxjs': 'rxjs/index.js',
    },
    sourceExts: ['jsx', 'js', 'ts', 'tsx', 'json', 'wasm'],
    // Explicitly list asset extensions so mp3/wav are never dropped.
    assetExts: mergedAssetExts,
  },
  transformer: {
    // Keep wasm support; audio formats are handled via resolver.assetExts above.
    assetExts: ['bin', 'txt', 'jpg', 'png', 'json', 'wasm', 'mp3', 'wav'],
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
  },
};

module.exports = mergeConfig(defaultConfig, config);
