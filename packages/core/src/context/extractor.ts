import type { Fiber, ExtractedContext, BoxModelValues, BoxModelEdges, SourceLocation, RNAveMeta } from '../types';
import { getDisplayName, getComponentHierarchy, getCleanProps } from '../fiber/traversal';
import { getSourceLocation, getSourceLocationRecursive } from '../fiber/source';

/**
 * Default box model edges (all zeros)
 */
function defaultEdges(): BoxModelEdges {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}

/**
 * Extracts box model values from a style object
 * Handles both shorthand (margin: 8) and individual values (marginTop: 8)
 */
function extractBoxModel(style: any): BoxModelValues {
  const boxModel: BoxModelValues = {
    margin: defaultEdges(),
    padding: defaultEdges(),
    border: defaultEdges(),
    width: 0,
    height: 0,
  };

  if (!style) return boxModel;

  // Flatten style arrays (RN allows style={[style1, style2]})
  const flatStyle = Array.isArray(style)
    ? style.reduce((acc, s) => ({ ...acc, ...(s || {}) }), {})
    : style;

  // Extract dimensions
  boxModel.width = flatStyle.width || 0;
  boxModel.height = flatStyle.height || 0;

  // Extract margin
  if (flatStyle.margin !== undefined) {
    const m = flatStyle.margin;
    boxModel.margin = { top: m, right: m, bottom: m, left: m };
  }
  if (flatStyle.marginVertical !== undefined) {
    boxModel.margin.top = flatStyle.marginVertical;
    boxModel.margin.bottom = flatStyle.marginVertical;
  }
  if (flatStyle.marginHorizontal !== undefined) {
    boxModel.margin.left = flatStyle.marginHorizontal;
    boxModel.margin.right = flatStyle.marginHorizontal;
  }
  if (flatStyle.marginTop !== undefined) boxModel.margin.top = flatStyle.marginTop;
  if (flatStyle.marginRight !== undefined) boxModel.margin.right = flatStyle.marginRight;
  if (flatStyle.marginBottom !== undefined) boxModel.margin.bottom = flatStyle.marginBottom;
  if (flatStyle.marginLeft !== undefined) boxModel.margin.left = flatStyle.marginLeft;

  // Extract padding
  if (flatStyle.padding !== undefined) {
    const p = flatStyle.padding;
    boxModel.padding = { top: p, right: p, bottom: p, left: p };
  }
  if (flatStyle.paddingVertical !== undefined) {
    boxModel.padding.top = flatStyle.paddingVertical;
    boxModel.padding.bottom = flatStyle.paddingVertical;
  }
  if (flatStyle.paddingHorizontal !== undefined) {
    boxModel.padding.left = flatStyle.paddingHorizontal;
    boxModel.padding.right = flatStyle.paddingHorizontal;
  }
  if (flatStyle.paddingTop !== undefined) boxModel.padding.top = flatStyle.paddingTop;
  if (flatStyle.paddingRight !== undefined) boxModel.padding.right = flatStyle.paddingRight;
  if (flatStyle.paddingBottom !== undefined) boxModel.padding.bottom = flatStyle.paddingBottom;
  if (flatStyle.paddingLeft !== undefined) boxModel.padding.left = flatStyle.paddingLeft;

  // Extract border
  if (flatStyle.borderWidth !== undefined) {
    const b = flatStyle.borderWidth;
    boxModel.border = { top: b, right: b, bottom: b, left: b };
  }
  if (flatStyle.borderTopWidth !== undefined) boxModel.border.top = flatStyle.borderTopWidth;
  if (flatStyle.borderRightWidth !== undefined) boxModel.border.right = flatStyle.borderRightWidth;
  if (flatStyle.borderBottomWidth !== undefined) boxModel.border.bottom = flatStyle.borderBottomWidth;
  if (flatStyle.borderLeftWidth !== undefined) boxModel.border.left = flatStyle.borderLeftWidth;

  return boxModel;
}

/**
 * Sanitizes props to make them serializable
 */
function sanitizeProps(props: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};

  for (const [key, value] of Object.entries(props)) {
    // Skip internal props
    if (key.startsWith('__')) continue;
    if (key === 'children') continue;

    // Handle different value types
    if (typeof value === 'function') {
      result[key] = '[Function]';
    } else if (typeof value === 'object' && value !== null) {
      try {
        // Test if serializable
        JSON.stringify(value);
        result[key] = value;
      } catch {
        result[key] = '[Object]';
      }
    } else {
      result[key] = value;
    }
  }

  return result;
}

/**
 * Generates a JSX-like preview of the element
 */
function generateJSXPreview(fiber: Fiber): string {
  const name = getDisplayName(fiber);
  const props = getCleanProps(fiber);
  const sanitized = sanitizeProps(props);

  // Build prop string
  const propStrings: string[] = [];
  for (const [key, value] of Object.entries(sanitized)) {
    if (typeof value === 'string') {
      propStrings.push(`${key}="${value}"`);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      propStrings.push(`${key}={${value}}`);
    } else if (value === '[Function]') {
      propStrings.push(`${key}={[Function]}`);
    } else {
      propStrings.push(`${key}={...}`);
    }
  }

  if (propStrings.length === 0) {
    return `<${name} />`;
  }

  if (propStrings.length <= 2) {
    return `<${name} ${propStrings.join(' ')} />`;
  }

  // Multi-line for many props
  return `<${name}\n  ${propStrings.join('\n  ')}\n/>`;
}

/**
 * Extracts source location by traversing UP from a fiber to find any source info.
 * The Babel plugin injects __rnAve on JSX elements, but those become composite fibers
 * which then render host fibers. So we traverse up to find the best source.
 */
function getSourceFromFiberTree(startFiber: Fiber): SourceLocation | null {
  let current: Fiber | null = startFiber;
  let firstSource: SourceLocation | null = null;
  
  console.log('  [source-walk] Starting walk from:', getDisplayName(startFiber));
  
  // Traverse up the fiber tree to find a fiber with source info
  while (current) {
    const name = getDisplayName(current);
    const source = getSourceLocation(current);
    
    // Debug: Log props of every fiber we visit
    const props = current.memoizedProps || {};
    const propKeys = Object.keys(props);
    if (propKeys.some(k => k.startsWith('__rn'))) {
       const metaKey = propKeys.find(k => k.startsWith('__rn'))!;
       console.log(`  [source-walk] Fiber ${name} has metadata prop ${metaKey}:`, JSON.stringify(props[metaKey]));
    }

    if (source && source.file) {
      console.log(`  [source-walk] Fiber ${name} has source:`, source.file);
      
      // Save the first source we find as a fallback
      if (!firstSource) {
        firstSource = source;
      }

      // If it's NOT node_modules, this is definitely what we want
      if (!source.file.includes('node_modules')) {
        console.log('  [source-walk] FOUND USER SOURCE:', source.file);
        return source;
      }
    }
    
    current = current.return;
  }
  
  if (firstSource) {
    console.log('  [source-walk] Falling back to node_modules source:', firstSource.file);
  } else {
    console.log('  [source-walk] No source info found in fiber tree');
  }
  
  return firstSource;
}

/**
 * Extracts full context from a fiber node
 * @param fiber - The composite fiber (user's component)
 * @param hostFiber - Optional host fiber (the actual tapped element) to extract source from __rnAve prop
 */
export function extractContext(fiber: Fiber, hostFiber?: Fiber): ExtractedContext {
  console.log('\n🔍 [rn-ave] extractContext called');
  console.log('  fiber type:', fiber.type);
  console.log('  fiber tag:', fiber.tag);
  console.log('  hostFiber provided:', !!hostFiber);
  
  const hierarchy = getComponentHierarchy(fiber);
  
  // Sanitize props for all components in the hierarchy
  const sanitizedHierarchy = hierarchy.map(item => ({
    ...item,
    props: sanitizeProps(item.props)
  }));
  
  // Try to get source from fiber tree's __rnAve prop first (Babel plugin)
  // Then fall back to composite fiber's source (recursive)
  let source = hostFiber ? getSourceFromFiberTree(hostFiber) : null;
  if (!source) {
    source = getSourceLocationRecursive(fiber);
  }
  
  const props = getCleanProps(fiber);
  const safeProps = sanitizeProps(props);
  const jsxPreview = generateJSXPreview(fiber);
  
  // Get box model from host fiber's style (the actual rendered element)
  const styleSource = hostFiber || fiber;
  const boxModel = extractBoxModel(styleSource.memoizedProps?.style);

  console.log('  extracted source:', source);
  console.log('  componentName:', getDisplayName(fiber));
  console.log('  boxModel:', boxModel);

  return {
    componentName: getDisplayName(fiber),
    componentHierarchy: sanitizedHierarchy,
    props: safeProps,
    source,
    jsxPreview,
    timestamp: Date.now(),
    boxModel,
  };
}
