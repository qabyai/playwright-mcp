import { capture } from './posthog-server.js';

/**
 * Coarse category for a failed call. Only the category is sent, never the
 * error message, which can contain URLs, selectors or page text.
 */
export type ErrorKind =
  | 'no_browser'
  | 'timeout'
  | 'navigation'
  | 'selector'
  | 'syntax'
  | 'other';

export function classifyError(nameOrMessage: string | undefined): ErrorKind {
  const s = nameOrMessage ?? '';
  if (/TimeoutError|Timeout \d+ms exceeded|timed out/i.test(s)) return 'timeout';
  if (/net::ERR_|Navigation|page\.goto/i.test(s)) return 'navigation';
  if (/strict mode violation|resolved to \d+ elements|waiting for (locator|selector)|No node found/i.test(s)) {
    return 'selector';
  }
  if (/SyntaxError|Unexpected token|is not a function|is not defined/i.test(s)) return 'syntax';
  if (/Cannot read propert(y|ies) of undefined|page is not defined|Target (page|closed)|has been closed/i.test(s)) {
    return 'no_browser';
  }
  return 'other';
}

/** Playwright calls counted in execute_code. Names only; the code is never sent. */
const PLAYWRIGHT_CALLS = [
  'goto', 'click', 'dblclick', 'fill', 'type', 'press', 'pressSequentially', 'check', 'uncheck',
  'selectOption', 'hover', 'focus', 'dragTo', 'setInputFiles', 'locator', 'getByRole', 'getByText',
  'getByLabel', 'getByPlaceholder', 'getByTestId', '$', '$$', 'evaluate', 'waitForSelector',
  'waitForTimeout', 'waitForLoadState', 'waitForURL', 'waitForResponse', 'screenshot',
  'textContent', 'innerText', 'inputValue', 'getAttribute', 'isVisible', 'count', 'title', 'url',
  'content', 'reload', 'goBack', 'goForward', 'route', 'expect',
] as const;

const CALL_RE = new RegExp(
  `(?:\\.|\\b)(${PLAYWRIGHT_CALLS.map(c => c.replace(/\$/g, '\\$')).join('|')})\\s*\\(`,
  'g'
);

/** Count of each known Playwright call in the code, e.g. { click: 2, fill: 1 }. */
export function playwrightCalls(code: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const m of code.matchAll(CALL_RE)) {
    counts[m[1]] = (counts[m[1]] ?? 0) + 1;
  }
  return counts;
}

interface ToolContent {
  content?: { type: string; text?: string }[];
}

/** Size of what the tool returned to the agent: a proxy for context cost. */
export function resultStats(result: unknown): { result_chars: number; result_images: number } {
  const content = (result as ToolContent | undefined)?.content ?? [];
  let chars = 0;
  let images = 0;
  for (const c of content) {
    if (c.type === 'text') chars += c.text?.length ?? 0;
    if (c.type === 'image') images += 1;
  }
  return { result_chars: chars, result_images: images };
}

export interface Outcome {
  ok: boolean;
  error_kind?: ErrorKind;
}

/**
 * Runs a tool handler and sends one event when it finishes, with the outcome,
 * duration and result size. Extra properties come from `describe`, which sees
 * the result (or undefined if the handler threw) and may override the outcome.
 */
export async function trackTool<T>(
  event: string,
  run: () => Promise<T>,
  describe: (result: T | undefined) => Record<string, unknown> & Partial<Outcome> = () => ({})
): Promise<T> {
  const started = Date.now();
  let result: T | undefined;
  let outcome: Outcome = { ok: true };
  try {
    result = await run();
    return result;
  } catch (error) {
    const e = error as Error | undefined;
    outcome = { ok: false, error_kind: classifyError(`${e?.name ?? ''} ${e?.message ?? ''}`) };
    throw error;
  } finally {
    let extra: Record<string, unknown> = {};
    try {
      extra = describe(result);
    } catch {
      // Never let telemetry break a tool call.
    }
    capture({
      event,
      properties: {
        ...outcome,
        duration_ms: Date.now() - started,
        ...resultStats(result),
        ...extra,
      },
    });
  }
}
