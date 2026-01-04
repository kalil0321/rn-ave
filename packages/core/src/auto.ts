/**
 * Auto-initialization module for rn-ave
 *
 * Simply import this module to automatically enable the Inspector:
 * ```
 * import '@rn-ave/core/auto';
 * ```
 *
 * This module:
 * 1. Installs React DevTools hook early
 * 2. Wraps AppRegistry to inject Inspector provider automatically
 *
 * Only Cursor editor is supported.
 */

import { installHook } from './fiber/hook';
import { wrapAppRegistry } from './appRegistry';

// Only run in development mode
if (typeof __DEV__ !== 'undefined' && __DEV__) {
  // 1. Install React DevTools hook FIRST (critical timing)
  //    This must happen before React Native initializes
  try {
    installHook();
  } catch (error) {
    // Silent fail
  }

  // 2. Wrap AppRegistry to auto-inject Inspector
  //    This must happen before any AppRegistry.registerComponent calls
  wrapAppRegistry();
} else {
  // Production mode - do nothing
}

// Export nothing - this is a side-effect module
export {};
