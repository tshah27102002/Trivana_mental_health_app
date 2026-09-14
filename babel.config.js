module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    '@babel/plugin-transform-export-namespace-from',
    'babel-plugin-transform-import-meta',
    'react-native-reanimated/plugin',
  ],
  overrides: [
    {
      test: /node_modules[\/]@xenova/,
      plugins: ['babel-plugin-transform-import-meta'],
    },
  ],
  env: {
    production: {
      plugins: ['transform-remove-console'],
    },
  },
};
