import React, { useState } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  Animated,
  PanResponder,
  Dimensions,
  View,
} from 'react-native';

interface InspectorButtonProps {
  isInspecting: boolean;
  onToggle: () => void;
}

const SearchIcon = ({ active }: { active: boolean }) => (
  <View style={styles.iconContainer}>
    <View style={[styles.lens, active && styles.lensActive]} />
    <View style={[styles.handle, active && styles.handleActive]} />
  </View>
);

export function InspectorButton({ isInspecting, onToggle }: InspectorButtonProps) {
  const [position] = useState(
    new Animated.ValueXY({ x: Dimensions.get('window').width - 70, y: 100 })
  );

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      position.setOffset({
        x: (position.x as any)._value,
        y: (position.y as any)._value,
      });
      position.setValue({ x: 0, y: 0 });
    },
    onPanResponderMove: Animated.event([null, { dx: position.x, dy: position.y }], {
      useNativeDriver: false,
    }),
    onPanResponderRelease: () => {
      position.flattenOffset();
    },
  });

  return (
    <Animated.View
      style={[styles.container, { transform: position.getTranslateTransform() }]}
      {...panResponder.panHandlers}
    >
      <TouchableOpacity
        style={[styles.button, isInspecting && styles.buttonActive]}
        onPress={onToggle}
        activeOpacity={0.8}
      >
        <SearchIcon active={isInspecting} />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 9999,
  },
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#3A3A3C',
  },
  buttonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
    shadowColor: '#007AFF',
    shadowOpacity: 0.5,
  },
  iconContainer: {
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lens: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    position: 'absolute',
    top: 0,
    left: 0,
  },
  lensActive: {
    borderColor: '#FFFFFF',
  },
  handle: {
    width: 2,
    height: 6,
    backgroundColor: '#FFFFFF',
    position: 'absolute',
    bottom: 1,
    right: 1,
    transform: [{ rotate: '-45deg' }],
  },
  handleActive: {
    backgroundColor: '#FFFFFF',
  },
});