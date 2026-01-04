import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, UIManager, findNodeHandle } from 'react-native';
import type {
  SelectedElement,
  ExtractedContext,
  Fiber,
} from './types';
import { installHook, getFiberRoot, debugHookState } from './fiber/hook';
import { collectAllHostFibers, findNearestComposite } from './fiber/traversal';
import { extractContext } from './context/extractor';
import { HighlightOverlay } from './overlay/highlight';
import { InspectorButton } from './components/InspectorButton';
import { InspectorOverlay } from './components/InspectorOverlay';
import { launchEditor } from './editor';
import { registerDevMenuToggle } from './devMenu';

interface MeasuredFiber {
  fiber: Fiber;
  bounds: { x: number; y: number; width: number; height: number };
}

interface RNAVEProviderProps {
  children: React.ReactNode;
}

/**
 * Internal provider component for rn-ave
 * This is used by auto-initialization only - not meant to be used directly
 */
export function RNAVEProvider({ children }: RNAVEProviderProps) {
  const [isInspecting, setIsInspecting] = useState(false);
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const [lastContext, setLastContext] = useState<ExtractedContext | null>(null);
  const containerRef = useRef<View>(null);

  // Install DevTools hook on mount
  useEffect(() => {
    installHook();
    
    // Debug: log hook state after a short delay
    setTimeout(() => {
      debugHookState();
    }, 1000);
  }, []);

  const enableInspector = useCallback(() => {
    setIsInspecting(true);
    debugHookState();
  }, []);

  const disableInspector = useCallback(() => {
    setIsInspecting(false);
    setSelectedElement(null);
  }, []);

  const toggleInspecting = useCallback(() => {
    if (isInspecting) {
      disableInspector();
    } else {
      enableInspector();
    }
  }, [isInspecting, enableInspector, disableInspector]);

  // Register dev menu toggle
  useEffect(() => {
    if (typeof __DEV__ !== 'undefined' && !__DEV__) return;
    registerDevMenuToggle(toggleInspecting);
  }, [toggleInspecting]);

  // Open in editor function - always uses Cursor
  const openInEditor = useCallback(async (sourceOverride?: any): Promise<boolean> => {
    console.log('\n📂 [rn-ave] openInEditor called');
    
    const source = sourceOverride || lastContext?.source;
    console.log('  source to open:', source);
    
    if (!source) {
      console.log('  ERROR: No source location available');
      return false;
    }

    return launchEditor({
      source,
      editor: 'cursor',
    });
  }, [lastContext]);

  /**
   * Find the element at tap coordinates using UIManager.measure
   */
  const findElementAtPosition = useCallback(
    async (tapX: number, tapY: number): Promise<Fiber | null> => {
      
      const fiberRoot = getFiberRoot();
      if (!fiberRoot) {
        debugHookState();
        return null;
      }

      // Collect all host fibers
      const hostFibers = collectAllHostFibers(fiberRoot);
      
      if (hostFibers.length === 0) {
        return null;
      }

      // Measure each fiber and find the best match
      const measurePromises: Promise<MeasuredFiber | null>[] = hostFibers.map(
        (fiber) =>
          new Promise((resolve) => {
            if (!fiber.stateNode) {
              resolve(null);
              return;
            }

            // Try to get native tag from different locations
            const nativeTag = fiber.stateNode._nativeTag || 
                             fiber.stateNode.canonical?._nativeTag ||
                             findNodeHandle(fiber.stateNode);
            
            if (!nativeTag) {
              resolve(null);
              return;
            }

            try {
              UIManager.measure(
                nativeTag,
                (x, y, width, height, pageX, pageY) => {
                  if (width > 0 && height > 0) {
                    resolve({
                      fiber,
                      bounds: { x: pageX, y: pageY, width, height },
                    });
                  } else {
                    resolve(null);
                  }
                }
              );
            } catch (e) {
              resolve(null);
            }
          })
      );

      const measured = (await Promise.all(measurePromises)).filter(
        (m): m is MeasuredFiber => m !== null
      );

      // Find all fibers that contain the tap point
      const hits = measured.filter(({ bounds }) => {
        return (
          tapX >= bounds.x &&
          tapX <= bounds.x + bounds.width &&
          tapY >= bounds.y &&
          tapY <= bounds.y + bounds.height
        );
      });

      if (hits.length === 0) {
        return null;
      }

      // Return the smallest (most specific) element
      hits.sort((a, b) => {
        const areaA = a.bounds.width * a.bounds.height;
        const areaB = b.bounds.width * b.bounds.height;
        return areaA - areaB;
      });

      return hits[0].fiber;
    },
    []
  );

  const handleTapAtPosition = useCallback(
    async (x: number, y: number) => {
      console.log('\n👆 [rn-ave] handleTapAtPosition called');
      console.log('  position:', { x, y });
      console.log('  isInspecting:', isInspecting);
      
      if (!isInspecting) {
        console.log('  Not in inspecting mode, returning');
        return;
      }

      const fiber = await findElementAtPosition(x, y);
      console.log('  fiber found:', !!fiber);
      if (!fiber) {
        console.log('  No fiber found at position');
        return;
      }

      // Find nearest composite component for context (skip node_modules)
      const compositeFiber = findNearestComposite(fiber, true) || fiber;
      console.log('  compositeFiber:', (compositeFiber?.type as any)?.name || compositeFiber?.type);
      
      // Pass both fibers: composite for name/hierarchy, host for source (__rnAve prop)
      const context = extractContext(compositeFiber, fiber);
      console.log('  extracted context:', {
        componentName: context.componentName,
        source: context.source,
      });
      setLastContext(context);

      // Get native tag from the host fiber (not composite)
      const nativeTag = fiber.stateNode?._nativeTag ||
                       fiber.stateNode?.canonical?._nativeTag ||
                       findNodeHandle(fiber.stateNode) ||
                       0;

      const element: SelectedElement = {
        nativeTag,
        componentInfo: context,
      };

      console.log('  setting selectedElement with source:', element.componentInfo.source);
      setSelectedElement(element);

      // Auto-disable inspecting after selection
      setIsInspecting(false);
    },
    [isInspecting, findElementAtPosition]
  );

  const handleDismiss = useCallback(() => {
    setSelectedElement(null);
  }, []);

  const handleSendToAgent = useCallback(
    async (agentType: 'claude-code' | 'cursor' | 'opencode', prompt?: string, contextOverride?: any): Promise<{ success: boolean; error?: string }> => {
      if (!selectedElement) {
        return { success: false, error: 'No element selected' };
      }

      if (!prompt?.trim()) {
        return { success: false, error: 'Prompt is required' };
      }

      const baseContext = contextOverride || selectedElement.componentInfo;
      const payload = {
        ...baseContext,
        userPrompt: prompt.trim(),
      };

      // Determine port based on agent type
      const portMap: Record<string, number> = {
        'claude-code': 4568,
        'opencode': 4569,
        'cursor': 5568,
      };
      const port = portMap[agentType] || 4568;

      console.log(`\n📤 [rn-ave] Sending to ${agentType}...`);
      console.log(`💬 Prompt: "${prompt.trim()}"`);
      console.log(`📦 Component: ${selectedElement.componentInfo.componentName}`);
      if (selectedElement.componentInfo.source) {
        console.log(`📁 File: ${selectedElement.componentInfo.source.file}:${selectedElement.componentInfo.source.line}`);
      }

      try {
        const response = await fetch(`http://localhost:${port}/context`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          const data = await response.json();
          console.log(`✅ [rn-ave] Sent successfully to ${agentType}!`);
          handleDismiss();
          return { success: true };
        } else {
          console.log(`⚠️ [rn-ave] Server responded with ${response.status}`);
          return { success: false, error: `Server responded with ${response.status}` };
        }
      } catch (e) {
        console.log(`⚠️ [rn-ave] Could not connect to ${agentType} server. Is it running?`);
        return { success: false, error: `Could not connect to ${agentType} server. Is it running?` };
      }
    },
    [selectedElement, handleDismiss]
  );

  return (
    <View ref={containerRef} style={StyleSheet.absoluteFill} collapsable={false}>
      {children}

      {/* Inspector overlay - captures taps when active */}
      <InspectorOverlay isActive={isInspecting} onTapAtPosition={handleTapAtPosition} />

      {/* Highlight overlay - shows selected element */}
      <HighlightOverlay
        selectedElement={selectedElement}
        onDismiss={handleDismiss}
        onSendToAgent={handleSendToAgent}
        onOpenInEditor={openInEditor}
      />

      {/* Floating inspector button */}
      <InspectorButton isInspecting={isInspecting} onToggle={toggleInspecting} />
    </View>
  );
}
