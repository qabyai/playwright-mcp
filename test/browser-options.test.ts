import { describe, expect, it } from 'vitest';
import { browserOptions, webSecurityDisabled } from '../src/lib/browser-options';

describe('webSecurityDisabled', () => {
  it('is off by default', () => {
    expect(webSecurityDisabled({}, ['node', 'server.js'])).toBe(false);
  });

  it.each(['1', 'true', 'ON', ' yes '])('PLAYWRIGHT_MCP_DISABLE_WEB_SECURITY=%s turns it on', v => {
    expect(webSecurityDisabled({ PLAYWRIGHT_MCP_DISABLE_WEB_SECURITY: v }, [])).toBe(true);
  });

  it.each(['0', 'false', 'off', ''])('PLAYWRIGHT_MCP_DISABLE_WEB_SECURITY=%s leaves it off', v => {
    expect(webSecurityDisabled({ PLAYWRIGHT_MCP_DISABLE_WEB_SECURITY: v }, [])).toBe(false);
  });

  it('--disable-web-security turns it on', () => {
    expect(webSecurityDisabled({}, ['node', 'server.js', '--disable-web-security'])).toBe(true);
  });
});

describe('browserOptions', () => {
  it('keeps web security and CSP by default', () => {
    const o = browserOptions(false);
    expect(o.launchArgs).not.toContain('--disable-web-security');
    expect(o.bypassCSP).toBe(false);
  });

  it('turns both off when opted in', () => {
    const o = browserOptions(true);
    expect(o.launchArgs).toContain('--disable-web-security');
    expect(o.bypassCSP).toBe(true);
  });
});
