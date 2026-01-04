#!/usr/bin/env node

// @ts-ignore
import { Hono } from 'hono';
// @ts-ignore
import { serve } from '@hono/node-server';
// @ts-ignore
import { streamSSE } from 'hono/streaming';
// @ts-ignore
import { cors } from 'hono/cors';
// @ts-ignore
import { createOpencode, createOpencodeClient } from '@opencode-ai/sdk';
import * as path from 'path';

import { spawn, execSync } from 'child_process';

interface ComponentInfo {
  name: string;
  props: Record<string, any>;
  source: { file: string; line: number; column?: number } | null;
}

interface ExtractedContext {
  componentName: string;
  componentHierarchy: ComponentInfo[];
  props: Record<string, any>;
  source: { file: string; line: number; column?: number } | null;
  jsxPreview: string;
  timestamp: number;
  userPrompt?: string;
  boxModel?: any;
}

interface SSEClient {
  send: (message: { event: string; data: string }) => void;
}

const app = new Hono();

let latestContext: ExtractedContext | null = null;
let currentSessionId: string | null = null;
const sseClients = new Set<SSEClient>();

// Parse command line arguments
const args = process.argv.slice(2);
let selectedModel = "google/gemini-3-flash";
let projectRoot = process.cwd();

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--model' && args[i + 1]) {
    selectedModel = args[i + 1];
    i++;
  } else if ((args[i] === '--cwd' || args[i] === '--project') && args[i + 1]) {
    projectRoot = path.resolve(args[i + 1]);
    i++;
  }
}

// Get project root
const PROJECT_ROOT = projectRoot;

// OpenCode server URL (default port)
const OPENCODE_URL = process.env.OPENCODE_URL || 'http://localhost:2222';

// Enable CORS
app.use('/*', cors());

/**
 * Logs with timestamp and emoji
 */
function log(emoji: string, message: string, data?: string) {
  const time = new Date().toLocaleTimeString();
  console.log(`[${time}] ${emoji} ${message}`);
  if (data) {
    data.split('\n').forEach(line => console.log(`         ${line}`));
  }
}

/**
 * Pretty print an object for debugging
 */
function debugLog(label: string, obj: any) {
  console.log(`\n┌─── ${label} ───`);
  console.log(JSON.stringify(obj, null, 2).split('\n').map(l => '│ ' + l).join('\n'));
  console.log('└' + '─'.repeat(50));
}

/**
 * Builds prompt for OpenCode
 */
function buildAgentPrompt(context: ExtractedContext): string {
  let prompt = '';

  if (context.userPrompt) {
    prompt += context.userPrompt + '\n\n';
  } else {
    prompt += 'Please review this React Native component and suggest improvements.\n\n';
  }

  prompt += `## Component Details\n`;
  prompt += `- **Name:** ${context.componentName}\n`;

  if (context.source) {
    // If path is relative, resolve it against the project root (where this server is running)
    let filePath = context.source.file;
    if (!path.isAbsolute(filePath)) {
      filePath = path.resolve(PROJECT_ROOT, filePath);
    }
    prompt += `- **File:** ${filePath}\n`;
    prompt += `- **Line:** ${context.source.line}\n`;
  }

  if (context.componentHierarchy.length > 0) {
    prompt += `- **Hierarchy:** ${context.componentHierarchy.map(c => c.name).join(' → ')}\n`;
  }

  return prompt;
}

/**
 * Checks if a port is busy
 */
function isPortBusy(port: number): boolean {
  try {
    if (process.platform === 'win32') {
      const result = execSync(`netstat -ano | findstr :${port}`, { stdio: ['pipe', 'pipe', 'ignore'] }).toString();
      return result.trim().length > 0;
    } else {
      execSync(`lsof -i tcp:${port} -t`, { stdio: ['ignore', 'ignore', 'ignore'] });
      return true;
    }
  } catch {
    return false;
  }
}

/**
 * Kills process on specified port
 */
function killProcessOnPort(port: number) {
  try {
    if (process.platform === 'win32') {
      // Find PID and kill it
      const result = execSync(`netstat -ano | findstr :${port}`).toString();
      const lines = result.trim().split('\n');
      if (lines.length > 0) {
        const parts = lines[0].trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (pid && pid !== '0') {
          log('💀', `Killing process on port ${port} (PID: ${pid})...`);
          execSync(`taskkill /F /PID ${pid}`);
        }
      }
    } else {
      log('💀', `Killing process on port ${port}...`);
      execSync(`kill -9 $(lsof -t -i:${port})`, { stdio: 'ignore' });
    }
    return true;
  } catch (e) {
    // If no process found, it will fail, which is fine
    return false;
  }
}

/**
 * Starts opencode server on specified port, if not already running.
 */
let opencodeStarted = false;
let opencodeProcess: ReturnType<typeof spawn> | null = null;

function startOpencodeServerIfNeeded(port: number = 2222) {
  if (opencodeStarted) return;

  if (isPortBusy(port)) {
    log('⚡️', `Port ${port} is busy, assuming OpenCode server is already running.`);
    opencodeStarted = true;
    return;
  }

  log('⚡️', `Starting OpenCode server on port ${port}...`);
  // Start opencode as a subprocess (assumed to be on PATH)
  opencodeProcess = spawn('opencode', ['--port', String(port)], {
    stdio: ['ignore', 'inherit', 'inherit'],
    detached: true
  });

  opencodeProcess.unref?.();
  opencodeStarted = true;

  setTimeout(() => {
    log('✅', 'OpenCode server process started');
  }, 4000);

  // Optionally, handle exit/errors
  opencodeProcess.on?.('error', (e: any) => {
    log('❌', 'Failed to start opencode server', e?.toString());
  });
}

/**
 * Runs OpenCode SDK to process the request
 */
async function runOpenCode(context: ExtractedContext): Promise<string> {
  const prompt = buildAgentPrompt(context);

  console.log('\n' + '═'.repeat(70));
  log('🤖', 'STARTING OPENCODE AGENT');
  console.log('═'.repeat(70));
  log('📝', 'Prompt:', prompt);
  console.log('─'.repeat(70));

  let result = '';

  try {
    let client;

    // ALWAYS kill existing server on port 2222 to ensure correct directory
    log('💀', 'Ensuring fresh OpenCode server session...');
    killProcessOnPort(2222);

    // Wait a bit for port to be freed
    await new Promise(r => setTimeout(r, 500));

    // Not running, so we start it via SDK which spawns it
    log('⚡️', `Starting new OpenCode server on port 2222 with model ${selectedModel}...`);
    const opencode = await createOpencode({
      hostname: "127.0.0.1",
      port: 2222,
      config: {
        model: selectedModel,
      },
    });
    client = opencode.client;

    // Verify connection by getting config
    const configResponse = await client.config.get();
    if (configResponse.error) {
      // Print error message in red
      console.error('\x1b[31m%s\x1b[0m', `Failed to connect to OpenCode: ${JSON.stringify(configResponse.error)}`);
      throw new Error(`Failed to connect to OpenCode: ${JSON.stringify(configResponse.error)}`);
    }
    log('✅', 'Connected to OpenCode');

    // Verify directory
    const pathResponse = await client.path.get();
    if (pathResponse.data) {
      const serverDir = path.resolve(pathResponse.data.directory);
      const expectedDir = path.resolve(PROJECT_ROOT);
      log('📂', `OpenCode working directory: ${serverDir}`);

      if (serverDir !== expectedDir) {
        log('⚠️', 'Warning: OpenCode reported directory mismatch even after restart.');
        log('  ', `Expected: ${expectedDir}`);
      }
    }

    debugLog('Config Response', configResponse.data?.model);

    // Create a new session
    log('📋', 'Creating session...');
    const sessionResponse = await client.session.create({
      body: { title: `RN-AVE: ${context.componentName}` }
    });

    if (sessionResponse.error || !sessionResponse.data) {
      throw new Error(`Failed to create session: ${JSON.stringify(sessionResponse.error)}`);
    }
    const session = sessionResponse.data;
    currentSessionId = session.id;
    log('✅', `Session created: ${session.id}`);
    debugLog('Session', session);

    // Send prompt and wait for response
    log('💬', 'Sending prompt to OpenCode...');
    log('⏳', 'Waiting for AI response (this may take a moment)...');

    const response = await client.session.prompt({
      path: { id: session.id },
      body: {
        parts: [{ type: 'text', text: prompt }],
      },
    });

    if (response.error) {
      throw new Error(`Prompt failed: ${JSON.stringify(response.error)}`);
    }

    log('✅', 'Got response from OpenCode');
    debugLog('Prompt Response', response.data);

    // Get all messages to see the full conversation
    const messages = await client.session.messages({
      path: { id: session.id }
    });

    if (messages.data) {
      log('📜', `Session has ${messages.data.length} messages`);

      console.log('\n' + '═'.repeat(70));
      console.log('📨 ALL MESSAGES FROM OPENCODE:');
      console.log('═'.repeat(70));

      // Log each message in detail
      for (let i = 0; i < messages.data.length; i++) {
        const msg: any = messages.data[i];
        console.log(`\n┌─── Message ${i + 1}: ${msg.info.role.toUpperCase()} ───`);
        console.log(`│ ID: ${msg.info.id}`);
        console.log(`│ Role: ${msg.info.role}`);
        console.log(`│ Created: ${msg.info.time.created}`);
        console.log(`│ Parts: ${msg.parts?.length || 0}`);

        if (msg.parts) {
          for (let j = 0; j < msg.parts.length; j++) {
            const part: any = msg.parts[j];
            console.log(`│`);
            console.log(`│ ── Part ${j + 1}: ${part.type} ──`);

            if (part.type === 'text' && part.text) {
              console.log(`│ Text:`);
              part.text.split('\n').forEach((line: any) => {
                console.log(`│   ${line}`);
              });
              // Save the last assistant text as result
              if (msg.info.role === 'assistant') {
                result = part.text;
              }
            } else if (part.type === 'tool') {
              const toolPart = part as any;
              console.log(`│ Tool Name: ${toolPart.name || toolPart.toolName || 'unknown'}`);
              console.log(`│ Tool ID: ${toolPart.id || toolPart.toolCallId || 'unknown'}`);
              if (toolPart.input) {
                console.log(`│ Input: ${JSON.stringify(toolPart.input).substring(0, 200)}...`);
              }
              if (toolPart.output) {
                console.log(`│ Output: ${JSON.stringify(toolPart.output).substring(0, 200)}...`);
              }
            } else {
              // Log any other part type
              console.log(`│ Data: ${JSON.stringify(part).substring(0, 300)}...`);
            }
          }
        }
        console.log('└' + '─'.repeat(50));
      }

      console.log('\n' + '═'.repeat(70));
    }

    console.log('─'.repeat(70));
    log('🎉', 'OpenCode agent finished');
    if (result) {
      log('📄', 'Final result preview:', result.substring(0, 500) + (result.length > 500 ? '...' : ''));
    }
    console.log('═'.repeat(70) + '\n');

    return result;

  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    log('❌', 'OpenCode error:', errorMsg);
    if (error instanceof Error && error.stack) {
      console.log('Stack:', error.stack);
    }
    console.log('═'.repeat(70) + '\n');
    throw error;
  }
}

// Receive context from RN app
app.post('/context', async (c: any) => {
  try {
    const context = await (c.req.json() as Promise<ExtractedContext>);
    latestContext = context;

    console.log('\n' + '═'.repeat(70));
    log('📱', 'RECEIVED FROM REACT NATIVE APP');
    console.log('═'.repeat(70));

    log('📦', `Component: ${context.componentName}`);
    if (context.source) {
      log('📁', `File: ${context.source.file}:${context.source.line}`);
    }
    if (context.componentHierarchy.length > 0) {
      log('🏗️', `Hierarchy: ${context.componentHierarchy.map((h: any) => h.name).join(' → ')}`);
    }
    log('🎨', `Props: ${JSON.stringify(context.props)}`);

    if (context.userPrompt) {
      log('💬', `User prompt: "${context.userPrompt}"`);
    }

    console.log('─'.repeat(70));

    // Run OpenCode if there's a prompt
    let agentResult = '';
    if (context.userPrompt) {
      try {
        agentResult = await runOpenCode(context);
      } catch (error) {
        agentResult = `Error: ${error instanceof Error ? error.message : String(error)}`;
      }
    } else {
      log('💡', 'No prompt provided. Add a prompt in the app to trigger OpenCode.');
    }

    // Notify SSE clients
    const formatted = formatForSSE(context, agentResult);
    for (const client of sseClients) {
      try {
        client.send({ event: 'context', data: formatted });
      } catch (error) {
        log('⚠️', 'Error sending to SSE client');
      }
    }

    return c.json({
      success: true,
      agentRan: !!context.userPrompt,
      result: agentResult,
    });

  } catch (error) {
    log('❌', 'Error processing context', String(error));
    return c.json({ success: false, error: String(error) }, 500);
  }
});

// SSE endpoint
app.get('/events', async (c: any) => {
  log('🔌', 'New SSE connection');

  return streamSSE(c, async (stream: any) => {
    const client: SSEClient = {
      send: async (msg) => {
        await stream.writeSSE({ ...msg });
      },
    };

    sseClients.add(client);

    if (latestContext) {
      await stream.writeSSE({
        event: 'context',
        data: formatForSSE(latestContext, ''),
      });
    }

    await stream.writeSSE({
      event: 'connected',
      data: 'Connected to rn-ave OpenCode server',
    });

    const interval = setInterval(async () => {
      try {
        await stream.writeSSE({ event: 'ping', data: '' });
      } catch {
        clearInterval(interval);
        sseClients.delete(client);
      }
    }, 30000);

    stream.onAbort(() => {
      clearInterval(interval);
      sseClients.delete(client);
    });
  });
});

// Status endpoint
app.get('/status', (c: any) => {
  return c.json({
    connected: sseClients.size > 0,
    hasContext: latestContext !== null,
    clients: sseClients.size,
    lastComponent: latestContext?.componentName,
    opencodeUrl: OPENCODE_URL,
    opencodeProcessStarted: opencodeStarted
  });
});

// Get latest context
app.get('/context', (c: any) => {
  if (latestContext) {
    return c.json(latestContext);
  }
  return c.json({ error: 'No context available' }, 404);
});

// Health check
app.get('/health', (c: any) => {
  return c.json({ status: 'ok', service: 'rn-ave-opencode' });
});

/**
 * Format for SSE clients
 */
function formatForSSE(context: ExtractedContext, agentResult: string): string {
  const lines: string[] = [];

  lines.push(`## Component: ${context.componentName}`);
  if (context.source) {
    lines.push(`File: \`${context.source.file}:${context.source.line}\``);
  }
  if (context.userPrompt) {
    lines.push(`\n### Request\n${context.userPrompt}`);
  }
  if (agentResult) {
    lines.push(`\n### Agent Response\n${agentResult}`);
  }

  return lines.join('\n');
}

/**
 * Starts the server
 */
export function startServer(port = 4569) {
  serve(
    {
      fetch: app.fetch,
      port,
    },
    (info: any) => {
      console.log('\n' + '═'.repeat(70));
      console.log('🚀 RN-AVE + OPENCODE SERVER');
      console.log('═'.repeat(70));
      console.log(`
    Port:         ${info.port}
    Project:      ${PROJECT_ROOT}
    Model:        ${selectedModel}
    OpenCode URL: ${OPENCODE_URL}
    
    OpenCode server will be started automatically on port 2222 if needed.
    
    How to use:
    ─────────────────────────────────────────
    1. Run your React Native app
    2. Tap 🔍 → tap a component
    3. Enter a prompt like "add dark mode support"
    4. Tap "OpenCode"
    5. Watch OpenCode modify your code here!
 `);
      console.log('═'.repeat(70));
      console.log('   Waiting for React Native app...\n');
    }
  );
}

// Run server if executed directly
const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 4569;
startServer(port);
