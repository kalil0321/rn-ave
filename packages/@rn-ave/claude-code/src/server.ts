#!/usr/bin/env node

import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { streamSSE } from 'hono/streaming';
import { cors } from 'hono/cors';
import { query } from '@anthropic-ai/claude-agent-sdk';

interface ExtractedContext {
  componentName: string;
  componentHierarchy: string[];
  props: Record<string, any>;
  source: { file: string; line: number; column?: number } | null;
  jsxPreview: string;
  timestamp: number;
  userPrompt?: string;
}

interface SSEClient {
  send: (message: { event: string; data: string }) => void;
}

const app = new Hono();

let latestContext: ExtractedContext | null = null;
const sseClients = new Set<SSEClient>();

// Get project root
const PROJECT_ROOT = process.cwd();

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
 * Builds prompt for Claude Agent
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
    prompt += `- **File:** ${context.source.file}\n`;
    prompt += `- **Line:** ${context.source.line}\n`;
  }
  
  if (context.componentHierarchy.length > 0) {
    prompt += `- **Hierarchy:** ${context.componentHierarchy.join(' → ')}\n`;
  }
  
  return prompt;
}

/**
 * Runs Claude Agent SDK to process the request
 */
async function runClaudeAgent(context: ExtractedContext): Promise<string> {
  const prompt = buildAgentPrompt(context);
  
  console.log('\n' + '═'.repeat(70));
  log('🤖', 'STARTING CLAUDE AGENT');
  console.log('═'.repeat(70));
  log('📝', 'Prompt:', prompt);
  console.log('─'.repeat(70));
  
  let result = '';
  let toolsUsed: string[] = [];
  
  try {
    for await (const message of query({
      prompt,
      options: {
        allowedTools: ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash'],
        permissionMode: 'acceptEdits', // Auto-accept file edits
      }
    })) {
      // Log different message types
      if (message.type === 'system' && message.subtype === 'init') {
        log('🔗', `Session started: ${message.session_id}`);
      }
      
      if (message.type === 'assistant' && message.message) {
        // Claude's text response
        const content = message.message.content;
        if (Array.isArray(content)) {
          for (const block of content) {
            if (block.type === 'text') {
              log('💬', 'Claude says:', block.text);
              result += block.text + '\n';
            }
            if (block.type === 'tool_use') {
              log('🔧', `Using tool: ${block.name}`, JSON.stringify(block.input, null, 2));
              toolsUsed.push(block.name);
            }
          }
        }
      }
      
      if (message.type === 'result') {
        log('✅', 'Agent completed');
        if ('result' in message && message.result) {
          result = message.result as string;
        }
      }
      
      // Log tool results
      if (message.type === 'user' && message.message?.content) {
        const content = message.message.content;
        if (Array.isArray(content)) {
          for (const block of content) {
            if (block.type === 'tool_result') {
              const preview = typeof block.content === 'string' 
                ? block.content.substring(0, 200) 
                : JSON.stringify(block.content).substring(0, 200);
              log('📄', `Tool result:`, preview + (preview.length >= 200 ? '...' : ''));
            }
          }
        }
      }
    }
    
    console.log('─'.repeat(70));
    log('🎉', `Agent finished. Tools used: ${toolsUsed.join(', ') || 'none'}`);
    console.log('═'.repeat(70) + '\n');
    
    return result;
    
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    log('❌', 'Agent error:', errorMsg);
    console.log('═'.repeat(70) + '\n');
    throw error;
  }
}

// Receive context from RN app
app.post('/context', async (c) => {
  try {
    const context = await c.req.json<ExtractedContext>();
    latestContext = context;

    console.log('\n' + '═'.repeat(70));
    log('📱', 'RECEIVED FROM REACT NATIVE APP');
    console.log('═'.repeat(70));
    
    log('📦', `Component: ${context.componentName}`);
    if (context.source) {
      log('📁', `File: ${context.source.file}:${context.source.line}`);
    }
    if (context.componentHierarchy.length > 0) {
      log('🏗️', `Hierarchy: ${context.componentHierarchy.join(' → ')}`);
    }
    log('🎨', `Props: ${JSON.stringify(context.props)}`);
    
    if (context.userPrompt) {
      log('💬', `User prompt: "${context.userPrompt}"`);
    }
    
    console.log('─'.repeat(70));

    // Run Claude Agent if there's a prompt
    let agentResult = '';
    if (context.userPrompt) {
      try {
        agentResult = await runClaudeAgent(context);
      } catch (error) {
        agentResult = `Error: ${error instanceof Error ? error.message : String(error)}`;
      }
    } else {
      log('💡', 'No prompt provided. Add a prompt in the app to trigger Claude Agent.');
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
app.get('/events', async (c) => {
  log('🔌', 'New SSE connection');

  return streamSSE(c, async (stream) => {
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
      data: 'Connected to rn-ave Claude Code server',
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
app.get('/status', (c) => {
  return c.json({
    connected: sseClients.size > 0,
    hasContext: latestContext !== null,
    clients: sseClients.size,
    lastComponent: latestContext?.componentName,
  });
});

// Get latest context
app.get('/context', (c) => {
  if (latestContext) {
    return c.json(latestContext);
  }
  return c.json({ error: 'No context available' }, 404);
});

// Health check
app.get('/health', (c) => {
  return c.json({ status: 'ok', service: 'rn-ave-claude-code' });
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
export function startServer(port = 4568) {
  serve(
    {
      fetch: app.fetch,
      port,
    },
    (info) => {
      console.log('\n' + '═'.repeat(70));
      console.log('🚀 RN-AVE + CLAUDE AGENT SERVER');
      console.log('═'.repeat(70));
      console.log(`
   Port:       ${info.port}
   Project:    ${PROJECT_ROOT}
   
   This server uses the Claude Agent SDK to:
   • Read and edit files automatically
   • Run terminal commands
   • Search your codebase
   
   How to use:
   ─────────────────────────────────────────
   1. Run your React Native app
   2. Tap 🔍 → tap a component
   3. Enter a prompt like "add dark mode support"
   4. Tap "Send to Claude"
   5. Watch Claude modify your code here!
`);
      console.log('═'.repeat(70));
      console.log('   Waiting for React Native app...\n');
    }
  );
}

// Run server if executed directly
if (require.main === module) {
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 4568;
  startServer(port);
}
