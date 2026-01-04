import type { FiberRoot, ReactRenderer, RNDevToolsHook } from '../types';

// Use globalThis for cross-platform compatibility
declare const globalThis: any;

// Storage for fiber roots
const fiberRoots = new Map<number, FiberRoot>();
let hookInstalled = false;

/**
 * Wraps an existing DevTools hook to capture fiber roots
 */
function wrapExistingHook(existingHook: RNDevToolsHook): RNDevToolsHook {
  const originalOnCommit = existingHook.onCommitFiberRoot;

  existingHook.onCommitFiberRoot = function(rendererID: number, root: FiberRoot) {
    fiberRoots.set(rendererID, root);
    if (originalOnCommit) {
      originalOnCommit.call(this, rendererID, root);
    }
  };

  return existingHook;
}

/**
 * Installs the DevTools hook to capture React fiber tree
 * Must be called BEFORE React Native initializes
 */
export function installHook(): RNDevToolsHook {
  if (hookInstalled) {
    return (globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__!;
  }

  // Check if hook already exists
  if ((globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__) {
    hookInstalled = true;
    return wrapExistingHook((globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__);
  }

  // Create our own hook
  const hook: RNDevToolsHook = {
    renderers: new Map<number, ReactRenderer>(),

    inject(renderer: ReactRenderer): number {
      const id = this.renderers.size + 1;
      this.renderers.set(id, renderer);
      return id;
    },

    onCommitFiberRoot(rendererID: number, root: FiberRoot): void {
      fiberRoots.set(rendererID, root);
    },

    onCommitFiberUnmount(_rendererID: number, _fiber: any): void {
      // Cleanup references if needed
    },

    getFiberRoots(rendererID: number): Set<FiberRoot> {
      const root = fiberRoots.get(rendererID);
      return root ? new Set([root]) : new Set();
    }
  };

  (globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = hook;
  hookInstalled = true;

  return hook;
}

/**
 * Gets the current fiber root (usually there's only one in RN)
 */
export function getFiberRoot(): FiberRoot | null {
  // Try to get from stored roots
  for (const root of fiberRoots.values()) {
    if (root && root.current) {
      return root;
    }
  }

  // Try to get from DevTools hook
  const hook = (globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (hook?.getFiberRoots) {
    for (const rendererID of hook.renderers.keys()) {
      const roots = hook.getFiberRoots(rendererID);
      for (const root of roots) {
        if (root && root.current) {
          return root;
        }
      }
    }
  }

  // Last resort: try to find fiber from any stored root
  if (hook?.renderers) {
    for (const [id] of hook.renderers) {
      const roots = fiberRoots.get(id);
      if (roots && roots.current) {
        return roots;
      }
    }
  }

  return null;
}

/**
 * Debug function to log hook state
 */
export function debugHookState(): void {
  // Debug logging disabled
}

/**
 * Checks if the hook has been installed
 */
export function isHookInstalled(): boolean {
  return hookInstalled;
}
