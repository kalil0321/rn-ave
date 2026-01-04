/**
 * Editor launching utilities
 */

import { Platform, Linking } from 'react-native';
import type { SourceLocation } from './types';

export interface LaunchEditorOptions {
  /** Source code information */
  source: SourceLocation;
  /** Editor name - only 'cursor' is supported */
  editor?: string;
  /** Dev server URL (for Metro-based launching) */
  devServerUrl?: string;
}

/**
 * Default dev server URL based on platform
 */
function getDefaultDevServerUrl(): string {
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8081';
  }
  return 'http://localhost:8081';
}

/**
 * Build query string for editor endpoint
 */
function buildEditorQueryString(source: SourceLocation): string {
  const params = new URLSearchParams();
  params.set('file', source.file);
  if (source.line) {
    params.set('line', String(source.line));
  }
  if (source.column) {
    params.set('column', String(source.column));
  }
  params.set('editor', 'cursor');
  return params.toString();
}

/**
 * Launch editor via standard inspector endpoint
 */
async function launchEditorViaInspector(options: LaunchEditorOptions): Promise<boolean> {
  const { source, devServerUrl } = options;
  const baseUrl = devServerUrl || getDefaultDevServerUrl();
  const queryString = buildEditorQueryString(source);
  const url = `${baseUrl}/__inspect-open-in-editor?${queryString}`;

  try {
    const response = await fetch(url, { method: 'GET' });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Try to launch Cursor via URL scheme (deep linking)
 */
async function launchEditorViaUrlScheme(source: SourceLocation): Promise<boolean> {
  const { file, line, column } = source;
  const url = `cursor://file${file}:${line}:${column || 1}`;

  try {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Main function to launch Cursor editor
 * Tries multiple methods:
 * 1. URL scheme (deep linking)
 * 2. Metro inspector endpoint
 */
export async function launchEditor(options: LaunchEditorOptions): Promise<boolean> {
  const { source } = options;

  console.log('\n🚀 [rn-ave] launchEditor called');
  console.log('  source:', source);

  // Try URL scheme first
  console.log('  Trying URL scheme...');
  const urlSuccess = await launchEditorViaUrlScheme(source);
  console.log('  URL scheme result:', urlSuccess);
  if (urlSuccess) {
    return true;
  }

  // Try Metro inspector endpoint
  console.log('  Trying Metro inspector endpoint...');
  const inspectorSuccess = await launchEditorViaInspector(options);
  console.log('  Inspector endpoint result:', inspectorSuccess);
  if (inspectorSuccess) {
    return true;
  }

  console.log('  All methods failed');
  return false;
}
