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
export interface SourceLocation {
    file: string;
    line: number;
    column?: number;
}
export interface RNAveMeta {
    file: string;
    line: number;
    column: number;
}
export interface ComponentInfo {
    name: string;
    props: Record<string, any>;
    source: SourceLocation | null;
}
export interface ExtractedContext {
    componentName: string;
    componentHierarchy: string[];
    props: Record<string, any>;
    source: SourceLocation | null;
    jsxPreview: string;
    timestamp: number;
}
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
export interface SelectedElement {
    nativeTag: number;
    componentInfo: ExtractedContext;
    bounds?: Bounds;
}
export interface GestureConfig {
    longPressDuration: number;
    onElementSelected: (nativeTag: number, position: Position) => void;
}
export interface RNAveProviderProps {
    children: React.ReactNode;
    enabled?: boolean;
    longPressDuration?: number;
    onContextExtracted?: (context: ExtractedContext) => void;
}
export interface RNAveContextValue {
    isEnabled: boolean;
    enable: () => void;
    disable: () => void;
    selectedElement: SelectedElement | null;
}
export type AgentType = 'claude-code' | 'cursor';
export interface AgentStatus {
    connected: boolean;
    hasContext: boolean;
}
export interface RNAveAPI {
    version: string;
    isEnabled: boolean;
    enable: () => void;
    disable: () => void;
    getLastContext: () => ExtractedContext | null;
    sendToAgent: (agentType: AgentType) => Promise<void>;
}
declare global {
    var __RN_AVE__: RNAveAPI | undefined;
    var __REACT_DEVTOOLS_GLOBAL_HOOK__: RNDevToolsHook | undefined;
    var __DEV__: boolean | undefined;
}
