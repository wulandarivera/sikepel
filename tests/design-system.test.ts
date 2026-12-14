import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
