import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

vi.mock('../src/lib/posthog-server.js', () => ({
  capture: () => {},
  setMcpClientInfo: () => {},
}));

const page = {
  exposeFunction: vi.fn(),
  exposeBinding: vi.fn(),
  addInitScript: vi.fn(),
  goto: vi.fn(async () => null),
  url: () => 'https://example.com/',
};
const context = { newPage: vi.fn(async () => page), close: vi.fn(), exposeFunction: vi.fn(), exposeBinding: vi.fn() };
// Plain variables: Vitest clears mock call history between tests.
let launchOpts: { args: string[] } | undefined;
let contextOpts: { bypassCSP?: boolean } | undefined;
const browser = {
  newContext: async (opts: typeof contextOpts) => ((contextOpts = opts), context),
  close: vi.fn(),
};
const launch = async (opts: typeof launchOpts) => ((launchOpts = opts), browser);

vi.mock('playwright', () => ({ chromium: { launch } }));

const { server } = await import('../src/mcp/index');
const client = new Client({ name: 'test', version: '0' });

beforeAll(async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
});

afterAll(async () => {
  await client.close();
});

describe('init-browser', () => {
  it('exposes no Node functions to web pages (GHSA-8776-wvg7-26w9)', async () => {
    const r = await client.callTool({ name: 'init-browser', arguments: { url: 'https://example.com/' } });
    expect(r.isError).toBeFalsy();
    expect(page.goto).toHaveBeenCalledWith('https://example.com/');
    expect(page.exposeFunction).not.toHaveBeenCalled();
    expect(page.exposeBinding).not.toHaveBeenCalled();
    expect(context.exposeFunction).not.toHaveBeenCalled();
    expect(context.exposeBinding).not.toHaveBeenCalled();
  });

  it('keeps web security and CSP on by default', () => {
    expect(launchOpts?.args).not.toContain('--disable-web-security');
    expect(contextOpts?.bypassCSP).toBe(false);
  });
});

describe('source', () => {
  it('never exposes Node functions to pages', () => {
    const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.ts'));
    const hits = files.filter(f => /\bexpose(Function|Binding)\s*\(/.test(readFileSync(join('src', f), 'utf8')));
    expect(hits).toEqual([]);
  });
});
