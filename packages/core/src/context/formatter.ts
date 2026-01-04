import type { ExtractedContext } from '../types';
import { formatSourceLocation } from '../fiber/source';

/**
 * Formats extracted context as markdown for AI agents
 */
export function formatForAgent(context: ExtractedContext): string {
  const lines: string[] = [];

  lines.push(`## Selected Component: ${context.componentName}`);
  lines.push('');

  // File location
  if (context.source) {
    lines.push(`### File`);
    lines.push(`\`${formatSourceLocation(context.source)}\``);
    lines.push('');
  }

  // Component hierarchy
  if (context.componentHierarchy.length > 0) {
    lines.push(`### Component Hierarchy`);
    lines.push('```');
    context.componentHierarchy.forEach((name, i) => {
      const indent = '  '.repeat(i);
      lines.push(`${indent}<${name}>`);
    });
    lines.push('```');
    lines.push('');
  }

  // Props
  if (Object.keys(context.props).length > 0) {
    lines.push(`### Props`);
    lines.push('```json');
    lines.push(JSON.stringify(context.props, null, 2));
    lines.push('```');
    lines.push('');
  }

  // JSX Preview
  lines.push(`### JSX Preview`);
  lines.push('```jsx');
  lines.push(context.jsxPreview);
  lines.push('```');
  lines.push('');

  lines.push('---');
  lines.push(`*Captured at ${new Date(context.timestamp).toLocaleTimeString()}*`);

  return lines.join('\n');
}

/**
 * Formats context as compact single-line (for clipboard)
 */
export function formatCompact(context: ExtractedContext): string {
  const parts: string[] = [];

  parts.push(context.componentName);

  if (context.source) {
    parts.push(`at ${formatSourceLocation(context.source)}`);
  }

  if (context.componentHierarchy.length > 1) {
    parts.push(`in ${context.componentHierarchy[context.componentHierarchy.length - 1]}`);
  }

  return parts.join(' ');
}

/**
 * Formats context for terminal/console output
 */
export function formatForTerminal(context: ExtractedContext): string {
  const lines: string[] = [];
  const divider = '─'.repeat(50);

  lines.push('');
  lines.push(`┌${divider}┐`);
  lines.push(`│ 🔍 RN-AVE: ${context.componentName.padEnd(32)} │`);
  lines.push(`├${divider}┤`);

  if (context.source) {
    lines.push(`│ 📁 ${formatSourceLocation(context.source).padEnd(45)} │`);
  }

  if (context.componentHierarchy.length > 0) {
    const hierarchy = context.componentHierarchy.slice(0, 5).join(' → ');
    lines.push(`│ 🏗️  ${hierarchy.substring(0, 44).padEnd(44)} │`);
  }

  if (Object.keys(context.props).length > 0) {
    lines.push(`├${divider}┤`);
    lines.push(`│ Props:${' '.repeat(42)} │`);
    const propsStr = JSON.stringify(context.props, null, 2);
    propsStr.split('\n').slice(0, 6).forEach(line => {
      const trimmed = line.substring(0, 46);
      lines.push(`│   ${trimmed.padEnd(46)} │`);
    });
    if (propsStr.split('\n').length > 6) {
      lines.push(`│   ...${' '.repeat(43)} │`);
    }
  }

  lines.push(`└${divider}┘`);
  lines.push('');

  return lines.join('\n');
}
