import { PanResponder, type PanResponderInstance } from 'react-native';
import type { GestureConfig, Position } from '../types';

/**
 * Creates a PanResponder for long press detection
 * Simpler approach that doesn't require react-native-gesture-handler
 */
export function createGestureDetector(config: GestureConfig): PanResponderInstance {
  const { longPressDuration = 500, onElementSelected } = config;

  let pressTimer: ReturnType<typeof setTimeout> | null = null;
  let startPosition: Position = { x: 0, y: 0 };
  let hasTriggered = false;

  return PanResponder.create({
    // Intercept all touches
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => false,

    onPanResponderGrant: (evt) => {
      const { pageX, pageY } = evt.nativeEvent;
      startPosition = { x: pageX, y: pageY };
      hasTriggered = false;

      // Start timer for long press
      pressTimer = setTimeout(() => {
        if (!hasTriggered) {
          hasTriggered = true;
          // For now, we'll need to get the native tag from the event
          // This is a limitation - we might need a native module for proper hit testing
          // For MVP, we can use a workaround by adding touch handlers to components
          onElementSelected(0, { x: pageX, y: pageY });
        }
      }, longPressDuration);
    },

    onPanResponderMove: (evt) => {
      const { pageX, pageY } = evt.nativeEvent;
      const distance = Math.sqrt(
        Math.pow(pageX - startPosition.x, 2) +
        Math.pow(pageY - startPosition.y, 2)
      );

      // Cancel if finger moved too far (more than 10px)
      if (distance > 10 && pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
        hasTriggered = false;
      }
    },

    onPanResponderRelease: () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
      hasTriggered = false;
    },

    onPanResponderTerminate: () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
      hasTriggered = false;
    },
  });
}

/**
 * Simplified gesture detector that uses callback refs
 * This approach allows us to track which element was pressed
 */
export interface SimplePressDetector {
  onPressIn: (nativeTag: number) => void;
  onPressOut: () => void;
  isActive: boolean;
}

export function createSimplePressDetector(
  onLongPress: (nativeTag: number) => void,
  duration: number = 500
): SimplePressDetector {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let currentTag: number | null = null;

  return {
    onPressIn: (nativeTag: number) => {
      currentTag = nativeTag;
      timer = setTimeout(() => {
        if (currentTag !== null) {
          onLongPress(currentTag);
        }
      }, duration);
    },

    onPressOut: () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      currentTag = null;
    },

    get isActive() {
      return timer !== null;
    },
  };
}
