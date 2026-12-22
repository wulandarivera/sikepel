import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { launchBrowser } from "../scripts/lib/launch-browser.mjs";

const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  scripts: Record<string, string>;
};

test("npm run test:redesign runs the redesign browser check", () => {
  assert.equal(pkg.scripts["test:redesign"], "node scripts/browser-redesign-check.mjs");
});

type LaunchOptions = { headless?: boolean; channel?: string };

// Stands in for Playwright's chromium object. Channels listed in
// `installed` start; the others fail the way Playwright does, with a
// multi-line message. undefined is Playwright's own Chromium.
function fakeBrowserType(installed: Array<string | undefined>) {
  const calls: LaunchOptions[] = [];
  return {
    calls,
    async launch(options: LaunchOptions) {
      calls.push(options);
      const name = options.channel ?? "chromium";
      if (installed.includes(options.channel)) return { name };
      throw new Error(`${name} is not installed\nRun "npx playwright install ${name}"`);
    },
  };
}

test("launchBrowser starts Edge when it is installed", async () => {
  const type = fakeBrowserType(["msedge", undefined]);
  const warnings: string[] = [];
  const browser = await launchBrowser(type, { headless: true }, { warn: (m: string) => warnings.push(m) });
  assert.deepEqual(browser, { name: "msedge" });
  assert.deepEqual(type.calls, [{ headless: true, channel: "msedge" }]);
  assert.deepEqual(warnings, []);
});

test("launchBrowser falls back to Playwright Chromium when Edge is missing", async () => {
  const type = fakeBrowserType([undefined]);
  const warnings: string[] = [];
  const browser = await launchBrowser(type, { headless: true }, { warn: (m: string) => warnings.push(m) });
  assert.deepEqual(browser, { name: "chromium" });
  assert.deepEqual(type.calls, [{ headless: true, channel: "msedge" }, { headless: true }]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /msedge is not installed/);
  assert.doesNotMatch(warnings[0], /npx playwright install/, "only the first line of the error");
});

test("launchBrowser can prefer Playwright Chromium and fall back to Edge", async () => {
  const type = fakeBrowserType(["msedge"]);
  const browser = await launchBrowser(type, { headless: true }, { prefer: "chromium", warn: () => {} });
  assert.deepEqual(browser, { name: "msedge" });
  assert.deepEqual(type.calls, [{ headless: true }, { headless: true, channel: "msedge" }]);
});

test("launchBrowser names every browser it tried when none starts", async () => {
  const type = fakeBrowserType([]);
  await assert.rejects(launchBrowser(type, { headless: true }, { warn: () => {} }), (error: Error) => {
    assert.match(error.message, /msedge is not installed/);
    assert.match(error.message, /chromium is not installed/);
    assert.match(error.message, /npx playwright install chromium/);
    return true;
  });
});

test("every browser check starts its browser through launchBrowser", () => {
  const dir = join(root, "scripts");
  const checks = readdirSync(dir)
    .filter((file) => file.endsWith(".mjs"))
    .map((file) => ({ file, source: readFileSync(join(dir, file), "utf8") }))
    .filter(({ source }) => source.includes("@playwright/test"));
  assert.ok(checks.length >= 19, `found ${checks.length} browser checks`);
  for (const { file, source } of checks) {
    assert.doesNotMatch(source, /\.launch\(/, `${file} calls launch() directly`);
    assert.match(source, /launchBrowser\(/, `${file} does not use launchBrowser`);
  }
});
