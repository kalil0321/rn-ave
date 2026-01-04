# @rn-ave/opencode 🤖

OpenCode agent bridge for `rn-ave`. This server receives component context from your React Native app and triggers the [OpenCode](https://opencode.ai) AI agent to modify your code.

## Installation

```bash
npm install @rn-ave/opencode --save-dev
```

## Usage

Run the server from your project root:

```bash
npx @rn-ave/opencode
```

### Options

| Flag | Description | Default |
|------|-------------|---------|
| `--model` | Specify the AI model to use | `google/gemini-3-flash` |
| `--port` | The port for this bridge server | `4569` |
| `--project` | The project root path | `process.cwd()` |

### Example

```bash
npx @rn-ave/opencode --model anthropic/claude-3-5-sonnet-20241022
```

## How it works

1. The bridge server listens on port `4569`.
2. When you tap "OpenCode" in the `rn-ave` app UI, it sends the component's source, props, and JSX preview.
3. This server ensures a fresh OpenCode session is running on port `2222` for your current directory.
4. It passes your prompt and the component context to the OpenCode SDK.
5. OpenCode's agent analyzes your files and applies the requested changes.
