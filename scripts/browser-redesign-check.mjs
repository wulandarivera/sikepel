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

const stamp = Date.now();
const root = path.resolve(".data/test-redesign-" + stamp);
// Second, empty data dir where setup is still pending, so /setup renders.
const setupRoot = path.resolve(".data/test-redesign-setup-" + stamp);
const outDir = path.resolve("reference/verification/redesign");
const env = {
  ...process.env,
  SIKEPEL_DATA_DIR: root,
  SIKEPEL_TEST_FIXTURES: "1",
  DATABASE_URL: "",
  SUPABASE_URL: "",
  PDF_CONVERTER_URL: "",
};
const base = "http://127.0.0.1:3099";
const setupBase = "http://127.0.0.1:3098";
let server;
let setupServer;
const servers = [];

function startServer(serverEnv, port) {
  const proc = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
    { env: serverEnv, stdio: "pipe" },
  );
  const handle = { proc, output: "" };
  proc.stdout.on("data", (d) => (handle.output += d));
  proc.stderr.on("data", (d) => (handle.output += d));
  servers.push(handle);
  return handle;
}

async function waitReady(handle, url) {
  for (let i = 0; i < 100; i++) {
    // A server that already exited (for example on a port conflict) must not
    // let the check go on against whatever else answers on that port.
    if (handle.proc.exitCode !== null || handle.proc.signalCode !== null) {
      assert.fail(
        `server for ${url} exited before it was ready (exit code ${handle.proc.exitCode}, signal ${handle.proc.signalCode}): ` +
          handle.output,
      );
    }
    // Only trust an answer once our own process reports it is ready; a
    // foreign server on the same port would otherwise answer first.
    if (/\bReady\b/.test(handle.output)) {
      try {
        // Any HTTP answer (including a redirect) means the server is up.
        await fetch(url, { redirect: "manual" });
        return;
      } catch {}
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.fail("server did not start: " + handle.output);
}

async function stopServer(handle) {
  const proc = handle?.proc;
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
  const exited = new Promise((r) => proc.once("exit", r));
  proc.kill();
  await exited;
}

// Photograph one screen at one viewport and assert it does not scroll sideways.
// Pass { fullPage: false } for screens with a fixed overlay such as a dialog.
async function shoot(page, name, width, { fullPage = true } = {}) {
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(outDir, `${name}-${width}.png`);
  await page.screenshot({ path: file, fullPage });
  report.screenshots.push(path.relative(process.cwd(), file));
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    font: getComputedStyle(document.body).fontFamily,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth,
    `${name} at ${width}px overflows horizontally (${metrics.scrollWidth} > ${metrics.innerWidth})`,
  );
  assert.match(metrics.font, /Anek/, `${name} body font is ${metrics.font}`);
  report.cases.push(`${name} ${width}px: no horizontal overflow, Anek font`);
}

// A fixed overlay covers the whole viewport, the fixed sidebar included.
// The corners must hit the overlay itself; (20, 300) lies over the sidebar at
// desktop widths and may hit the dialog box on narrow screens.
async function overlayCovers(page, selector, name, width) {
  const hits = await page.evaluate((sel) => {
    const at = (x, y) => document.elementFromPoint(x, y);
    const corners = [
      [4, 4],
      [window.innerWidth - 4, window.innerHeight - 4],
    ].every(([x, y]) => !!at(x, y)?.closest(sel));
    const side = at(20, 300);
    return { corners, side: !!side && (!!side.closest(sel) || !!side.closest('[role="dialog"]')) && !side.closest(".sidebar") };
  }, selector);
  assert.ok(hits.corners && hits.side, `${name} overlay covers the sidebar at ${width}px: ${JSON.stringify(hits)}`);
}

// PDF viewer: white toolbar with five outlined buttons on one row, neutral
// grey page desk, and nothing wider than the viewport.
async function checkPdfViewer(page, name, width) {
  const viewer = page.locator(".pdf-viewer").first();
  const v = await viewer.evaluate((el) => {
    const controls = el.querySelector(".pdf-controls");
    const pages = el.querySelector(".pdf-pages");
    const buttons = [...controls.querySelectorAll(".button")];
    const tops = new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top)));
    const r = el.getBoundingClientRect();
    return {
      controlsBg: getComputedStyle(controls).backgroundColor,
      desk: getComputedStyle(pages).backgroundColor,
      controlsFit: controls.scrollWidth <= controls.clientWidth + 1,
      oneRow: tops.size === 1,
      inside: r.left >= 0 && r.right <= document.documentElement.clientWidth + 1,
      borders: buttons.map((b) => getComputedStyle(b).borderTopStyle + " " + getComputedStyle(b).borderTopWidth),
    };
  });
  assert.equal(v.controlsBg, "rgb(255, 255, 255)", `${name} PDF toolbar is white at ${width}px`);
  assert.equal(v.desk, "rgb(233, 237, 243)", `${name} PDF desk is #e9edf3 at ${width}px`);
  assert.ok(v.controlsFit && v.oneRow && v.inside, `${name} PDF toolbar fits on one row at ${width}px: ${JSON.stringify(v)}`);
  assert.equal(v.borders.length, 5, `${name} PDF toolbar has five buttons`);
  for (const border of v.borders) assert.equal(border, "solid 1px", `${name} PDF toolbar buttons are outlined`);
  const file = path.join(outDir, `${name}-viewer-${width}.png`);
  await viewer.screenshot({ path: file });
  report.screenshots.push(path.relative(process.cwd(), file));
  report.cases.push(`${name} ${width}px: PDF toolbar white, one row, 5 outlined buttons; desk #e9edf3`);
}

async function launch() {
  try {
    return await chromium.launch({ headless: true });
  } catch (error) {
    console.warn("Bundled Chromium unavailable, falling back to Edge:", error.message.split("\n")[0]);
    return chromium.launch({ headless: true, channel: "msedge" });
  }
}

// Letter service flow as a village admin: type picker, form for a Domisili
// letter with the first resident in the picker, preview with its confirm
// dialog, and the done page after issuing.
async function serviceFlow() {
  const context = await browser.newContext({ viewport: viewports[0] });
  context.on("request", (request) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) report.fontRequests.push(request.url());
  });
  const login = await context.request.post(base + "/api/login", {
    headers: { origin: base },
    data: { username: "admin.kelurahan", password },
  });
  assert.equal(login.status(), 200, "village admin login");
  const api = async (method, url, data) => {
    const res = await context.request[method](base + "/api/" + url, { headers: { origin: base }, data, timeout: 120000 });
    assert.ok(res.ok(), `${method} ${url}: ${res.status()} ${await res.text()}`);
    return res.json();
  };
  const boot = await api("get", "bootstrap");
  const domisili = boot.types.find((t) => t.slug === "domisili");
  assert.ok(domisili?.template_id, "Domisili has an active template");
  // Fixture-only requirements, one mandatory and one optional, so the checklist shows both pills.
  const requirements = [
    { id: "ktp", label: "Fotokopi KTP pemohon", mandatory: true },
    { id: "rt", label: "Surat pengantar RT/RW", mandatory: false },
  ];
  await api("patch", `types/${domisili.id}/requirements`, { requirements });

  const page = await context.newPage();
  page.on("pageerror", (error) => report.pageErrors.push(error.message));
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto(base + "/app/pelayanan/baru/jenis-surat");
    await page.getByRole("heading", { name: "Pilih Jenis Surat", exact: true }).waitFor();
    const card = page.locator("article").filter({ hasText: "Surat Keterangan Domisili" });
    await card.waitFor();
    await shoot(page, "service-type", viewport.width);

    await card.getByRole("button", { name: "Buat Surat", exact: true }).click();
    await page.getByRole("heading", { name: "Pilih Penduduk", exact: true }).waitFor();
    await page.getByRole("button", { name: "Pilih Penduduk", exact: true }).first().click();
    await page.waitForURL("**/pelayanan/baru/form?*");
    await page.getByRole("heading", { name: "Buat Surat", exact: true }).waitFor();
    await page.getByRole("region", { name: "Checklist persyaratan" }).waitFor();
    assert.ok(await page.getByLabel("Fotokopi KTP pemohon (Wajib)", { exact: true }).isVisible(), "mandatory requirement keeps its accessible name");
    // Stepper: the current step is marked, and every label stays in the
    // accessibility tree even where narrow screens hide it visually.
    const steps = page.getByRole("list", { name: "Langkah 3 dari 4" });
    assert.equal(await steps.locator('[aria-current="step"] .step-label').innerText(), "Data Surat", "active step has aria-current=step");
    const stepTree = (await steps.ariaSnapshot()).replace(/\s+,/g, ",");
    for (const label of ["Jenis Surat, selesai", "Penduduk, selesai", "Data Surat", "Pratinjau"]) {
      assert.ok(stepTree.includes(label), `step "${label}" is in the accessibility tree at ${viewport.width}px: ${stepTree}`);
    }
    report.cases.push(`${viewport.width}px: stepper marks the current step and exposes all four labels`);
    await shoot(page, "service-form", viewport.width);
  }

  const resident = (await api("get", "residents")).items[0];
  const official = boot.officials.find((o) => o.active) || boot.officials[0];
  const draft = await api("post", "letters", {
    type_id: domisili.id,
    resident_id: resident.id,
    official_id: official.id,
    form_data: {
      keperluan: "Pemeriksaan tampilan pelayanan surat",
      alamat_domisili: `${resident.address}, RT ${resident.rt} / RW ${resident.rw}`,
      berlaku_mulai: "2026-12-14",
      berlaku_sampai: "2027-12-14",
      requirement_checks: { ktp: true },
      reporter_phone: "",
    },
  });
  await api("post", `letters/${draft.id}/preview`, {});

  const pdfReady = () =>
    page.waitForFunction(
      () => {
        const canvas = document.querySelector(".pdf-pages canvas");
        return canvas && canvas.width > 100 && canvas.style.visibility === "visible";
      },
      null,
      { timeout: 120000 },
    );
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto(base + "/app/pelayanan/baru/preview?letter=" + draft.id);
    await page.getByRole("heading", { name: "Preview Surat", exact: true }).waitFor();
    await pdfReady();
    await shoot(page, "service-preview", viewport.width);
    await checkPdfViewer(page, "service-preview", viewport.width);

    const issueButton = page.getByRole("button", { name: "Terbitkan Surat", exact: true });
    assert.ok(
      await issueButton.evaluate((el) => el.classList.contains("button-primary-action")),
      "Terbitkan Surat uses .button-primary-action",
    );
    await issueButton.click();
    const dialog = page.getByRole("dialog");
    assert.ok(
      await dialog
        .getByRole("button", { name: "Terbitkan Surat", exact: true })
        .evaluate((el) => el.classList.contains("button-primary-action")),
      "confirm Terbitkan Surat uses .button-primary-action",
    );
    await dialog.waitFor();
    await page.waitForTimeout(300);
    await overlayCovers(page, ".dialog-overlay", "service-confirm", viewport.width);
    const titleWeight = await dialog.locator(".dialog-title").evaluate((el) => getComputedStyle(el).fontWeight);
    assert.equal(titleWeight, "800", "dialog title weight 800");
    report.cases.push(`service-confirm ${viewport.width}px: overlay covers the sidebar, title weight 800`);
    await shoot(page, "service-confirm", viewport.width, { fullPage: false });
    await dialog.getByRole("button", { name: "Kembali", exact: true }).click();
    await dialog.waitFor({ state: "hidden" });
  }

  await page.setViewportSize(viewports[0]);
  await page.goto(base + "/app/pelayanan/baru/preview?letter=" + draft.id);
  await page.getByRole("button", { name: "Terbitkan Surat", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Terbitkan Surat", exact: true }).click();
  await page.waitForURL("**/arsip/*?success=1", { timeout: 120000 });
  report.cases.push("Domisili letter issued through the confirm dialog");

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto(base + `/app/arsip/${draft.id}?success=1`);
    await page.getByRole("heading", { name: "Pelayanan selesai.", exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelector(".success-image")?.complete);
    await pdfReady();
    await shoot(page, "service-done", viewport.width);
  }

  await residentsAndArchive(page, resident, draft.id);
  await context.close();
}

// Every table scrolls inside its own container, and the page title on the
// blue band is not clipped by a parent container.
async function checkTablesAndTitle(page, name, width) {
  const wraps = await page.locator(".table-wrap").evaluateAll((nodes) =>
    nodes.map((wrap) => ({
      overflowX: getComputedStyle(wrap).overflowX,
      inside: wrap.getBoundingClientRect().right <= document.documentElement.clientWidth + 1,
    })),
  );
  for (const wrap of wraps) {
    assert.equal(wrap.overflowX, "auto", `${name} .table-wrap overflow-x at ${width}px`);
    assert.ok(wrap.inside, `${name} .table-wrap stays inside the viewport at ${width}px`);
  }
  const title = await page.locator(".page-header h1").evaluate((h1) => {
    const r = h1.getBoundingClientRect();
    let clipped = false;
    for (let el = h1.parentElement; el && el !== document.body; el = el.parentElement) {
      const style = getComputedStyle(el);
      if (style.overflowX === "visible" && style.overflowY === "visible") continue;
      const box = el.getBoundingClientRect();
      if (r.top < box.top - 1 || r.left < box.left - 1 || r.right > box.right + 1) clipped = true;
    }
    return { clipped, left: r.left, right: r.right, fits: h1.scrollWidth <= h1.clientWidth + 1 };
  });
  assert.ok(!title.clipped && title.fits && title.left >= 0 && title.right <= width + 1, `${name} title is clipped at ${width}px: ${JSON.stringify(title)}`);
  report.cases.push(`${name} ${width}px: ${wraps.length} table(s) scroll inside .table-wrap, title not clipped`);
}

// Letter numbers in tables: blue, bold, on one line, tabular figures.
async function checkLetterNumbers(page, name) {
  const cells = await page.locator("td.letter-number").evaluateAll((nodes) =>
    nodes.map((td) => {
      const style = getComputedStyle(td);
      return {
        text: td.firstChild?.textContent,
        color: style.color,
        weight: style.fontWeight,
        wrap: style.whiteSpace,
        numeric: style.fontVariantNumeric,
      };
    }),
  );
  assert.ok(cells.length > 0, `${name} shows at least one letter number`);
  for (const cell of cells) {
    assert.equal(cell.color, "rgb(35, 82, 161)", `${name} letter number ${cell.text} is --blue`);
    assert.equal(cell.weight, "700", `${name} letter number ${cell.text} is bold`);
    assert.equal(cell.wrap, "nowrap", `${name} letter number ${cell.text} does not wrap`);
    assert.match(cell.numeric, /tabular-nums/, `${name} letter number ${cell.text} uses tabular figures`);
  }
  report.cases.push(`${name}: ${cells.length} letter number(s) blue, 700, nowrap, tabular-nums`);
}

// Residents list and detail, archive list and one archived letter.
async function residentsAndArchive(page, resident, letterId) {
  for (const viewport of viewports) {
    const width = viewport.width;
    await page.setViewportSize(viewport);

    await page.goto(base + "/app/penduduk");
    await page.getByRole("heading", { level: 1, name: "Data Penduduk", exact: true }).waitFor();
    await page.locator(".table-wrap table").waitFor();
    await checkTablesAndTitle(page, "residents", width);
    await shoot(page, "residents", width);

    await page.goto(base + "/app/penduduk/" + resident.id);
    await page.getByRole("heading", { level: 1, name: resident.name, exact: true }).waitFor();
    await page.getByRole("heading", { name: "Riwayat Surat", exact: true }).waitFor();
    await page.locator(".table-wrap table").waitFor();
    await checkTablesAndTitle(page, "resident-detail", width);
    await checkLetterNumbers(page, "resident-detail");
    await shoot(page, "resident-detail", width);

    await page.goto(base + "/app/arsip");
    await page.getByRole("heading", { name: "Arsip Surat", exact: true }).waitFor();
    await page.locator(".table-wrap table").waitFor();
    await checkTablesAndTitle(page, "archive", width);
    await checkLetterNumbers(page, "archive");
    await shoot(page, "archive", width);

    await page.goto(base + "/app/arsip/" + letterId);
    await page.getByRole("heading", { name: "Detail Arsip Surat", exact: true }).waitFor();
    await page.getByRole("heading", { name: "Informasi Surat", exact: true }).waitFor();
    await page.waitForFunction(
      () => {
        const canvas = document.querySelector(".pdf-pages canvas");
        return canvas && canvas.width > 100 && canvas.style.visibility === "visible";
      },
      null,
      { timeout: 120000 },
    );
    await checkTablesAndTitle(page, "archive-detail", width);
    await shoot(page, "archive-detail", width);
    await checkPdfViewer(page, "archive-detail", width);
  }
}

// Administration screens as Super Admin, with the long-named village in scope.
const adminScreens = [
  { name: "admin-template", path: "/app/template", heading: "Template Global" },
  { name: "admin-jenis-surat", path: "/app/jenis-surat", heading: "Jenis Surat" },
  { name: "admin-kelurahan", path: "/app/kelurahan", heading: "Kelurahan" },
  { name: "admin-pejabat", path: "/app/pejabat", heading: "Pejabat" },
  { name: "admin-pengguna", path: "/app/pengguna", heading: "Pengguna" },
  { name: "admin-audit", path: "/app/audit", heading: "Audit Log" },
  { name: "admin-laporan", path: "/app/laporan", heading: "Laporan Pelayanan" },
  { name: "admin-pengaturan", path: "/app/pengaturan", heading: "Pengaturan Global" },
];

async function administration(page) {
  // Scope to Sukamaju, where the service flow issued a letter, so the
  // counters table and the report have rows.
  await page.goto(base + "/app/dashboard");
  const scope = page.getByRole("combobox", { name: "Lingkup kelurahan" });
  await scope.waitFor();
  await scope.selectOption({ label: "Sukamaju" });
  await page.getByRole("heading", { name: "Dashboard", exact: true }).waitFor();
  for (const viewport of viewports) {
    const width = viewport.width;
    await page.setViewportSize(viewport);
    for (const screen of adminScreens) {
      await page.goto(base + screen.path);
      await page.getByRole("heading", { level: 1, name: screen.heading, exact: true }).waitFor();
      await page.waitForFunction(() => !document.querySelector(".loading"), null, { timeout: 30000 });
      await checkTablesAndTitle(page, screen.name, width);
      if (screen.name === "admin-pengaturan") {
        // The counters table runs edge to edge in its card, like every other table.
        const wraps = await page.locator(".table-wrap").evaluateAll((nodes) =>
          nodes.map((wrap) => ({ inBody: !!wrap.closest(".card-body"), parentCard: wrap.parentElement.matches(".card") })),
        );
        assert.ok(wraps.length > 0, "Pengaturan shows the counters table");
        for (const wrap of wraps) assert.ok(!wrap.inBody && wrap.parentCard, `counters table is edge to edge: ${JSON.stringify(wrap)}`);
        report.cases.push(`admin-pengaturan ${width}px: counters table sits directly in its card`);
      }
      await shoot(page, screen.name, width);
    }

    // Template editor opens as a dialog over the template list; Escape never closes it.
    await page.goto(base + "/app/template");
    await page.getByRole("heading", { level: 1, name: "Template Global", exact: true }).waitFor();
    const firstRow = page.locator("tbody tr").first();
    await firstRow.getByRole("button", { name: "Edit", exact: true }).click();
    const editor = page.getByRole("dialog", { name: /LibreOffice Writer/ });
    await editor.waitFor();
    await editor.locator(".editable-doc-content").waitFor({ timeout: 60000 });
    const sheet = await editor.locator(".a4-sheet").first().evaluate((el) => {
      const style = getComputedStyle(el);
      return { font: style.fontFamily, background: style.backgroundColor };
    });
    assert.match(sheet.font, /Times New Roman/, "A4 sheet keeps Times New Roman");
    assert.equal(sheet.background, "rgb(255, 255, 255)", "A4 sheet stays white");
    // The backdrop covers the whole viewport, the fixed sidebar included.
    const covered = await page.evaluate(() =>
      [
        [20, 300],
        [window.innerWidth - 4, window.innerHeight - 4],
      ].every(([x, y]) => !!document.elementFromPoint(x, y)?.closest(".template-editor-backdrop")),
    );
    assert.ok(covered, `template editor backdrop covers the sidebar at ${width}px`);
    await shoot(page, "admin-template-editor", width, { fullPage: false });

    // Escape while typing in the document sheet does not close the editor.
    await editor.locator(".editable-doc-content").click();
    assert.ok(await page.evaluate(() => !!document.activeElement?.closest(".editable-doc-content")), "sheet has focus");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    assert.ok(await editor.isVisible(), `Escape inside the sheet keeps the editor open at ${width}px`);

    // Tab and Shift+Tab stay inside the editor window.
    const focusInside = () =>
      page.evaluate(() => {
        const win = document.querySelector(".template-editor-window");
        return !!win && win.contains(document.activeElement) && document.activeElement !== win;
      });
    let tabs = 0;
    for (const key of ["Tab", "Shift+Tab"]) {
      await editor.locator(".lo-titlebar-close-btn").focus();
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press(key);
        tabs++;
        assert.ok(await focusInside(), `${key} #${i + 1} keeps focus inside the editor at ${width}px`);
      }
    }

    // Escape from a toolbar control never closes the editor, so unsaved
    // edits cannot be discarded by a stray key press.
    await editor.locator(".lo-titlebar-close-btn").focus();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    assert.ok(await editor.isVisible(), `Escape from a toolbar control keeps the editor open at ${width}px`);

    // Escape closes an open menu and leaves the editor open.
    await editor.locator(".lo-menu-item", { hasText: "Berkas" }).click();
    const menu = editor.locator(".lo-menu-dropdown");
    await menu.waitFor();
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "hidden" });
    await page.waitForTimeout(400);
    assert.ok(await editor.isVisible(), `Escape closes the Berkas menu but keeps the editor open at ${width}px`);

    // Closing with the close button returns focus to Edit.
    await editor.locator(".lo-titlebar-close-btn").click();
    await editor.waitFor({ state: "hidden" });
    const returned = await firstRow
      .getByRole("button", { name: "Edit", exact: true })
      .evaluate((el) => el === document.activeElement);
    assert.ok(returned, `focus returns to the Edit button at ${width}px`);
    report.cases.push(
      `template editor ${width}px: dialog visible, white Times New Roman sheet, Escape keeps the editor open from the sheet and a toolbar control, Escape closes the Berkas menu, ${tabs} Tab presses stay inside, close button returns focus to Edit`,
    );

    // Delete confirmation uses the destructive button; Batal leaves the row in place.
    await firstRow.getByRole("button", { name: /^Hapus / }).click();
    const confirm = page.getByRole("dialog", { name: "Hapus Template?" });
    await confirm.waitFor();
    assert.ok(
      await confirm
        .getByRole("button", { name: "Hapus Template", exact: true })
        .evaluate((el) => el.classList.contains("button-danger")),
      "Hapus Template uses .button-danger",
    );
    await overlayCovers(page, ".dialog-overlay", "admin-template-delete", width);
    await shoot(page, "admin-template-delete", width, { fullPage: false });
    await confirm.getByRole("button", { name: "Batal", exact: true }).click();
    await confirm.waitFor({ state: "hidden" });
    report.cases.push(`template delete confirm ${width}px: destructive button, cancelled`);
  }
}

// Empty archive filter, the 404 page and the workspace error state.
async function feedbackScreens(page) {
  for (const viewport of viewports) {
    const width = viewport.width;
    await page.setViewportSize(viewport);

    await page.goto(base + "/app/arsip");
    await page.getByRole("heading", { name: "Arsip Surat", exact: true }).waitFor();
    await page.getByLabel("Cari nomor surat, NIK, atau nama…").fill("zzz-tidak-ada-surat");
    await page.getByRole("heading", { name: "Tidak ada surat pada filter ini", exact: true }).waitFor();
    const icon = await page.locator(".empty-icon").first().evaluate((el) => {
      const style = getComputedStyle(el);
      return { w: el.getBoundingClientRect().width, radius: style.borderRadius, bg: style.backgroundColor };
    });
    assert.ok(icon.w === 64 && icon.radius === "50%" && icon.bg === "rgb(236, 242, 252)", `empty icon circle: ${JSON.stringify(icon)}`);
    report.cases.push(`archive-empty ${width}px: 64px --soft icon circle`);
    await shoot(page, "archive-empty", width);

    const missing = await page.goto(base + "/halaman-tidak-ada");
    assert.equal(missing.status(), 404, "unknown URL answers 404");
    await page.getByRole("heading", { level: 1, name: "Halaman tidak ditemukan", exact: true }).waitFor();
    assert.ok(await page.getByRole("link", { name: "Kembali ke Dashboard", exact: true }).isVisible(), "404 links to the dashboard");
    report.cases.push(`not-found ${width}px: 404 status, stopped heading, link to dashboard`);
    await shoot(page, "not-found", width);

    await page.route("**/api/bootstrap", (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Server belum dapat dihubungi." }) }),
    );
    await page.goto(base + "/app/dashboard");
    await page.getByRole("button", { name: "Coba Lagi", exact: true }).waitFor();
    assert.ok(await page.getByRole("alert").filter({ hasText: "Server belum dapat dihubungi." }).isVisible(), "error alert shows the message");
    report.cases.push(`error-state ${width}px: bootstrap failure shows the alert and Coba Lagi`);
    await shoot(page, "error-state", width);
    await page.unroute("**/api/bootstrap");
  }
}

const report = { passed: false, cases: [], screenshots: [], pageErrors: [], fontRequests: [] };
let browser;
let password;
try {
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
  password = (await fs.readFile(path.join(root, "AKSES-LOKAL.txt"), "utf8")).match(
    /Kata sandi semua akun contoh: (.+)/,
  )[1];
  // Pending-setup data dir: schema only, no users, setup token not yet used.
  const setupEnv = { ...env, SIKEPEL_DATA_DIR: setupRoot };
  delete setupEnv.SIKEPEL_TEST_FIXTURES;
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "-e",
      "import fs from 'node:fs/promises'; import {getDB} from './src/server/db.ts'; import {initializeSetup} from './src/server/setup.ts'; const db=await getDB(); await db.exec(await fs.readFile('migrations/001_core.sql','utf8')); await initializeSetup(db,'isolated-fixture-only'); await db.close();",
    ],
    { env: setupEnv, stdio: "pipe" },
  );

  server = startServer(env, 3099);
  setupServer = startServer(setupEnv, 3098);
  await waitReady(server, base + "/login");
  await waitReady(setupServer, setupBase + "/setup");
  await fs.mkdir(outDir, { recursive: true });

  browser = await launch();

  // Login and setup are photographed before anyone signs in.
  const anon = await browser.newContext({ viewport: viewports[0] });
  anon.on("request", (request) => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) report.fontRequests.push(request.url());
  });
  const anonPage = await anon.newPage();
  anonPage.on("pageerror", (error) => report.pageErrors.push(error.message));
  for (const viewport of viewports) {
    await anonPage.setViewportSize(viewport);
    await anonPage.goto(base + "/login");
    await anonPage.getByLabel("Username", { exact: true }).waitFor();
    assert.ok(await anonPage.getByLabel("Kata sandi", { exact: true }).isVisible(), "Kata sandi field");
    assert.ok(await anonPage.getByRole("button", { name: "Masuk", exact: true }).isVisible(), "Masuk button");
    await shoot(anonPage, "login", viewport.width);

    await anonPage.goto(setupBase + "/setup");
    // The setup data dir is seeded as pending on purpose, so /setup must render.
    assert.equal(
      new URL(anonPage.url()).pathname,
      "/setup",
      `/setup must not redirect while setup is pending at ${viewport.width}px`,
    );
    await anonPage.getByLabel(/Token penyiapan/).waitFor();
    await shoot(anonPage, "setup", viewport.width);
  }

  // Keyboard focus on the username field draws a visible outline.
  await anonPage.setViewportSize(viewports[0]);
  await anonPage.goto(base + "/login");
  await anonPage.getByLabel("Username", { exact: true }).waitFor();
  await anonPage.locator("body").focus();
  let usernameFocus = null;
  for (let i = 0; i < 20 && !usernameFocus; i++) {
    await anonPage.keyboard.press("Tab");
    usernameFocus = await anonPage.evaluate(() => {
      const el = document.activeElement;
      if (!el || el.id !== "username") return null;
      // A ring counts only when it is drawn and not transparent.
      const ring = (style) =>
        style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0 && !/rgba\(.*, 0\)$|transparent/.test(style.outlineColor)
          ? `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`
          : null;
      return { input: ring(getComputedStyle(el)), wrapper: ring(getComputedStyle(el.parentElement)) };
    });
  }
  assert.ok(usernameFocus, "Tab reaches the Username field");
  assert.ok(usernameFocus.input || usernameFocus.wrapper, `login input focus is visible: ${JSON.stringify(usernameFocus)}`);
  report.cases.push(`login Username focus outline input=${usernameFocus.input} wrapper=${usernameFocus.wrapper}`);
  await anon.close();
  await stopServer(setupServer);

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

  // Every per-service card fits its own width and shows its full title:
  // no horizontal overflow and no ellipsis or line clamp hiding the name.
  async function checkServiceCards(width) {
    const cards = await page.locator(".service-stat-card").evaluateAll((nodes) =>
      nodes.map((card) => {
        const title = card.querySelector(".service-stat-title");
        const style = getComputedStyle(title);
        return {
          name: title.getAttribute("title"),
          text: title.textContent,
          fits: card.scrollWidth <= card.clientWidth + 1,
          titleFits: title.scrollWidth <= title.clientWidth + 1 && title.scrollHeight <= title.clientHeight + 1,
          ellipsis: style.textOverflow === "ellipsis",
          clamp: style.webkitLineClamp && style.webkitLineClamp !== "none",
        };
      }),
    );
    assert.ok(cards.length >= 11, `expected the 11 service cards, found ${cards.length}`);
    for (const card of cards) {
      assert.ok(card.fits, `service card "${card.name}" overflows at ${width}px`);
      assert.ok(card.titleFits && !card.ellipsis && !card.clamp, `service card title "${card.name}" is cut at ${width}px`);
    }
    for (const long of ["Keterangan Belum Memiliki Rumah", "Surat Pengantar Nikah (N1)"]) {
      assert.ok(cards.some((c) => c.text === long), `card "${long}" is rendered in full`);
    }
    report.cases.push(`${width}px: ${cards.length} service cards fit, titles not truncated`);
  }

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const screen of screens) {
      await page.goto(base + screen.path);
      await page.getByRole("heading", { name: screen.heading, exact: true }).waitFor();
      await shoot(page, screen.name, viewport.width);
      if (screen.name === "dashboard") await checkServiceCards(viewport.width);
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
      report.cases.push(`${viewport.width}px: drawer opens with SidebarUser and logout`);

      // Drawer focus management: open moves focus to Tutup navigasi and keeps
      // Tab inside the drawer; Escape and Tutup navigasi close it and return
      // focus to Buka navigasi; aria-expanded follows the state.
      const menuButton = page.locator(".topbar-menu");
      const focusState = () =>
        page.evaluate(() => {
          const el = document.activeElement;
          return {
            label: el?.getAttribute("aria-label") || el?.tagName,
            inSidebar: !!el?.closest(".sidebar"),
            isMenu: el === document.querySelector(".topbar-menu"),
          };
        });
      const closed = () =>
        page.waitForFunction(() => getComputedStyle(document.querySelector(".sidebar")).visibility === "hidden");
      assert.equal(await menuButton.getAttribute("aria-expanded"), "true", "menu button aria-expanded=true when open");
      const controls = await menuButton.getAttribute("aria-controls");
      assert.ok(controls && (await page.locator(`#${controls}.sidebar`).count()) === 1, `aria-controls names the drawer: ${controls}`);
      assert.equal((await focusState()).label, "Tutup navigasi", "opening the drawer focuses Tutup navigasi");
      const drawerTabs = [];
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        drawerTabs.push(await focusState());
      }
      assert.ok(drawerTabs.every((f) => f.inSidebar), `Tab stays inside the open drawer: ${JSON.stringify(drawerTabs)}`);
      await page.keyboard.press("Escape");
      await closed();
      assert.equal(await menuButton.getAttribute("aria-expanded"), "false", "menu button aria-expanded=false when closed");
      assert.ok((await focusState()).isMenu, `Escape returns focus to Buka navigasi: ${JSON.stringify(await focusState())}`);
      await page.keyboard.press("Enter");
      await page.locator(".sidebar.open").waitFor({ state: "visible" });
      assert.equal((await focusState()).label, "Tutup navigasi", "keyboard open focuses Tutup navigasi");
      await page.getByRole("button", { name: "Tutup navigasi" }).click();
      await closed();
      assert.ok((await focusState()).isMenu, `Tutup navigasi returns focus to Buka navigasi: ${JSON.stringify(await focusState())}`);
      report.cases.push(
        `${viewport.width}px: drawer focus moves to Tutup navigasi, 12 Tabs stay inside, Escape and Tutup navigasi close it and return focus to Buka navigasi, aria-expanded and aria-controls set`,
      );

      // Closed, the drawer is skipped by Tab.
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".sidebar")).visibility === "hidden");
      await page.locator("body").focus();
      const visited = [];
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Tab");
        visited.push(
          await page.evaluate(() => {
            const el = document.activeElement;
            return { inSidebar: !!el?.closest(".sidebar"), label: el?.getAttribute("aria-label") || el?.textContent?.trim().slice(0, 30) };
          }),
        );
      }
      assert.ok(!visited.some((v) => v.inSidebar), `Tab lands in the closed drawer: ${JSON.stringify(visited)}`);
      report.cases.push(`${viewport.width}px: 20 Tab presses never land in the closed drawer`);

      // Scrolled to the bottom, the sticky topbar keeps Buka navigasi on screen.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(200);
      const menu = await page.getByRole("button", { name: "Buka navigasi" }).evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { top: r.top, bottom: r.bottom, onTop: !!hit && el.contains(hit), scrollY: window.scrollY };
      });
      assert.ok(menu.scrollY > 0 && menu.top >= 0 && menu.bottom <= viewport.height && menu.onTop, `Buka navigasi reachable after scrolling: ${JSON.stringify(menu)}`);
      const file2 = path.join(outDir, `sticky-topbar-${viewport.width}.png`);
      await page.screenshot({ path: file2 });
      report.screenshots.push(path.relative(process.cwd(), file2));
      report.cases.push(`${viewport.width}px: sticky topbar keeps Buka navigasi on screen after scrolling`);
      await page.evaluate(() => window.scrollTo(0, 0));
    }
  }

  await serviceFlow();
  // After the service flow, so a counter and an audit entry exist.
  await administration(page);
  await feedbackScreens(page);

  assert.deepEqual(report.pageErrors, [], "no page errors");
  assert.deepEqual(report.fontRequests, [], "no Google Fonts requests");
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.error = error.message;
  process.exitCode = 1;
  throw error;
} finally {
  // Each teardown step runs on its own so one failure does not skip the rest.
  const teardown = [
    () => browser?.close(),
    ...servers.map((handle) => () => stopServer(handle)),
    () => fs.rm(root, { recursive: true, force: true }),
    () => fs.rm(setupRoot, { recursive: true, force: true }),
  ];
  for (const step of teardown) {
    try {
      await step();
    } catch (error) {
      console.error("teardown step failed:", error.message);
      report.teardownErrors = [...(report.teardownErrors || []), error.message];
      report.passed = false;
      process.exitCode = 1;
    }
  }
  // The report is written last, so report.passed always agrees with the exit code.
  try {
    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error("writing report.json failed:", error.message);
    process.exitCode = 1;
  }
}
