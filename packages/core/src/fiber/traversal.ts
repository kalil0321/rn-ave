import type { Fiber, FiberRoot, ComponentInfo } from '../types';
import { getSourceLocation, isFromNodeModules } from './source';

// Fiber tag constants (from React)
const FunctionComponent = 0;
const ClassComponent = 1;
const HostRoot = 3;
const HostComponent = 5;
const HostText = 6;
const ForwardRef = 11;
const MemoComponent = 14;
const SimpleMemoComponent = 15;

/**
 * Finds a fiber node by its native tag
 */
export function findFiberByNativeTag(
  nativeTag: number,
  fiberRoot: FiberRoot
): Fiber | null {
  let result: Fiber | null = null;

  function traverse(fiber: Fiber | null): void {
    if (!fiber || result) return;

    // Check if this fiber's stateNode matches the native tag
    if (
      fiber.stateNode &&
      typeof fiber.stateNode === 'object' &&
      fiber.stateNode._nativeTag === nativeTag
    ) {
      result = fiber;
      return;
    }

    // Traverse children
    traverse(fiber.child);
    // Traverse siblings
    traverse(fiber.sibling);
  }

  traverse(fiberRoot.current);
  return result;
}

/**
 * Checks if a fiber represents a composite component (function/class)
 */
function isCompositeFiber(fiber: Fiber): boolean {
  return (
    fiber.tag === FunctionComponent ||
    fiber.tag === ClassComponent ||
    fiber.tag === ForwardRef ||
    fiber.tag === MemoComponent ||
    fiber.tag === SimpleMemoComponent
  );
}

/**
 * Gets the display name of a component from its fiber
 */
export function getDisplayName(fiber: Fiber): string {
  const { type, tag } = fiber;

  // For host components (View, Text, etc.)
  if (tag === HostComponent) {
    return typeof type === 'string' ? type : 'HostComponent';
  }

  // For text nodes
  if (tag === HostText) {
    return 'Text';
  }

  // For composite components
  if (typeof type === 'function') {
    return (type as any).displayName || type.name || 'Anonymous';
  }

  // For ForwardRef
  if (tag === ForwardRef && type && typeof type === 'object') {
    const wrappedType = (type as any).render;
    if (typeof wrappedType === 'function') {
      return wrappedType.displayName || wrappedType.name || 'ForwardRef';
    }
  }

  // For Memo
  if ((tag === MemoComponent || tag === SimpleMemoComponent) && type && typeof type === 'object') {
    const wrappedType = (type as any).type;
    if (typeof wrappedType === 'function') {
      return wrappedType.displayName || wrappedType.name || 'Memo';
    }
  }

  return 'Unknown';
}

/**
 * Gets the component hierarchy from a fiber node up to the root
 */
export function getComponentHierarchy(fiber: Fiber): ComponentInfo[] {
  const hierarchy: ComponentInfo[] = [];
  let current: Fiber | null = fiber;

  while (current) {
    // Only include composite components in hierarchy
    if (isCompositeFiber(current)) {
      hierarchy.push({
        name: getDisplayName(current),
        props: current.memoizedProps || {},
        source: getSourceLocation(current),
      });
    }

    current = current.return;
  }

  return hierarchy;
}

/**
 * Gets all props from a fiber, excluding internal ones
 */
export function getCleanProps(fiber: Fiber): Record<string, any> {
  const props = fiber.memoizedProps || {};
  const cleanProps: Record<string, any> = {};

  for (const [key, value] of Object.entries(props)) {
    // Skip internal props
    if (key.startsWith('__')) continue;
    if (key === 'children') continue;

    cleanProps[key] = value;
  }

  return cleanProps;
}

/**
 * Finds the nearest composite component ancestor
 * @param fiber - The starting fiber node
 * @param skipNodeModules - If true, skips components from node_modules and returns the nearest user-code component
 */
export function findNearestComposite(
  fiber: Fiber,
  skipNodeModules: boolean = false
): Fiber | null {
  let current: Fiber | null = fiber;
  let fallback: Fiber | null = null; // First composite found (even if from node_modules)

  while (current) {
    if (isCompositeFiber(current)) {
      // Always save the first composite as fallback
      if (!fallback) {
        fallback = current;
      }

      // If not filtering, or if this is user code, return it
      if (!skipNodeModules || !isFromNodeModules(current)) {
        return current;
      }
    }
    current = current.return;
  }

  // Fallback to node_modules component if no user code found
  return fallback;
}

/**
 * Collects all host component fibers (View, Text, etc.) from the tree
 */
export function collectAllHostFibers(fiberRoot: FiberRoot): Fiber[] {
  const hostFibers: Fiber[] = [];

  function traverse(fiber: Fiber | null): void {
    if (!fiber) return;

    // Collect host components (View, Text, Image, etc.)
    if (fiber.tag === HostComponent && fiber.stateNode) {
      hostFibers.push(fiber);
    }

    // Traverse children first (for depth-first order)
    traverse(fiber.child);
    // Then siblings
    traverse(fiber.sibling);
  }

  traverse(fiberRoot.current);
  return hostFibers;
}
