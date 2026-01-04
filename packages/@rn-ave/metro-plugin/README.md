# @rn-ave/metro-plugin

Metro plugin for `rn-ave`. Enables "Open in Cursor" functionality.

## Installation

```bash
npm install @rn-ave/metro-plugin
```

## Usage

Add the plugin to your `metro.config.js`. If you don't have one, create it in your project root:

```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config'); // or 'metro-config'
const { withAVE } = require('@rn-ave/metro-plugin');

const config = getDefaultConfig(__dirname);

module.exports = withAVE(config);
```

## Features

- **Cursor Bridge**: Opens Cursor deeplinks from the host machine (useful for simulators).
- **File Opening**: Standard endpoint for opening files at specific lines.
