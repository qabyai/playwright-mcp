import { afterEach, describe, expect, it, vi } from 'vitest';
import { secureEvalAsync } from '../src/mcp/eval';

afterEach(() => {
  vi.useRealTimers();
});

describe('secureEvalAsync', () => {
  it('returns the result, logs and errors', async () => {
    const r = await secureEvalAsync({} as never, 'async function run(page) { console.log("hi"); return 1 + 1; }');
    expect(r).toMatchObject({ result: 2, logs: ['[log] hi'], errors: [] });
  });

  it('stops synchronous code that never returns', async () => {
    const r = await secureEvalAsync({} as never, 'function run(page) { while (true) {} }', {}, 200);
    expect(r).toMatchObject({ error: true });
    expect((r as { message: string }).message).toMatch(/timed out/i);
  });

  it('returns an error result when the code runs past the time limit', async () => {
    vi.useFakeTimers();
    const p = secureEvalAsync({} as never, 'async function run(page) { await new Promise(() => {}); }');
    await vi.advanceTimersByTimeAsync(60000);
    const r = await p;
    expect(r).toMatchObject({ error: true });
    expect((r as { message: string }).message).toMatch(/timed out after 60 s/);
  });
});
