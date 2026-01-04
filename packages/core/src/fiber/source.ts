import type { Fiber, SourceLocation, RNAveMeta } from '../types';

/**
 * Extracts source location from a fiber node (non-recursive)
 */
export function getSourceLocation(fiber: Fiber): SourceLocation | null {
  // Strategy 1: Try custom prop from our Babel plugin (PRIMARY)
  const rnAveMeta = fiber.memoizedProps?.__rnAve as RNAveMeta | undefined;
  if (rnAveMeta && rnAveMeta.file) {
    console.log('  [source] Found via __rnAve prop:', rnAveMeta.file);
    return {
      file: rnAveMeta.file,
      line: rnAveMeta.line,
      column: rnAveMeta.column,
    };
  }

  // Strategy 2: Try __rnInspect (legacy or standard RN metadata - FALLBACK)
  const rnInspect = fiber.memoizedProps?.__rnInspect as any;
  if (rnInspect) {
    if (rnInspect.fileName) {
      console.log('  [source] Found via __rnInspect (fileName):', rnInspect.fileName);
      return {
        file: rnInspect.fileName,
        line: rnInspect.lineNumber,
        column: rnInspect.columnNumber,
      };
    }
    if (rnInspect.file) {
      console.log('  [source] Found via __rnInspect (file):', rnInspect.file);
      return {
        file: rnInspect.file,
        line: rnInspect.line,
        column: rnInspect.column,
      };
    }
  }

  // Strategy 3: Try _debugSource (React development mode)
  if (fiber._debugSource) {
    console.log('  [source] Found via _debugSource:', fiber._debugSource.fileName);
    return {
      file: fiber._debugSource.fileName,
      line: fiber._debugSource.lineNumber,
      column: fiber._debugSource.columnNumber,
    };
  }

  return null;
}

/**
 * Recursive version of getSourceLocation that follows _debugOwner
 */
export function getSourceLocationRecursive(fiber: Fiber): SourceLocation | null {
  const localSource = getSourceLocation(fiber);
  if (localSource) return localSource;

  if (fiber._debugOwner) {
    return getSourceLocationRecursive(fiber._debugOwner);
  }

  return null;
}

/**
 * Checks if a fiber's source location is from node_modules
 */
export function isFromNodeModules(fiber: Fiber): boolean {
  const source = getSourceLocation(fiber);
  if (!source?.file) return false;
  return source.file.includes('node_modules');
}

/**
 * Formats source location as a readable string
 */
export function formatSourceLocation(source: SourceLocation | null): string {
  if (!source) return 'Unknown location';

  const column = source.column ? `:${source.column}` : '';
  return `${source.file}:${source.line}${column}`;
}

/**
 * Gets relative path from absolute path (simple version)
 */
export function getRelativePath(absolutePath: string, rootDir?: string): string {
  if (!rootDir) return absolutePath;

  // Simple relative path calculation
  if (absolutePath.startsWith(rootDir)) {
    return absolutePath.slice(rootDir.length + 1);
  }

  return absolutePath;
}
