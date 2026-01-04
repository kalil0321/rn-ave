import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  UIManager,
  Platform,
} from 'react-native';
import type { SelectedElement, Bounds, BoxModelValues, BoxModelEdges } from '../types';
import { InfoTooltip } from './tooltip';

type AgentType = 'claude-code' | 'cursor' | 'opencode';

// Box model colors matching RN inspector
const COLORS = {
  margin: 'rgba(246, 178, 107, 0.65)',   // Coral/orange
  padding: 'rgba(147, 196, 125, 0.65)',  // Green
  content: 'rgba(111, 168, 220, 0.65)',  // Blue
};

interface HighlightOverlayProps {
  selectedElement: SelectedElement | null;
  onDismiss: () => void;
  onSendToAgent?: (agentType: AgentType, prompt?: string) => Promise<{ success: boolean; error?: string }>;
  onOpenInEditor?: () => void;
}

// Default edges (all zeros)
const defaultEdges = (): BoxModelEdges => ({ top: 0, right: 0, bottom: 0, left: 0 });

/**
 * Box Model Overlay - renders the margin/padding/content visualization
 * directly on the selected element (colors only, no labels)
 */
function BoxModelOverlay({ 
  bounds, 
  boxModel 
}: { 
  bounds: Bounds; 
  boxModel?: BoxModelValues;
}) {
  const margin = boxModel?.margin ?? defaultEdges();
  const padding = boxModel?.padding ?? defaultEdges();

  // Calculate layer dimensions
  // Margin layer extends OUTSIDE the element bounds
  const marginLayer = {
    left: bounds.x - margin.left,
    top: bounds.y - margin.top,
    width: bounds.width + margin.left + margin.right,
    height: bounds.height + margin.top + margin.bottom,
  };

  // Content layer is INSIDE the element, after padding
  const contentLayer = {
    left: bounds.x + padding.left,
    top: bounds.y + padding.top,
    width: Math.max(0, bounds.width - padding.left - padding.right),
    height: Math.max(0, bounds.height - padding.top - padding.bottom),
  };

  // Check if we have any margin or padding to show
  const hasMargin = margin.top > 0 || margin.right > 0 || margin.bottom > 0 || margin.left > 0;
  const hasPadding = padding.top > 0 || padding.right > 0 || padding.bottom > 0 || padding.left > 0;

  return (
    <>
      {/* MARGIN LAYER - Coral/Orange strips (no labels) */}
      {hasMargin && (
        <>
          {margin.top > 0 && (
            <View 
              style={[styles.layer, {
                backgroundColor: COLORS.margin,
                left: marginLayer.left,
                top: marginLayer.top,
                width: marginLayer.width,
                height: margin.top,
              }]} 
              pointerEvents="none"
            />
          )}
          {margin.bottom > 0 && (
            <View 
              style={[styles.layer, {
                backgroundColor: COLORS.margin,
                left: marginLayer.left,
                top: bounds.y + bounds.height,
                width: marginLayer.width,
                height: margin.bottom,
              }]} 
              pointerEvents="none"
            />
          )}
          {margin.left > 0 && (
            <View 
              style={[styles.layer, {
                backgroundColor: COLORS.margin,
                left: marginLayer.left,
                top: bounds.y,
                width: margin.left,
                height: bounds.height,
              }]} 
              pointerEvents="none"
            />
          )}
          {margin.right > 0 && (
            <View 
              style={[styles.layer, {
                backgroundColor: COLORS.margin,
                left: bounds.x + bounds.width,
                top: bounds.y,
                width: margin.right,
                height: bounds.height,
              }]} 
              pointerEvents="none"
            />
          )}
        </>
      )}

      {/* PADDING LAYER - Green strips (no labels) */}
      {hasPadding && (
        <>
          {padding.top > 0 && (
            <View 
              style={[styles.layer, {
                backgroundColor: COLORS.padding,
                left: bounds.x,
                top: bounds.y,
                width: bounds.width,
                height: padding.top,
              }]} 
              pointerEvents="none"
            />
          )}
          {padding.bottom > 0 && (
            <View 
              style={[styles.layer, {
                backgroundColor: COLORS.padding,
                left: bounds.x,
                top: bounds.y + bounds.height - padding.bottom,
                width: bounds.width,
                height: padding.bottom,
              }]} 
              pointerEvents="none"
            />
          )}
          {padding.left > 0 && (
            <View 
              style={[styles.layer, {
                backgroundColor: COLORS.padding,
                left: bounds.x,
                top: bounds.y + padding.top,
                width: padding.left,
                height: Math.max(0, bounds.height - padding.top - padding.bottom),
              }]} 
              pointerEvents="none"
            />
          )}
          {padding.right > 0 && (
            <View 
              style={[styles.layer, {
                backgroundColor: COLORS.padding,
                left: bounds.x + bounds.width - padding.right,
                top: bounds.y + padding.top,
                width: padding.right,
                height: Math.max(0, bounds.height - padding.top - padding.bottom),
              }]} 
              pointerEvents="none"
            />
          )}
        </>
      )}

      {/* CONTENT LAYER - Blue */}
      <View 
        style={[styles.layer, {
          backgroundColor: COLORS.content,
          left: contentLayer.left,
          top: contentLayer.top,
          width: contentLayer.width,
          height: contentLayer.height,
        }]} 
        pointerEvents="none"
      />
    </>
  );
}

export function HighlightOverlay({
  selectedElement,
  onDismiss,
  onSendToAgent,
  onOpenInEditor,
}: HighlightOverlayProps) {
  const [bounds, setBounds] = useState<Bounds | null>(null);

  useEffect(() => {
    if (!selectedElement) {
      setBounds(null);
      return;
    }

    // Try to measure the element
    const { nativeTag } = selectedElement;

    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      UIManager.measureInWindow(
        nativeTag,
        (x, y, width, height) => {
          setBounds({ x, y, width, height });
        }
      );
    }
  }, [selectedElement]);

  if (!selectedElement) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Box Model Visualization - rendered on the element */}
      {bounds && (
        <BoxModelOverlay 
          bounds={bounds} 
          boxModel={selectedElement.componentInfo.boxModel} 
        />
      )}

      {/* Info tooltip */}
      <InfoTooltip
        componentInfo={selectedElement.componentInfo}
        bounds={bounds}
        onDismiss={onDismiss}
        onSendToAgent={onSendToAgent}
        onOpenInEditor={onOpenInEditor}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
  },
});
