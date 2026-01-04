/**
 * Metro plugin for rn-ave
 * Provides server middleware for opening files in Cursor editor
 */

import * as path from 'path';
import * as fs from 'fs';
import { execFile } from 'child_process';
import type { IncomingMessage, ServerResponse } from 'http';

// @ts-ignore - launch-editor doesn't have types
import launchEditor from 'launch-editor';

export interface OpenFileRequest {
  file: string;
  absolutePath?: string;
  lineNumber?: number;
  line?: number;
  column?: number;
}

/**
 * Format file path with line and column for launch-editor
 */
function formatFilePathWithPosition(
  filePath: string,
  lineNumber?: number,
  column?: number
): string {
  if (lineNumber) {
    if (column) {
      return `${filePath}:${lineNumber}:${column}`;
    }
    return `${filePath}:${lineNumber}`;
  }
  return filePath;
}

/**
 * Open a file in Cursor editor
 */
async function openInEditor(request: OpenFileRequest): Promise<{ success: boolean; error?: string }> {
  const cwd = process.cwd();

  // Resolve file path
  let filePath = request.absolutePath || request.file;
  if (!path.isAbsolute(filePath)) {
    filePath = path.resolve(cwd, filePath);
  }

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return {
      success: false,
      error: `File not found: ${filePath}`,
    };
  }

  const lineNumber = request.lineNumber || request.line;
  const column = request.column;
  const fileWithPosition = formatFilePathWithPosition(filePath, lineNumber, column);

  return new Promise((resolve) => {
    try {
      launchEditor(
        fileWithPosition,
        'cursor', // Always use Cursor
        (fileName: string, errorMsg: string | null) => {
          const errorMessage = errorMsg || 'Unknown error launching editor';
          resolve({ success: false, error: errorMessage });
        }
      );

      setTimeout(() => {
        resolve({ success: true });
      }, 100);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      resolve({ success: false, error: `Failed to launch editor: ${errorMessage}` });
    }
  });
}

// Endpoints
const LAUNCH_EDITOR_ENDPOINT = '/__inspect-open-in-editor';
const CURSOR_PROMPT_ENDPOINT = '/__rn_ave__/cursor-prompt';
const STATUS_ENDPOINT = '/__rn_ave__/status';

function parseQueryParams(url: string): Record<string, string> {
  const queryIndex = url.indexOf('?');
  if (queryIndex === -1) return {};
  const queryString = url.slice(queryIndex + 1);
  const params: Record<string, string> = {};
  for (const pair of queryString.split('&')) {
    const [key, value] = pair.split('=');
    if (key) {
      params[decodeURIComponent(key)] = value ? decodeURIComponent(value) : '';
    }
  }
  return params;
}

/**
 * Create the Metro server middleware
 */
function createInspectorMiddleware() {
  return async function inspectorMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ) {
    const urlPath = req.url?.split('?')[0];

    // Open in editor endpoint
    if (urlPath === LAUNCH_EDITOR_ENDPOINT && req.method === 'GET') {
      const params = parseQueryParams(req.url || '');
      if (!params.file && !params.fileName) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Missing file parameter' }));
        return;
      }
      const request: OpenFileRequest = {
        file: params.file || params.fileName,
        lineNumber: params.line ? parseInt(params.line, 10) : undefined,
        column: params.column ? parseInt(params.column, 10) : undefined,
      };
      const result = await openInEditor(request);
      res.writeHead(result.success ? 200 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
      return;
    }

    // Status endpoint
    if (urlPath === STATUS_ENDPOINT && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', version: '1.0.0', editor: 'cursor' }));
      return;
    }

    // Cursor prompt endpoint - opens deeplink on Mac side
    if (urlPath === CURSOR_PROMPT_ENDPOINT && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => { body += chunk.toString(); });
      req.on('end', () => {
        try {
          const { promptText } = JSON.parse(body);
          if (!promptText || typeof promptText !== 'string') {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Missing promptText' }));
            return;
          }

          // Build Cursor deeplink URL
          const baseUrl = 'cursor://anysphere.cursor-deeplink/prompt';
          const encodedText = encodeURIComponent(promptText);
          const deeplinkUrl = `${baseUrl}?text=${encodedText}`;

          // Use execFile to open the deeplink on macOS
          execFile('open', [deeplinkUrl], (error) => {
            if (error) {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success: false, error: error.message }));
            } else {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ success: true }));
            }
          });
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Invalid request body' }));
        }
      });
      return;
    }

    next();
  };
}

/**
 * Metro configuration helper
 * Wraps your Metro config to add rn-ave middleware
 */
export function withAVE<T extends object>(metroConfig: T): T {
  const middleware = createInspectorMiddleware();
  const serverConfig = (metroConfig as any).server || {};
  const existingEnhanceMiddleware = serverConfig.enhanceMiddleware;

  return {
    ...metroConfig,
    server: {
      ...serverConfig,
      enhanceMiddleware: (middleware2: any, server: any) => {
        let enhanced = middleware2;
        if (existingEnhanceMiddleware) {
          enhanced = existingEnhanceMiddleware(middleware2, server);
        }
        return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
          middleware(req, res, () => { enhanced(req, res, next); });
        };
      },
    },
  };
}
