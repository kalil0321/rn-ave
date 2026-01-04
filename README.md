<div align="center">
  <img src="./assets/banner.svg" alt="rn-ave banner" width="100%" />
</div>

# rn-ave

> **React Native Agent Visual Edit** - Tap any component and let AI edit it for you.

`rn-ave` bridges your React Native app with AI coding agents. Select a component visually, describe changes, and watch AI modify your code automatically.

<div align="center">
  <img src="./assets/rn-ave.gif" alt="rn-ave demo" width="80%" />
</div>

## Important Notice

**🚧 EXPERIMENTAL - DEVELOPMENT ONLY**

- **Active Development**: This tool is in early development and may have bugs or limitations.
- **Dev Environment Only**: Only use in development. **Remove from production builds.**

## 📺 How It Works

1. **Tap** any component in your running app
2. **Navigate** component hierarchy with breadcrumbs
3. **Describe** what you want changed
4. **Send** to agent (OpenCode, Claude Code)
5. **Watch** agent edits

## ✨ Features

- Visual component selection with box model overlay
- Component hierarchy navigation (Usage vs Definition)
- Agent integration (OpenCode & Claude Code)
- Auto context extraction (file paths, line numbers, props, JSX)
- One-tap "Open in Editor" functionality

---

## 🚀 Quick Start

### 1. Install

```bash
npm install @rn-ave/ave --save-dev
```

### 2. Configure Babel

Add to `babel.config.js`:

```javascript
module.exports = {
  presets: ['babel-preset-expo'], // or 'module:metro-react-native-babel-preset'
  plugins: [
    ['@rn-ave/babel-plugin', { rootDir: __dirname }]
  ],
};
```

### 3. Configure Metro

Add to `metro.config.js`:

```javascript
const { getDefaultConfig } = require('expo/metro-config');
const { withAVE } = require('@rn-ave/metro-plugin');

module.exports = withAVE(getDefaultConfig(__dirname));
```

### 4. Initialize

**Standard React Native/Expo:**
```typescript
// App.tsx
import '@rn-ave/core/auto';
```

**Expo Router:**
Create `index.js` in project root:
```javascript
import '@rn-ave/core/auto';
import 'expo-router/entry';
```
Then set `"main": "index.js"` in `package.json`.

### 5. Start Agent Server

**OpenCode:**
```bash
npx @rn-ave/opencode
# Or with custom model: npx @rn-ave/opencode --model google/gemini-3-flash
```

**Claude Code:**
```bash
npx @rn-ave/claude-code
```

---

## 🛠 Usage

1. Start your app and tap the **🔍** button
2. Tap any component on screen
3. Enter your request in the AI prompt box
4. Tap **OpenCode** or **Claude**
5. Watch the changes

## 📦 Packages

| Package | Description |
|---------|-------------|
| [`@rn-ave/ave`](./packages/@rn-ave/ave) | **Complete package** (includes core, babel-plugin, metro-plugin) |
| [`@rn-ave/core`](./packages/core) | UI overlay and context extraction |
| [`@rn-ave/babel-plugin`](./packages/babel-plugin) | Source location injection |
| [`@rn-ave/metro-plugin`](./packages/@rn-ave/metro-plugin) | Editor integration |
| [`@rn-ave/opencode`](./packages/@rn-ave/opencode) | [OpenCode](https://opencode.ai) agent server |
| [`@rn-ave/claude-code`](./packages/@rn-ave/claude-code) | [Claude Code](https://claude.com/claude-code) agent server |

## 💡 Tips

- **Breadcrumbs**: Navigate from tapped element up to root component. Select the level you want to edit (e.g., `Card` to edit usage, `Text` to edit internals).
- **Open in Editor**: Tap `</>` icon to jump to source in Cursor.
- **Custom Models**: OpenCode server supports `--model` flag (defaults to `opencode/grok-code`).

---

## 📄 License

MIT
