import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const css = readFileSync(join(root, "src/app/globals.css"), "utf8");
const layout = readFileSync(join(root, "src/app/layout.tsx"), "utf8");

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function ruleBodies(selectorTest: (selector: string) => boolean) {
  const bodies: string[] = [];
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of css.matchAll(rule)) {
    if (selectorTest(match[1].trim())) bodies.push(match[2]);
  }
  return bodies;
}

const tokens: Array<[string, string]> = [
  ["--navy-950", "#081631"],
  ["--navy-900", "#0a1a3a"],
  ["--navy-800", "#0e2a5c"],
  ["--blue", "#2352a1"],
  ["--green", "#57b33e"],
  ["--green-soft", "#e6f4e1"],
  ["--amber", "#f5a524"],
  ["--ink", "#0e121d"],
  ["--slate", "#4d5765"],
  ["--muted", "#7b8594"],
  ["--line", "#e0e6ef"],
  ["--soft", "#ecf2fc"],
  ["--font-sans", "var(--font-anek), system-ui, sans-serif"],
  ["--radius-card", "18px"],
  ["--radius-panel", "22px"],
  ["--radius-control", "12px"],
  ["--shadow-card", "0 10px 26px -18px #0e2a5c40"],
  ["--shadow-panel", "0 18px 40px -20px #0e2a5c55"],
];

test("root declares every Sobat Dukcapil token with exact values", () => {
  const rootBlock = ruleBodies((selector) => selector === ":root")[0];
  assert.ok(rootBlock, "globals.css has a :root block");
  for (const [name, value] of tokens) {
    assert.match(
      rootBlock,
      new RegExp(escapeRegExp(name) + "\\s*:\\s*" + escapeRegExp(value) + "\\s*;", "i"),
      `${name} should be ${value}`,
    );
  }
});

test("body uses the Anek font variable, not Arial", () => {
  const body = ruleBodies((selector) => selector === "body").join("\n");
  assert.match(body, /font-family\s*:\s*var\(--font-sans\)/);
  assert.doesNotMatch(body, /Arial/);
});

test("focus ring stays visible on dark surfaces", () => {
  const sidebarFocus = ruleBodies(
    (selector) => selector.includes(".sidebar") && selector.includes(":focus-visible"),
  );
  assert.ok(sidebarFocus.length > 0, "a .sidebar :focus-visible rule exists");
  for (const body of sidebarFocus) {
    const outline = body.match(/outline\s*:\s*([^;]+);/);
    assert.ok(outline, "the rule declares outline");
    assert.doesNotMatch(outline[1], /none|\b0\b/);
    assert.match(outline[1], /var\(--focus-ring-dark\)/);
  }
});

test("layout loads Anek Latin through next/font", () => {
  assert.match(layout, /from "next\/font\/google"/);
  assert.match(layout, /Anek_Latin\(/);
  assert.match(layout, /variable: "--font-anek"/);
});

function relativeLuminance(hex: string) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("--control-line meets the 3:1 non-text contrast minimum against white", () => {
  const rootBlock = ruleBodies((selector) => selector === ":root")[0];
  const match = rootBlock.match(/--control-line\s*:\s*(#[0-9a-f]{6})\s*;/i);
  assert.ok(match, "--control-line is declared in :root as a 6-digit hex");
  assert.ok(
    contrast(match[1], "#ffffff") >= 3,
    `--control-line ${match[1]} has contrast ${contrast(match[1], "#ffffff").toFixed(2)} against white`,
  );
});

test("form controls and inactive step markers draw their boundary with --control-line", () => {
  const selectors = [".field input", ".toolbar select", ".search-box", ".step-marker"];
  for (const target of selectors) {
    const bodies = ruleBodies((selector) =>
      selector.split(",").some((part) => part.trim() === target),
    );
    assert.ok(bodies.length > 0, `a rule for ${target} exists`);
    assert.ok(
      bodies.some((body) => /border(-color)?\s*:[^;]*var\(--control-line\)/.test(body)),
      `${target} uses var(--control-line) for its border`,
    );
  }
});

// Status pills (Badge): each pair of --status-<name>-bg and --status-<name>-ink
// must be declared in :root and reach the 4.5:1 text contrast minimum.
function resolveToken(rootBlock: string, name: string, depth = 0): string {
  assert.ok(depth < 5, `${name} resolves within 5 var() hops`);
  const match = rootBlock.match(new RegExp(escapeRegExp(name) + "\\s*:\\s*([^;]+);"));
  assert.ok(match, `${name} is declared in :root`);
  const value = match[1].trim();
  const alias = value.match(/^var\((--[\w-]+)\)$/);
  if (alias) return resolveToken(rootBlock, alias[1], depth + 1);
  assert.match(value, /^#[0-9a-f]{6}$/i, `${name} resolves to a 6-digit hex, got ${value}`);
  return value;
}

test("status pill colors reach 4.5:1 text contrast", () => {
  const rootBlock = ruleBodies((selector) => selector === ":root")[0];
  for (const status of ["draft", "preview", "proses", "terbit", "batal"]) {
    const bg = resolveToken(rootBlock, `--status-${status}-bg`);
    const ink = resolveToken(rootBlock, `--status-${status}-ink`);
    const ratio = contrast(bg, ink);
    assert.ok(ratio >= 4.5, `${status}: ${ink} on ${bg} is ${ratio.toFixed(2)}:1`);
  }
});

test("badges take their colors from the status tokens", () => {
  const pairs: Array<[string, string]> = [
    [".badge-DRAFT", "draft"],
    [".badge-PREVIEW", "preview"],
    [".badge-ISSUE_PENDING", "proses"],
    [".badge-ISSUED", "terbit"],
    [".badge-CANCELLED", "batal"],
  ];
  for (const [target, status] of pairs) {
    const bodies = ruleBodies((selector) =>
      selector.split(",").some((part) => part.trim() === target),
    ).join("\n");
    assert.match(bodies, new RegExp(`background\\s*:\\s*var\\(--status-${status}-bg\\)`), `${target} background`);
    assert.match(bodies, new RegExp(`color\\s*:\\s*var\\(--status-${status}-ink\\)`), `${target} color`);
  }
});

// Task 9: cleanup. Colors live in :root tokens only.
const documentPreview = (selector: string) => /template-preview|doc-/.test(selector);

test("colors live only in tokens", () => {
  const found: string[] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].trim();
    if (selector === ":root" || documentPreview(selector)) continue;
    for (const hex of match[2].matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      const value = hex[0].toLowerCase();
      if (value === "#fff" || value === "#ffffff" || value.length === 9) continue;
      found.push(`${selector.split("\n").pop()} ${value}`);
    }
  }
  assert.deepEqual(found, [], `hex colors outside :root:\n${found.join("\n")}`);
});

test("color declarations outside :root use tokens, not the white or black keywords", () => {
  const sources = [
    { file: "src/app/globals.css", text: css },
    {
      file: "src/components/setup-wizard.module.css",
      text: readFileSync(join(root, "src/components/setup-wizard.module.css"), "utf8"),
    },
  ];
  const found: string[] = [];
  for (const { file, text } of sources) {
    for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = match[1].trim();
      if (selector === ":root" || documentPreview(selector)) continue;
      for (const decl of match[2].matchAll(/([\w-]+)\s*:\s*([^;]+);/g)) {
        if (!/color|background|border|outline|fill|stroke|shadow/.test(decl[1])) continue;
        if (/\b(white|black)\b/.test(decl[2]))
          found.push(`${file} ${selector.split("\n").pop()} ${decl[1]}: ${decl[2]}`);
      }
    }
  }
  assert.deepEqual(found, [], `color keywords outside :root:\n${found.join("\n")}`);
});

function componentFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...componentFiles(path));
    else if (entry.name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

test("components carry no hardcoded hex colors", () => {
  const found: string[] = [];
  for (const file of componentFiles(join(root, "src/components"))) {
    if (file.endsWith("template-editor-modal.tsx")) continue;
    const source = readFileSync(file, "utf8");
    for (const hex of source.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) found.push(`${file} ${hex[0]}`);
  }
  assert.deepEqual(found, []);
});

test("legacy token aliases removed", () => {
  for (const alias of ["--teal", "--radius", "--navy", "--bg"]) {
    assert.doesNotMatch(css, new RegExp(escapeRegExp(alias) + "\\s*:"), `${alias} is still defined`);
  }
});

function colorOf(target: string, property = "color") {
  const body = ruleBodies((selector) =>
    selector.split(",").some((part) => part.trim() === target),
  ).join("\n");
  const match = body.match(new RegExp(`(?:^|[;\\s])${property}\\s*:\\s*var\\((--[\\w-]+)\\)\\s*;`));
  assert.ok(match, `${target} declares ${property} with a token`);
  return match[1];
}

test("zero-count service number stays readable as large text (3:1)", () => {
  const rootBlock = ruleBodies((selector) => selector === ":root")[0];
  const ink = resolveToken(rootBlock, colorOf(".service-stat-card.zero-count .service-stat-value"));
  const surface = resolveToken(rootBlock, "--surface");
  const ratio = contrast(ink, surface);
  assert.ok(ratio >= 3, `zero-count ${ink} on ${surface} is ${ratio.toFixed(2)}:1`);
});

test("table header text reaches 4.5:1 on the header band", () => {
  const rootBlock = ruleBodies((selector) => selector === ":root")[0];
  const ink = resolveToken(rootBlock, colorOf("thead"));
  const band = resolveToken(rootBlock, colorOf("thead", "background"));
  const ratio = contrast(ink, band);
  assert.ok(ratio >= 4.5, `table header ${ink} on ${band} is ${ratio.toFixed(2)}:1`);
});

test("preview status has its own pill colors, distinct from draft", () => {
  const rootBlock = ruleBodies((selector) => selector === ":root")[0];
  const bg = resolveToken(rootBlock, "--status-preview-bg");
  const ink = resolveToken(rootBlock, "--status-preview-ink");
  assert.ok(contrast(bg, ink) >= 4.5, `preview: ${ink} on ${bg} is ${contrast(bg, ink).toFixed(2)}:1`);
  assert.notEqual(bg, resolveToken(rootBlock, "--status-draft-bg"));
  assert.notEqual(ink, resolveToken(rootBlock, "--status-draft-ink"));
  assert.equal(colorOf(".badge-PREVIEW", "background"), "--status-preview-bg");
  assert.equal(colorOf(".badge-PREVIEW"), "--status-preview-ink");
});

test("decorative fifth progress bar does not borrow the danger color", () => {
  assert.notEqual(colorOf(".progress-track > .progress-fill-pink", "background"), "--danger");
});

test("content footer uses slate text at a readable size", () => {
  assert.equal(colorOf(".content-footer"), "--slate");
  const body = ruleBodies((selector) => selector === ".content-footer").join("\n");
  const size = body.match(/font-size\s*:\s*(\d+)px/);
  assert.ok(size && Number(size[1]) >= 12, "footer text is at least 12px");
});

function stripSupportsHas(source: string) {
  let out = source;
  for (;;) {
    const start = out.indexOf("@supports selector(:has(*))");
    if (start < 0) return out;
    let depth = 0;
    let end = out.indexOf("{", start);
    for (let i = end; i < out.length; i++) {
      if (out[i] === "{") depth++;
      if (out[i] === "}" && --depth === 0) {
        end = i;
        break;
      }
    }
    out = out.slice(0, start) + out.slice(end + 1);
  }
}

test(":has() focus rings sit behind @supports so inputs keep their own ring", () => {
  const outside = stripSupportsHas(css);
  assert.match(css, /@supports selector\(:has\(\*\)\)/);
  assert.doesNotMatch(outside, /:has\([^)]*focus-visible/, "a :has(:focus-visible) rule outside @supports");
  assert.doesNotMatch(outside, /\.(login-input|search-box) input:focus-visible\s*\{[^}]*outline-color\s*:\s*transparent/);
  const searchInput = ruleBodies((selector) => selector === ".search-box input").join("\n");
  assert.doesNotMatch(searchInput, /outline\s*:\s*none/, ".search-box input must not drop its outline unconditionally");
});

test("login welcome logo, hidden on phones, is not preloaded", () => {
  const login = readFileSync(join(root, "src/components/login.tsx"), "utf8");
  const logo = login.match(/<Image[^>]*src="\/assets\/logo\.webp"[^>]*\/>/);
  assert.ok(logo, "the welcome logo exists");
  assert.doesNotMatch(logo[0], /\bpriority\b/);
});

test("empty-state children never overflow the card", () => {
  const body = ruleBodies((selector) => selector.split("\n").pop() === ".empty > *").join("\n");
  assert.match(body, /max-width\s*:\s*100%/);
});
