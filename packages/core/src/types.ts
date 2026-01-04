// Fiber types (React internals)
export interface Fiber {
  tag: number;
  type: string | Function | null;
  stateNode: any;
  child: Fiber | null;
  sibling: Fiber | null;
  return: Fiber | null;
  memoizedProps: Record<string, any>;
  memoizedState: any;
  _debugSource?: DebugSource;
  _debugOwner?: Fiber;
}

export interface DebugSource {
  fileName: string;
  lineNumber: number;
  columnNumber?: number;
}

export interface FiberRoot {
  current: Fiber;
  containerInfo: any;
}

export interface ReactRenderer {
  findFiberByHostInstance?: (instance: any) => Fiber | null;
  bundleType?: number;
  version?: string;
  rendererPackageName?: string;
}

export interface RNDevToolsHook {
  renderers: Map<number, ReactRenderer>;
  inject: (renderer: ReactRenderer) => number;
  onCommitFiberRoot: (rendererID: number, root: FiberRoot) => void;
  onCommitFiberUnmount: (rendererID: number, fiber: Fiber) => void;
  getFiberRoots?: (rendererID: number) => Set<FiberRoot>;
}

// Source location types
export interface SourceLocation {
  file: string;
  line: number;
  column?: number;
}

// Legacy type for Babel plugin
export interface RNAveMeta {
  file: string;
  line: number;
  column: number;
}

// Component info types
export interface ComponentInfo {
  name: string;
  props: Record<string, any>;
  source: SourceLocation | null;
}

export interface ExtractedContext {
  componentName: string;
  componentHierarchy: ComponentInfo[];
  props: Record<string, any>;
  source: SourceLocation | null;
  jsxPreview: string;
  timestamp: number;
  boxModel?: BoxModelValues;
}

// Selection types
export interface Position {
  x: number;
  y: number;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Box model types (for inspector visualization)
export interface BoxModelEdges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BoxModelValues {
  margin: BoxModelEdges;
  padding: BoxModelEdges;
  border: BoxModelEdges;
  width: number;
  height: number;
}

export interface SelectedElement {
  nativeTag: number;
  componentInfo: ExtractedContext;
  bounds?: Bounds;
}

// Agent types
export type AgentType = 'claude-code' | 'cursor' | 'opencode';

// Gesture types (used internally)
export interface GestureConfig {
  longPressDuration: number;
  onElementSelected: (nativeTag: number, position: Position) => void;
}

// Declare global
declare global {
  var __REACT_DEVTOOLS_GLOBAL_HOOK__: RNDevToolsHook | undefined;
}

// Declare __DEV__ for React Native
declare const __DEV__: boolean | undefined;
