# rn-ave 🚀

> **React Native Agent Visual Edit** - Tap any component and let AI edit it for you.

`rn-ave` bridges your React Native app with AI coding agents. Select a component visually, describe what you want changed, and watch AI agents modify your code automatically.

## 📺 What is AVE?

**A**gent **V**isual **E**dit is a new way to develop React Native apps:

1. **Tap** any component in your running app (Simulator or Device).
2. **Navigate** through the component hierarchy with built-in breadcrumbs.
3. **Describe** what you want: "make this button red", "add a loading state", or "center this text".
4. **Send** to your AI agent (**OpenCode**, **Claude Code**, or **Cursor**).
5. **Watch** the agent edit your code automatically in real-time.

## ✨ Features

- **Visual Selection**: Highlight any component and see its box model (margin, padding).
- **Component Breadcrumbs**: Navigate from the tapped element up to the root caller (Usage vs Definition).
- **AI Agent Integration**: Native support for **OpenCode**, **Claude Code**, and **Cursor**.
- **Auto Context**: Agents receive absolute file paths, line numbers, props, hierarchy, and JSX previews.
- **Open in Cursor**: Jump to the exact source code line with one tap.
- **Dev Only**: Zero overhead in production; automatically disabled in release builds.

---

## 🚀 Quick Start

### 1. Installation

Install the core library, the Babel plugin (for source mapping), and the Metro plugin (for editor support):

```bash
npm install @rn-ave/core @rn-ave/babel-plugin @rn-ave/metro-plugin --save-dev
```

### 2. Setup

#### **A. Configure Babel**
Add the plugin to your `babel.config.js`. This allows `rn-ave` to know exactly where your components are defined.

> **Note:** If you don't have a `babel.config.js` in your root, create one with the following content:

```javascript
// babel.config.js
module.exports = {
  presets: ['babel-preset-expo'], // or 'module:metro-react-native-babel-preset'
  plugins: [
    ['@rn-ave/babel-plugin', { rootDir: __dirname }]
  ],
};
```

#### **B. Configure Metro**
Wrap your configuration in `withAVE` to enable the "Open in Editor" bridge.

> **Note:** If you don't have a `metro.config.js` in your root, create one with the following content:

```javascript
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config'); // or 'metro-config'
const { withAVE } = require('@rn-ave/metro-plugin');

const config = getDefaultConfig(__dirname);

module.exports = withAVE(config);
```

#### **C. Initialize in your App**
Import the auto-initializer at the **very top** of your entry file.

**For standard Expo or React Native projects:**
Add to `App.tsx` or `index.js`:

```typescript
// App.tsx or index.js
import '@rn-ave/core/auto';
```

**For Expo Router projects:**

1. **Create a root `index.js` file:**  
Place this at the root of your project.

```javascript
// index.js
import '@rn-ave/core/auto';
import 'expo-router/entry';
```

2. **Update your `package.json`:**  
Set the `"main"` field to `"index.js"` like so:

```json
"main": "index.js"
```

This ensures your app entrypoint initializes `rn-ave` correctly with Expo Router.

### 3. Run an Agent Server

`rn-ave` needs a local bridge server to talk to your AI agents. **Run this in your project root:**

```bash
# For OpenCode (Recommended)
npx @rn-ave/opencode

# Or specify a model
npx @rn-ave/opencode --model google/gemini-3-flash
```

---

## 🛠 Usage

1. Start your React Native app.
2. Tap the floating **🔍** button to enable inspection mode.
3. Tap any component on your screen.
4. Use the **Breadcrumbs** at the top of the tooltip to select the right level (e.g., select `Button` instead of `Text` to edit the caller).
5. Enter your request in the **AI Prompt** box.
6. Tap **OpenCode**, **Claude**, or **Cursor**.
7. Watch your terminal—the agent will start modifying your files!

---

## 📦 Packages

| Package | Description |
|---------|-------------|
| [`@rn-ave/core`](./packages/core) | Main UI, box model overlay, and context extraction. |
| [`@rn-ave/babel-plugin`](./packages/babel-plugin) | Injects source locations into JSX for precise editing. |
| [`@rn-ave/metro-plugin`](./packages/@rn-ave/metro-plugin) | Handles file opening and editor deep-linking. |
| [`@rn-ave/opencode`](./packages/@rn-ave/opencode) | Dedicated server for the [OpenCode](https://opencode.ai) AI agent. |

---

## 💡 Pro Tips

- **Breadcrumbs**: If you tap a piece of text inside a custom `Card` component, the breadcrumbs will show `Text › View › Card`. Select `Card` if you want to modify how the card is used, or `Text` to modify the card's internal implementation.
- **Open in Editor**: Tapping the `</>` icon next to the component name will immediately open that file at the correct line in **Cursor**.
- **Model Selection**: The OpenCode server defaults to `gemini-3-flash`, but you can pass any model supported by the OpenCode SDK using the `--model` flag.

---

## 📄 License

MIT © [kalil0321](https://github.com/kalil0321)
