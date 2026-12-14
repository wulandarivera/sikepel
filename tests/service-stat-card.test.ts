import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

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
