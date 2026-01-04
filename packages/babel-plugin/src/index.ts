import { declare } from '@babel/helper-plugin-utils';
import type { NodePath, PluginObj, PluginPass } from '@babel/core';
import * as t from '@babel/types';
import * as path from 'path';

/**
 * Babel plugin to inject source location into JSX elements
 */
export default declare((api): PluginObj => {
  api.assertVersion(7);

  return {
    name: 'rn-ave-source',
    visitor: {
      JSXOpeningElement(
        nodePath: NodePath<t.JSXOpeningElement>,
        state: PluginPass
      ): void {
        const rawFilename = state.filename || state.file?.opts?.filename;
        const opts = state.opts as { rootDir?: string };

        // Skip if no filename
        if (!rawFilename || rawFilename === 'unknown') return;

        // Resolve absolute path
        const absolutePath = path.isAbsolute(rawFilename) 
          ? rawFilename 
          : path.resolve(process.cwd(), rawFilename);

        // ONLY tag files that are inside the project root and NOT in node_modules
        const isNodeModules = absolutePath.includes('node_modules');
        const isInProject = opts.rootDir ? absolutePath.startsWith(opts.rootDir) : true;

        if (isNodeModules || !isInProject) {
          return;
        }

        const nameNode = nodePath.node.name;
        
        // --- Nuke Fragments ---
        // 1. Check for <Fragment>
        if (t.isJSXIdentifier(nameNode) && (nameNode.name === 'Fragment' || nameNode.name === 'React.Fragment')) {
          return;
        }

        // 2. Check for <React.Fragment> or similar
        if (t.isJSXMemberExpression(nameNode)) {
          let current: any = nameNode;
          let isFrag = false;
          while (current) {
            const partName = t.isJSXIdentifier(current.property) ? current.property.name : 
                             t.isJSXIdentifier(current) ? current.name : null;
            
            if (partName === 'Fragment') {
              isFrag = true;
              break;
            }
            
            // Check for React.Fragment
            if (t.isJSXIdentifier(current.object) && current.object.name === 'React' && 
                t.isJSXIdentifier(current.property) && current.property.name === 'Fragment') {
              isFrag = true;
              break;
            }
            
            current = current.object;
          }
          if (isFrag) return;
        }

        // Skip if already has __rnAve attribute
        if (nodePath.node.attributes.some(attr => 
          t.isJSXAttribute(attr) && 
          t.isJSXIdentifier(attr.name) && 
          attr.name.name === '__rnAve'
        )) return;

        // Get source location
        const loc = nodePath.node.loc;
        if (!loc) return;

        const { line, column } = loc.start;

        // Log tagging for debugging
        if (!(state as any)._loggedTagging) {
           console.log(`[rn-ave-babel] Tagging file: ${absolutePath}`);
           (state as any)._loggedTagging = true;
        }

        // Create __rnAve prop value
        const inspectProp = t.jsxAttribute(
          t.jsxIdentifier('__rnAve'),
          t.jsxExpressionContainer(
            t.objectExpression([
              t.objectProperty(
                t.identifier('file'),
                t.stringLiteral(absolutePath)
              ),
              t.objectProperty(
                t.identifier('line'),
                t.numericLiteral(line)
              ),
              t.objectProperty(
                t.identifier('column'),
                t.numericLiteral(column)
              ),
            ])
          )
        );

        // Add the attribute to the JSX element
        nodePath.node.attributes.push(inspectProp);
      },
    },
  };
});
