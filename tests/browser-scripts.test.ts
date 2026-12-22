import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
  scripts: Record<string, string>;
};

test("npm run test:redesign runs the redesign browser check", () => {
  assert.equal(pkg.scripts["test:redesign"], "node scripts/browser-redesign-check.mjs");
});
