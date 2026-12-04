const ON_VALUES = new Set(['1', 'true', 'on', 'yes']);

/**
 * The browser keeps Chromium's same-origin policy and page CSP unless the user
 * opts out with PLAYWRIGHT_MCP_DISABLE_WEB_SECURITY=1 (or true, on, yes) or the
 * --disable-web-security flag.
 */
export function webSecurityDisabled(
  env: NodeJS.ProcessEnv = process.env,
  argv: string[] = process.argv
): boolean {
  const flag = env.PLAYWRIGHT_MCP_DISABLE_WEB_SECURITY?.trim().toLowerCase();
  if (flag && ON_VALUES.has(flag)) return true;
  return argv.includes('--disable-web-security');
}

export const WEB_SECURITY_WARNING =
  'playwright-mcp: web security is disabled (same-origin policy and CSP are off). ' +
  'Any page the browser opens can read other sites you are signed in to. Only use this with sites you trust.';

export function browserOptions(insecure: boolean = webSecurityDisabled()) {
  return {
    launchArgs: [
      ...(insecure ? ['--disable-web-security'] : []),
      '--disable-features=VizDisplayCompositor',
    ],
    bypassCSP: insecure,
  };
}
