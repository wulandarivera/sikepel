// Visual check for the Sobat Dukcapil redesign.
// Requires a production build first: npm run build && node scripts/browser-redesign-check.mjs
// Runs against an isolated fixture database and writes screenshots to
// reference/verification/redesign/<name>-<width>.png.
import { chromium } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";

// Screens to photograph. Later tasks append entries here.
const screens = [{ name: "dashboard", path: "/app/dashboard", heading: "Dashboard" }];
const viewports = [
  { width: 1440, height: 1050 },
  { width: 375, height: 812 },
];
const longVillage = "Panunggangan Barat Sukamurni Raya";

const root = path.resolve(".data/test-redesign-" + Date.now());
const outDir = path.resolve("reference/verification/redesign");
const env = {
  ...process.env,
  SIKEPEL_DATA_DIR: root,
  SIKEPEL_TEST_FIXTURES: "1",
  DATABASE_URL: "",
  SUPABASE_URL: "",
  PDF_CONVERTER_URL: "",
};
execFileSync(process.execPath, ["--import", "tsx", "tests/seed-fixtures.ts"], { env, stdio: "pipe" });
execFileSync(
  process.execPath,
  [
    "--import",
    "tsx",
    "--input-type=module",
    "-e",
    "import {getDB} from './src/server/db.ts'; import {initializeSetup} from './src/server/setup.ts'; const db=await getDB(); await initializeSetup(db,'isolated-fixture-only'); await db.query(\"UPDATE villages SET name=$1 WHERE code='SKN'\",[process.env.LONG_VILLAGE]); await db.close();",
  ],
  { env: { ...env, LONG_VILLAGE: longVillage }, stdio: "pipe" },
);
const password = (await fs.readFile(path.join(root, "AKSES-LOKAL.txt"), "utf8")).match(
  /Kata sandi semua akun contoh: (.+)/,
)[1];
const base = "http://127.0.0.1:3099";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3099"],
  { env, stdio: "pipe" },
);
let serverOutput = "";
server.stdout.on("data", (d) => (serverOutput += d));
server.stderr.on("data", (d) => (serverOutput += d));

async function launch() {
  try {
    return await chromium.launch({ headless: true });
  } catch (error) {
    console.warn("Bundled Chromium unavailable, falling back to Edge:", error.message.split("\n")[0]);
    return chromium.launch({ headless: true, channel: "msedge" });
  }
}

const report = { passed: false, cases: [], screenshots: [], pageErrors: [], fontRequests: [] };
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + "/login")).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.ok(ready, serverOutput);
  await fs.mkdir(outDir, { recursive: true });

  browser = await launch();
  const context = await browser.newContext({ viewport: viewports[0] });
  context.on("request", (request) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) report.fontRequests.push(request.url());
  });
  const login = await context.request.post(base + "/api/login", {
    headers: { origin: base },
    data: { username: "admin", password },
  });
  assert.equal(login.status(), 200, "Super Admin login");
  const page = await context.newPage();
  page.on("pageerror", (error) => report.pageErrors.push(error.message));

  // Super Admin picks the village with the longest name through the topbar select.
  await page.goto(base + "/app/dashboard");
  const scope = page.getByRole("combobox", { name: "Lingkup kelurahan" });
  await scope.waitFor();
  const longest = await scope.evaluate((select) =>
    [...select.options].filter((o) => o.value).sort((a, b) => b.text.length - a.text.length)[0].value,
  );
  await scope.selectOption(longest);
  await page.getByRole("heading", { name: "Dashboard", exact: true }).waitFor();
  assert.equal(await scope.evaluate((select) => select.selectedOptions[0].text), longVillage);
  report.cases.push("Super Admin selected the longest village name");

  const chipFits = () =>
    page.locator(".tenant-chip").evaluate((chip) => ({
      fits: chip.scrollWidth <= chip.clientWidth + 1,
      inside: chip.getBoundingClientRect().right <= document.documentElement.clientWidth + 1,
    }));

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const screen of screens) {
      await page.goto(base + screen.path);
      await page.getByRole("heading", { name: screen.heading, exact: true }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      const file = path.join(outDir, `${screen.name}-${viewport.width}.png`);
      await page.screenshot({ path: file, fullPage: true });
      report.screenshots.push(path.relative(process.cwd(), file));
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        font: getComputedStyle(document.body).fontFamily,
      }));
      assert.ok(
        metrics.scrollWidth <= metrics.innerWidth,
        `${screen.name} at ${viewport.width}px overflows horizontally (${metrics.scrollWidth} > ${metrics.innerWidth})`,
      );
      assert.match(metrics.font, /Anek/, `${screen.name} body font is ${metrics.font}`);
      report.cases.push(`${screen.name} ${viewport.width}px: no horizontal overflow, Anek font`);
    }

    await page.goto(base + "/app/dashboard");
    await page.getByRole("heading", { name: "Dashboard", exact: true }).waitFor();
    const chip = await chipFits();
    assert.ok(chip.fits && chip.inside, `tenant chip overflows at ${viewport.width}px: ${JSON.stringify(chip)}`);
    report.cases.push(`${viewport.width}px: tenant chip with long village name does not overflow`);

    if (viewport.width >= 1024) {
      // Keyboard focus on the dark sidebar must draw a visible outline.
      await page.locator("body").focus();
      let focused = null;
      for (let i = 0; i < 40 && !focused; i++) {
        await page.keyboard.press("Tab");
        focused = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || !el.matches(".sidebar nav a.nav-link") || el.textContent.trim() !== "Dashboard") return null;
          const style = getComputedStyle(el);
          return { outlineStyle: style.outlineStyle, outlineColor: style.outlineColor };
        });
      }
      assert.ok(focused, "Tab reaches the Dashboard link in the sidebar");
      assert.notEqual(focused.outlineStyle, "none", "sidebar focus outline is visible");
      report.cases.push(`sidebar Dashboard link focus outline ${focused.outlineStyle} ${focused.outlineColor}`);
    } else {
      // Mobile drawer opens and carries the user card.
      await page.getByRole("button", { name: "Buka navigasi" }).click();
      const sidebar = page.locator(".sidebar.open");
      await sidebar.waitFor({ state: "visible" });
      await page.waitForFunction(() => {
        const r = document.querySelector(".sidebar.open")?.getBoundingClientRect();
        return r && r.left >= 0 && r.right <= window.innerWidth;
      });
      assert.equal(await sidebar.locator(".sidebar-user").count(), 1, "SidebarUser inside the drawer");
      assert.ok(await sidebar.getByRole("button", { name: "Keluar" }).isVisible(), "logout button in drawer");
      const file = path.join(outDir, `drawer-${viewport.width}.png`);
      await page.screenshot({ path: file });
      report.screenshots.push(path.relative(process.cwd(), file));
      await page.getByRole("button", { name: "Tutup navigasi" }).click();
      report.cases.push(`${viewport.width}px: drawer opens with SidebarUser and logout`);
    }
  }

  assert.deepEqual(report.pageErrors, [], "no page errors");
  assert.deepEqual(report.fontRequests, [], "no Google Fonts requests");
  report.passed = true;
  await fs.writeFile(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser?.close();
  server.kill();
  await new Promise((r) => server.once("exit", r));
  await fs.rm(root, { recursive: true, force: true });
}
