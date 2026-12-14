import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

test("PageHeader adds a decorative stop that is hidden from the accessible name", async () => {
  const { PageHeader } = await import("../src/components/common");
  const html = renderToStaticMarkup(createElement(PageHeader, { title: "Dashboard" }));
  assert.ok(
    html.includes('<h1>Dashboard<span aria-hidden="true" class="title-stop">.</span></h1>'),
    html,
  );
});

test("PageHeader does not double the stop when the title already ends with punctuation", async () => {
  const { PageHeader } = await import("../src/components/common");
  const html = renderToStaticMarkup(createElement(PageHeader, { title: "Pelayanan selesai." }));
  assert.ok(!html.includes("title-stop"), html);
  assert.ok(html.includes("<h1>Pelayanan selesai.</h1>"), html);
});

test("SidebarUser links to the profile and exposes a logout button", async () => {
  const mod = await import("../src/components/shell-parts").catch(() => null);
  assert.ok(mod, "shell-parts module must exist");
  const html = renderToStaticMarkup(
    createElement(mod.SidebarUser, {
      name: "Budi Santoso",
      roleLabel: "Operator",
      onLogout() {},
    }),
  );
  for (const part of ['href="/app/profil"', "Budi Santoso", "Operator", 'aria-label="Keluar"', ">BS<"]) {
    assert.ok(html.includes(part), part);
  }
});

test("initials takes the first letter of the first two words, uppercased", async () => {
  const mod = await import("../src/components/shell-parts").catch(() => null);
  assert.ok(mod, "shell-parts module must exist");
  assert.equal(mod.initials("siti"), "S");
  assert.equal(mod.initials("Ahmad Maulana Yusuf"), "AM");
  assert.equal(mod.initials("  budi   santoso "), "BS");
});

test("blue band keeps a dark-surface focus ring and the scope select is not outline-less", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync("src/app/globals.css", "utf8");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].trim(),
    body: m[2],
  }));
  for (const surface of [".topbar", ".page-header"]) {
    const focus = rules.filter(
      (r) => r.selector.includes(surface) && r.selector.includes(":focus-visible"),
    );
    assert.ok(focus.length > 0, `${surface} :focus-visible rule exists`);
    for (const r of focus) assert.match(r.body, /outline\s*:\s*3px solid var\(--focus-ring-dark\)/);
  }
  const select = rules.filter((r) => /\.tenant-chip select\b/.test(r.selector));
  assert.ok(select.length > 0);
  for (const r of select) assert.doesNotMatch(r.body, /outline\s*:\s*(none|0)/);
});
