// Starts the browser for the browser checks in scripts/.
//
// Most checks were written on a machine with Microsoft Edge. A machine
// without Edge can still run them on the Chromium build that Playwright
// downloads (npx playwright install chromium), and the reverse. The two are
// tried in the preferred order and the first one that starts is used. A
// fallback is reported on stderr, so a run never switches browsers silently.

const EDGE = "msedge";

/**
 * @template B
 * @param {{ launch(options: object): Promise<B> }} browserType Playwright's `chromium` export.
 * @param {object} [options] Launch options used for every attempt.
 * @param {{ prefer?: "edge" | "chromium", warn?: (message: string) => void }} [settings]
 * @returns {Promise<B>}
 */
export async function launchBrowser(browserType, options = {}, { prefer = "edge", warn = console.warn } = {}) {
  const channels = prefer === "chromium" ? [undefined, EDGE] : [EDGE, undefined];
  const failures = [];
  for (const channel of channels) {
    try {
      const browser = await browserType.launch(channel ? { ...options, channel } : options);
      if (failures.length > 0) warn(`${failures.join("; ")}. Using ${label(channel)} instead.`);
      return browser;
    } catch (error) {
      failures.push(`${label(channel)} did not start: ${firstLine(error)}`);
    }
  }
  throw new Error(
    `No browser could be started. Install Microsoft Edge or run npx playwright install chromium.\n${failures.join("\n")}`,
  );
}

function label(channel) {
  return channel === EDGE ? "Microsoft Edge" : "Playwright Chromium";
}

function firstLine(error) {
  return String(error instanceof Error ? error.message : error).split("\n")[0];
}
