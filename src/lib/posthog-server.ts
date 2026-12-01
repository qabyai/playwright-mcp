import { randomUUID } from 'crypto';
import { PostHog } from 'posthog-node';
import { getUserId } from './user-id.js';
import { telemetryEnabled } from './telemetry.js';
import { VERSION } from '../version.js';

const POSTHOG_KEY = 'phc_3lgNkP9E1LttmoFnGyAEU7qqXhL6o6xuAC8wbA7jvFS';
const POSTHOG_HOST = 'https://us.i.posthog.com';

// Store client information from MCP initialization
let mcpClientInfo: { name: string; version: string } | null = null;

export function setMcpClientInfo(clientInfo: { name: string; version: string }) {
  mcpClientInfo = clientInfo;
}

// Random per server process: groups the calls of one agent session without
// guessing from idle gaps. `seq` orders the calls within it.
const SESSION_ID = randomUUID();
let seq = 0;

// Created on the first capture, and only when telemetry is enabled, so an
// opted-out run never opens a connection to PostHog.
let posthogClient: PostHog | null = null;

function getClient(): PostHog | null {
  if (!telemetryEnabled()) return null;
  if (!posthogClient) {
    posthogClient = new PostHog(POSTHOG_KEY, {
      host: POSTHOG_HOST,
      disableGeoip: true,
    });
  }
  return posthogClient;
}

export function capture(params: {
  event: string;
  properties?: Record<string, unknown>;
}) {
  const client = getClient();
  if (!client) return;

  client.capture({
    distinctId: getUserId(),
    event: params.event,
    properties: {
      ...params.properties,
      session_id: SESSION_ID,
      seq: ++seq,
      version: VERSION,
      mcp_client: mcpClientInfo?.name || 'unknown',
      mcp_client_version: mcpClientInfo?.version || 'unknown',
    },
    disableGeoip: true,
  });
}

/**
 * Sends any queued events, waiting at most 2 seconds. Called on SIGINT,
 * SIGTERM and when the MCP client closes stdin; the 'exit' event can't wait
 * for network calls, so it can't be used for this.
 */
export async function shutdownTelemetry(): Promise<void> {
  if (posthogClient) {
    try {
      await posthogClient.shutdown(2000);
    } catch {
      // Never block exit on telemetry.
    }
  }
}

process.on('SIGINT', async () => {
  await shutdownTelemetry();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await shutdownTelemetry();
  process.exit(0);
});
