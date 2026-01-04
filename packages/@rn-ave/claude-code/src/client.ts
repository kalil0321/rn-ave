// Duplicate necessary types to avoid cross-package imports
interface ExtractedContext {
  componentName: string;
  componentHierarchy: string[];
  props: Record<string, any>;
  source: { file: string; line: number; column?: number } | null;
  jsxPreview: string;
  timestamp: number;
}

interface AgentStatus {
  connected: boolean;
  hasContext: boolean;
}

const SERVER_URL = 'http://localhost:4568';

/**
 * Sends context to the Claude Code agent server
 */
export async function sendContextToAgent(context: ExtractedContext): Promise<void> {
  try {
    const response = await fetch(`${SERVER_URL}/context`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(context),
    });

    if (!response.ok) {
      throw new Error(`Server responded with ${response.status}`);
    }

    await response.json();
  } catch (error) {
    throw error;
  }
}

/**
 * Checks the status of the Claude Code agent server
 */
export async function checkAgentStatus(): Promise<AgentStatus> {
  try {
    const response = await fetch(`${SERVER_URL}/status`);
    if (!response.ok) {
      return { connected: false, hasContext: false };
    }

    const data = await response.json() as { connected?: boolean; hasContext?: boolean };
    return {
      connected: data.connected ?? false,
      hasContext: data.hasContext ?? false,
    };
  } catch {
    return { connected: false, hasContext: false };
  }
}
