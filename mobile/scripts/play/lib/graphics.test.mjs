import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { featureSlide, loadLayout } from "./graphics.mjs";

test("loadLayout safeArea", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "graphics-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const load = (safeArea) => {
    const path = join(dir, "layout.json");
    const slide = { id: "feature", kind: "feature", size: { width: 1024, height: 500 }, safeArea };
    writeFileSync(path, JSON.stringify({ slides: [slide] }));
    return loadLayout(path);
  };

  await t.test("is optional", () => {
    assert.doesNotThrow(() => load(undefined));
  });

  await t.test("accepts an area inside the slide", () => {
    assert.doesNotThrow(() => load({ x: 262, y: 50, width: 500, height: 400 }));
  });

  await t.test("rejects a malformed area or one outside the slide", () => {
    for (const area of [null, {}, { x: 262, y: 50, width: 500 }, { x: 600, y: 50, width: 500, height: 400 }]) {
      assert.throws(() => load(area), /safeArea/);
    }
  });

  await t.test("the committed feature graphic stays safe in a square crop", () => {
    const { safeArea, size } = featureSlide(loadLayout());
    const cropLeft = (size.width - size.height) / 2;
    assert.ok(safeArea.x >= cropLeft);
    assert.ok(safeArea.x + safeArea.width <= cropLeft + size.height);
  });
});
