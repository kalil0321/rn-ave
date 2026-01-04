import React from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Text,
} from 'react-native';

interface InspectorOverlayProps {
  isActive: boolean;
  onTapAtPosition: (x: number, y: number) => void;
}

/**
 * InspectorOverlay displays a semi-transparent overlay when inspect mode is active.
 * Tapping anywhere triggers coordinate-based element detection.
 */
export function InspectorOverlay({ isActive, onTapAtPosition }: InspectorOverlayProps) {
  console.log('[rn-ave] InspectorOverlay render, isActive:', isActive);
  
  if (!isActive) return null;

  const handlePress = (event: any) => {
    const { pageX, pageY } = event.nativeEvent;
    console.log('\n🎯 [rn-ave] InspectorOverlay handlePress');
    console.log('  pageX:', pageX, 'pageY:', pageY);
    onTapAtPosition(pageX, pageY);
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-only">
      <Pressable style={styles.overlay} onPress={handlePress}>
        <View style={styles.hint}>
          <Text style={styles.hintText}>Tap any element to inspect</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 122, 255, 0.08)',
  },
  hint: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  hintText: {
    backgroundColor: '#1C1C1E',
    color: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    fontSize: 14,
    fontWeight: '600',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 1,
    borderColor: '#3A3A3C',
  },
});
