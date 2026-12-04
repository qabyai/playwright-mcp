import { Page } from 'playwright';
import vm from 'vm';

// NOT a security boundary. node:vm does not isolate code: anything that runs
// here can reach the host process (for example through Promise.constructor).
// Only pass code from the MCP client, which is trusted; never from a web page.
export const secureEvalAsync = async (
  page: Page,
  code: string,
  context = {},
  // Longer than Playwright's 30 s default action timeout, so its own
  // clearer errors surface first.
  timeoutMs = 60000
) => {
  const filename = 'eval.js';

  let logs: string[] = [];
  let errors: string[] = [];

  // Code should already be a function declaration
  // Just need to execute it with page argument
  const wrappedCode = `
    ${code}
    run(page);
  `;

  // Create restricted sandbox with provided context
  const sandbox = {
    // Core async essentials
    Promise,
    setTimeout,
    clearTimeout,
    setImmediate,
    clearImmediate,

    // Pass page object to sandbox
    page,

    // Capture all console methods
    console: {
      log: (...args: any[]) => {
        const msg = args.map(arg => String(arg)).join(' ');
        logs.push(`[log] ${msg}`);
      },
      error: (...args: any[]) => {
        const msg = args.map(arg => String(arg)).join(' ');
        errors.push(`[error] ${msg}`);
      },
      warn: (...args: any[]) => {
        const msg = args.map(arg => String(arg)).join(' ');
        logs.push(`[warn] ${msg}`);
      },
      info: (...args: any[]) => {
        const msg = args.map(arg => String(arg)).join(' ');
        logs.push(`[info] ${msg}`);
      },
      debug: (...args: any[]) => {
        const msg = args.map(arg => String(arg)).join(' ');
        logs.push(`[debug] ${msg}`);
      },
      trace: (...args: any[]) => {
        const msg = args.map(arg => String(arg)).join(' ');
        logs.push(`[trace] ${msg}`);
      },
    },

    // User-provided context
    ...context,

    // Explicitly block access to sensitive globals
    process: undefined,
    global: undefined,
    require: undefined,
    __dirname: undefined,
    __filename: undefined,
    Buffer: undefined,
  };

  try {
    // Create context and script
    const vmContext = vm.createContext(sandbox);
    const script = new vm.Script(wrappedCode, { filename });

    // Execute and await result
    // `timeout` stops synchronous code (e.g. an endless loop); the race
    // below covers code that is waiting on a promise.
    const result = script.runInContext(vmContext, { timeout: timeoutMs });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new Error(
              `Execution timed out after ${timeoutMs / 1000} s. The code may still be running in the page.`
            )
          ),
        timeoutMs
      );
    });
    let awaitedResult;
    try {
      awaitedResult = await Promise.race([result, timedOut]);
    } finally {
      clearTimeout(timer);
    }

    return {
      result: awaitedResult,
      logs,
      errors,
    };
  } catch (error: any) {
    return {
      error: true,
      message: error.message,
      stack: error.stack,
      logs,
      errors,
    };
  }
};
