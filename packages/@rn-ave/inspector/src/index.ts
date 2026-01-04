/**
 * @rn-ave/inspector
 *
 * This package is deprecated. Use @rn-ave/core/auto instead:
 *
 * @example
 * ```tsx
 * // App.tsx
 * import '@rn-ave/core/auto';
 *
 * export default function App() {
 *   return <YourApp />;
 * }
 * ```
 *
 * @packageDocumentation
 */

// Re-export the provider for backwards compatibility
export { RNAVEProvider as Inspector } from '@rn-ave/core';
export { RNAVEProvider as default } from '@rn-ave/core';

// Re-export types
export type { ExtractedContext, SourceLocation, AgentType } from '@rn-ave/core';
