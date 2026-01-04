/**
 * AppRegistry wrapper to automatically inject Inspector provider
 * around registered React Native components
 */

import { AppRegistry } from 'react-native';
import React from 'react';
import { RNAVEProvider } from './provider';

// Track if we've already wrapped AppRegistry (hot reload protection)
let isWrapped = false;

/**
 * Wrap AppRegistry.registerComponent to automatically inject RNAVEProvider
 *
 * This allows users to enable the inspector with a single import statement,
 * without manually wrapping their app component.
 */
export function wrapAppRegistry() {
  // Prevent double-wrapping on hot reload
  if (isWrapped) {
    return;
  }

  isWrapped = true;

  // Store original registerComponent method
  const originalRegister = AppRegistry.registerComponent;

  // Replace with our wrapper
  AppRegistry.registerComponent = function (
    appKey: string,
    componentProvider: () => React.ComponentType<any>
  ) {
    
    // Create a wrapped component provider
    const wrappedProvider = () => {
      const OriginalComponent = componentProvider();

      // Create the wrapped component with Inspector
      const WrappedComponent = (props: any) => {
        return React.createElement(
          RNAVEProvider,
          null,
          React.createElement(OriginalComponent, props)
        );
      };

      // Preserve display name for React DevTools debugging
      const originalName = OriginalComponent.displayName || OriginalComponent.name || 'Component';
      WrappedComponent.displayName = `RNAVE(${originalName})`;

      return WrappedComponent;
    };

    // Preserve the original component provider's name
    Object.defineProperty(wrappedProvider, 'name', {
      value: componentProvider.name || 'ComponentProvider',
      writable: false,
    });

    // Call the original registerComponent with our wrapped version
    return originalRegister.call(this, appKey, wrappedProvider);
  };
}
