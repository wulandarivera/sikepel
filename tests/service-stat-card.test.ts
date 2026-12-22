import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { readFileSync } from "node:fs";

async function render(service: Record<string, unknown>) {
  const mod = await import("../src/components/service-stat-card").catch(
    () => null,
  );
  assert.ok(mod, "service-stat-card module must exist");
  return renderToStaticMarkup(
    createElement(mod.ServiceStatCard, { service: service as any }),
  );
}

const base = { id: "t1", slug: "domisili", name: "Surat Keterangan Domisili" };

test("ServiceStatCard with no letters shows the empty note, zero class, code and category", async () => {
  const html = await render({
    ...base,
    code: "470",
    category: "Kependudukan",
    count: 0,
  });
  for (const part of [
    "Belum ada surat",
    "zero-count",
    ">470<",
    ">Kependudukan<",
  ]) {
    assert.ok(html.includes(part), part + "\n" + html);
  }
  assert.ok(!html.includes("has-count"), html);
});

test("ServiceStatCard with letters shows the issued note without a bullet character", async () => {
  const html = await render({
    ...base,
    code: "470",
    category: "Kependudukan",
    count: 12,
  });
  assert.ok(html.includes("12 surat terbit"), html);
  assert.ok(html.includes("has-count"), html);
  assert.ok(html.includes("service-stat-ok"), html);
  assert.ok(!html.includes("\u25CF"), html);
  assert.ok(!html.includes("style="), "no inline styles: " + html);
});

test("ServiceStatCard shortens the Surat Keterangan prefix and keeps the full name as title", async () => {
  const html = await render({ ...base, count: "3" });
  assert.ok(html.includes(">Keterangan Domisili<"), html);
  assert.ok(html.includes('title="Surat Keterangan Domisili"'), html);
});

test("ServiceStatCard falls back to SURAT and Pelayanan without code or category", async () => {
  const html = await render({ ...base, code: null, category: null, count: 0 });
  assert.ok(html.includes(">SURAT<"), html);
  assert.ok(html.includes(">Pelayanan<"), html);
});

// Contrast ruling R10: text on light surfaces must meet WCAG AA.

const css = readFileSync("src/app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rootBlock = css.match(/:root\s*\{([^}]*)\}/)![1];
function token(name: string) {
  const m = rootBlock.match(new RegExp(name.replace(/[-]/g, "\\-") + "\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;"));
  assert.ok(m, name + " is a hex token in :root");
  return m[1];
}
function rule(selector: string) {
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].trim() === selector) return m[2];
  }
  assert.fail("missing rule " + selector);
}
function colorVar(selector: string, prop = "color") {
  const m = rule(selector).match(new RegExp("(?:^|[;\\s])" + prop + "\\s*:\\s*var\\((--[\\w-]+)\\)"));
  assert.ok(m, `${selector} sets ${prop} from a token`);
  return m[1];
}
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test("green summary number uses --green-ink and reaches 3:1 on white", () => {
  const ink = colorVar(".dashboard-summary-value.tone-green");
  assert.equal(ink, "--green-ink");
  assert.ok(contrast(token(ink), "#ffffff") >= 3);
});

test("section marker label uses --green-ink and reaches 4.5:1 on white and --soft", () => {
  const ink = colorVar(".section-marker");
  assert.equal(ink, "--green-ink");
  assert.ok(contrast(token(ink), "#ffffff") >= 4.5);
  assert.ok(contrast(token(ink), token("--soft")) >= 4.5);
});

test("category pills reach 4.5:1 text contrast", () => {
  for (const tone of ["kependudukan", "sosial", "usaha", "lainnya"]) {
    const sel = ".service-cat-" + tone;
    const fg = token(colorVar(sel));
    const bg = token(colorVar(sel, "background"));
    const ratio = contrast(fg, bg);
    assert.ok(ratio >= 4.5, `${sel} contrast ${ratio.toFixed(2)}`);
  }
});
