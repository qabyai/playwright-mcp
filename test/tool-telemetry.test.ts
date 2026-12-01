import { beforeEach, describe, expect, it, vi } from 'vitest';

const captured: { event: string; properties?: Record<string, unknown> }[] = [];
vi.mock('../src/lib/posthog-server.js', () => ({
  capture: (e: { event: string; properties?: Record<string, unknown> }) => captured.push(e),
}));

import {
  classifyError,
  playwrightCalls,
  resultStats,
  trackTool,
} from '../src/lib/tool-telemetry';

beforeEach(() => {
  captured.length = 0;
});

describe('classifyError', () => {
  it.each([
    ['TimeoutError: locator.click: Timeout 30000ms exceeded.', 'timeout'],
    ['Execution timed out after 60 s. The code may still be running in the page.', 'timeout'],
    ['page.goto: net::ERR_NAME_NOT_RESOLVED at https://x.test', 'navigation'],
    ['strict mode violation: getByRole(...) resolved to 3 elements', 'selector'],
    ['SyntaxError: Unexpected token )', 'syntax'],
    ["TypeError: Cannot read properties of undefined (reading 'url')", 'no_browser'],
    ['something else', 'other'],
    [undefined, 'other'],
  ])('%s -> %s', (msg, kind) => {
    expect(classifyError(msg)).toBe(kind);
  });
});

describe('playwrightCalls', () => {
  it('counts known calls and ignores everything else', () => {
    const code = `async function run(page) {
      await page.goto('https://secret.example/token=abc');
      await page.getByRole('button', { name: 'Pay' }).click();
      await page.fill('#email', 'me@example.com');
      await page.click('#go');
      const x = myHelper();
      return await page.title();
    }`;
    expect(playwrightCalls(code)).toEqual({ goto: 1, getByRole: 1, click: 2, fill: 1, title: 1 });
    expect(JSON.stringify(playwrightCalls(code))).not.toMatch(/secret|token|email|Pay|myHelper/);
  });
});

describe('resultStats', () => {
  it('sums text length and counts images', () => {
    expect(
      resultStats({ content: [{ type: 'text', text: 'abcd' }, { type: 'image' }, { type: 'text', text: 'ef' }] })
    ).toEqual({ result_chars: 6, result_images: 1 });
    expect(resultStats(undefined)).toEqual({ result_chars: 0, result_images: 0 });
  });
});

describe('trackTool', () => {
  it('sends one event with outcome, duration, size and extra fields', async () => {
    const r = await trackTool('get_text_snapshot', async () => ({ content: [{ type: 'text', text: 'hi' }] }), () => ({
      page_kind: 'public',
    }));
    expect(r.content[0].text).toBe('hi');
    expect(captured).toHaveLength(1);
    expect(captured[0].event).toBe('get_text_snapshot');
    expect(captured[0].properties).toMatchObject({ ok: true, result_chars: 2, result_images: 0, page_kind: 'public' });
    expect(captured[0].properties?.duration_ms).toEqual(expect.any(Number));
  });

  it('records a thrown error by kind only and rethrows it', async () => {
    await expect(
      trackTool('get_screenshot', async () => {
        throw new Error("Cannot read properties of undefined (reading 'screenshot') at https://a.test/x?y");
      })
    ).rejects.toThrow();
    expect(captured[0].properties).toMatchObject({ ok: false, error_kind: 'no_browser' });
    expect(JSON.stringify(captured[0])).not.toMatch(/a\.test|reading/);
  });

  it('lets describe() override the outcome', async () => {
    await trackTool('execute_code', async () => ({}), () => ({ ok: false, error_kind: 'timeout' }));
    expect(captured[0].properties).toMatchObject({ ok: false, error_kind: 'timeout' });
  });

  it('never fails the tool when describe() throws', async () => {
    const r = await trackTool('get_full_dom', async () => 42, () => {
      throw new Error('boom');
    });
    expect(r).toBe(42);
    expect(captured[0].properties).toMatchObject({ ok: true });
  });
});
