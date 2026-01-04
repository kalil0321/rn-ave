# @rn-ave/babel-plugin 🗺️

Babel plugin for `rn-ave`. It injects source file paths, line numbers, and column positions into your JSX elements, enabling precise visual editing with AI agents.

## Installation

```bash
npm install @rn-ave/babel-plugin --save-dev
```

## Usage

Add the plugin to your `babel.config.js`. If you don't have one, create it in your project root:

```javascript
module.exports = {
  // If using Expo, use 'babel-preset-expo'
  // If using Bare React Native, use 'module:metro-react-native-babel-preset'
  presets: ['babel-preset-expo'], 
  plugins: [
    [
      '@rn-ave/babel-plugin',
      {
        // rootDir helps resolve absolute paths correctly
        rootDir: __dirname,
      },
    ],
  ],
};
```

## Features

- **Source Mapping**: Adds a hidden `__rnAve` prop to every JSX element in your project.
- **Safety**: Automatically skips `node_modules` and `React.Fragment` to avoid runtime errors and bloat.
- **Developer Focused**: Intended for development use; ensure it is only active in development environments if you want to minimize production bundle size.
