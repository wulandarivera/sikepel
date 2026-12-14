import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

// Comments are stripped so a comment above a rule is not read as part of
// its selector.
const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// Bodies of every rule whose selector list contains `target`, nested media
// rules included.
function bodiesFor(target: string) {
  const bodies: string[] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (match[1].split(",").some((part) => part.trim() === target)) bodies.push(match[2]);
  }
  return bodies.join("\n");
}

// The body of `target` inside the first `@media (max-width: <width>px)` block
// that declares it.
function mediaBodyFor(width: number, target: string) {
  const media = new RegExp(`@media \\(max-width: ${width}px\\) \\{`, "g");
  for (const start of css.matchAll(media)) {
    let depth = 1;
    let i = start.index! + start[0].length;
    const from = i;
    while (depth > 0 && i < css.length) {
      if (css[i] === "{") depth++;
      if (css[i] === "}") depth--;
      i++;
    }
    const block = css.slice(from, i - 1);
    for (const match of block.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (match[1].split(",").some((part) => part.trim() === target)) return match[2];
    }
  }
  return "";
}

test("ErrorPage shows a titled band with a hidden stop and keeps Coba Lagi", async () => {
  const { default: ErrorPage } = await import("../src/app/error");
  const html = renderToStaticMarkup(createElement(ErrorPage, { reset() {} }));
  assert.ok(html.includes('class="error-band"'), html);
  assert.ok(
    html.includes('Halaman belum berhasil dimuat<span aria-hidden="true" class="title-stop">.</span></h1>'),
    html,
  );
  assert.ok(html.includes('class="error-icon'), html);
  assert.match(html, /<button[^>]*class="button"[^>]*>Coba Lagi<\/button>/);
});

test("NotFound shows a titled band and links back to the dashboard", async () => {
  const mod = await import("../src/app/not-found").catch(() => null);
  assert.ok(mod, "src/app/not-found.tsx must exist");
  const html = renderToStaticMarkup(createElement(mod.default));
  assert.ok(html.includes('class="error-band"'), html);
  assert.ok(
    html.includes('Halaman tidak ditemukan<span aria-hidden="true" class="title-stop">.</span></h1>'),
    html,
  );
  assert.match(html, /<a[^>]*href="\/app\/dashboard"[^>]*>Kembali ke Dashboard<\/a>/);
});

test("alerts take their colors from the status tokens", () => {
  const pairs: Array<[string, string]> = [
    [".alert", "proses"],
    [".alert-error", "batal"],
    [".alert-success", "terbit"],
    [".alert-warning", "draft"],
  ];
  for (const [target, status] of pairs) {
    const body = bodiesFor(target);
    assert.match(body, new RegExp(`background\\s*:\\s*var\\(--status-${status}-bg\\)`), `${target} background`);
    assert.match(body, new RegExp(`color\\s*:\\s*var\\(--status-${status}-ink\\)`), `${target} color`);
  }
});

test("empty state draws its icon in a 64px --soft circle", () => {
  const body = bodiesFor(".empty-icon");
  assert.match(body, /width\s*:\s*64px/);
  assert.match(body, /height\s*:\s*64px/);
  assert.match(body, /border-radius\s*:\s*50%/);
  assert.match(body, /background\s*:\s*var\(--soft\)/);
});

test("dialog uses the panel radius, a navy overlay and an 800 title", () => {
  assert.match(css, /--overlay\s*:\s*#0a1a3a99\s*;/, "--overlay token in :root");
  assert.match(bodiesFor(".dialog-overlay"), /background\s*:\s*var\(--overlay\)/);
  assert.match(bodiesFor(".dialog"), /border-radius\s*:\s*var\(--radius-panel\)/);
  assert.match(bodiesFor(".dialog-title"), /font-weight\s*:\s*800/);
});

test("PDF viewer has a white toolbar and a neutral grey page desk", () => {
  assert.match(css, /--pdf-desk\s*:\s*#e9edf3\s*;/, "--pdf-desk token in :root");
  assert.match(bodiesFor(".pdf-pages"), /background\s*:\s*var\(--pdf-desk\)/);
  assert.match(bodiesFor(".pdf-controls"), /background\s*:\s*var\(--surface\)/);
  assert.match(bodiesFor(".pdf-controls .button"), /border\s*:\s*1px solid var\(--control-line\)/);
});

test("below 980px the closed drawer leaves the tab order and the topbar sticks", () => {
  assert.match(mediaBodyFor(980, ".sidebar"), /visibility\s*:\s*hidden/);
  assert.match(mediaBodyFor(980, ".sidebar.open"), /visibility\s*:\s*visible/);
  assert.match(mediaBodyFor(980, ".topbar"), /position\s*:\s*sticky/);
});
