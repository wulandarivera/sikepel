import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

const root = process.cwd();
const read = (file: string) => readFileSync(join(root, file), "utf8");
const css = read("src/app/globals.css");

function ruleBodies(selectorTest: (selector: string) => boolean) {
  const bodies: string[] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectorTest(match[1].trim())) bodies.push(match[2]);
  }
  return bodies;
}

test("administration and template editor carry no inline style objects", () => {
  for (const file of ["src/components/administration.tsx", "src/components/template-editor-modal.tsx"]) {
    assert.doesNotMatch(read(file), /style=\{\{/, `${file} still has style={{...}}`);
  }
});

test("template editor UI has no emoji", () => {
  const source = read("src/components/template-editor-modal.tsx");
  assert.doesNotMatch(source, /\p{Extended_Pictographic}/u);
});

test("template editor renders as a labelled modal dialog", async () => {
  const { TemplateEditorModal } = await import("../src/components/template-editor-modal");
  const html = renderToStaticMarkup(
    createElement(TemplateEditorModal, { templateId: "t1", onClose() {}, onSaved() {} }),
  );
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
  const labelledBy = html.match(/aria-labelledby="([^"]+)"/);
  assert.ok(labelledBy, "dialog has aria-labelledby");
  assert.ok(html.includes(`id="${labelledBy[1]}"`), "label element exists");
});

test("template editor closes on Escape", () => {
  const source = read("src/components/template-editor-modal.tsx");
  assert.match(source, /"Escape"/);
});

test("editor, template, report and audit rules use tokens, not literal hex", () => {
  const editorSelector = /^(\.template-|\.libreoffice-|\.lo-|\.a4-|\.editor-|\.variable-|\.var-|\.ruler-|\.validation-|\.sync-banner|\.activate-checkbox|\.kop-|\.editable-doc|\.preview-doc|\.upload-box|\.placeholder-list|\.report-|\.audit-|\.admin-)/;
  const bodies = ruleBodies((selector) => selector.split(",").some((s) => editorSelector.test(s.trim())));
  assert.ok(bodies.length > 20, `found ${bodies.length} editor rules`);
  for (const body of bodies) {
    assert.doesNotMatch(body, /#[0-9a-f]{3,8}\b|rgba?\(/i, body.trim());
  }
});

test("document sheet keeps Times New Roman on a white paper token", () => {
  const sheet = ruleBodies((selector) => selector === ".a4-sheet").join("\n");
  assert.match(sheet, /font-family\s*:\s*"Times New Roman"/);
  assert.match(sheet, /background\s*:\s*var\(--paper\)/);
  const rootBlock = ruleBodies((selector) => selector === ":root")[0];
  assert.match(rootBlock, /--paper\s*:\s*#ffffff\s*;/i);
});
