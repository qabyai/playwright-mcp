#!/usr/bin/env node

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { server } from './mcp/index';
import { showTelemetryNoticeOnce } from './lib/telemetry.js';
import { shutdownTelemetry } from './lib/posthog-server.js';

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('MCP Server started');
  showTelemetryNoticeOnce();

  // The MCP client closed stdin: send queued telemetry, then exit.
  process.stdin.once('end', async () => {
    await shutdownTelemetry();
    process.exit(0);
  });
}

main().catch(error => {
  console.error('Fatal error in main', error);
  process.exit(1);
});
