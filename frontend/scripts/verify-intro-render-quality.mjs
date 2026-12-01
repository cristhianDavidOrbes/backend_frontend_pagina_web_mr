import assert from "node:assert/strict";
import test from "node:test";
import { createFrameBudget, renderQuality } from "../public/intro-scene/src/render-quality.js";

test("mobile screens cap density and shadow cost without changing the aspect ratio", () => {
  for (const [width, height] of [[390, 844], [844, 390], [320, 568], [1440, 2560]]) {
    const q = renderQuality({ width, height, pixelRatio: 3, coarse: true });
    assert.ok(q.ratio <= 1.15);
    assert.ok(width * height * q.ratio ** 2 <= q.pixels + 1);
    assert.equal(q.shadowSize, 1024);
    assert.equal(q.antialias, false);
  }
});

test("modest hardware gets a smaller GPU budget even with a high-density display", () => {
  for (const hints of [{ memory: 2 }, { cores: 4 }, { memory: 4, cores: 8 }]) {
    const q = renderQuality({ width: 390, height: 844, pixelRatio: 3, coarse: true, ...hints });
    assert.ok(q.ratio <= .9);
    assert.equal(q.pixels, 320000);
    assert.equal(q.shadowSize, 512);
    assert.equal(q.antialias, false);
  }
});

test("software composition and sustained frame pressure reduce drawing work but preserve the viewport ratio", () => {
  const opts = { width: 390, height: 844, pixelRatio: 3, coarse: true };
  const normal = renderQuality(opts);
  const gecko = renderQuality({ ...opts, softwareComposition: true });
  const lighter = renderQuality({ ...opts, softwareComposition: true, level: 2 });
  assert.ok(lighter.pixels < gecko.pixels && gecko.pixels < normal.pixels);
  assert.ok(lighter.shadowInterval > gecko.shadowInterval);
  assert.ok(lighter.ratio > 0 && lighter.ratio < gecko.ratio);
  assert.equal(renderQuality({ width: 1365, height: 768, pixelRatio: 1, level: 1 }).ratio, .8);
  assert.equal(renderQuality({ width: 1365, height: 768, pixelRatio: 1, level: 2 }).shadowSize, 512);
});

test("the adaptive budget ignores isolated stalls and only steps down twice", () => {
  const budget = createFrameBudget();
  for (let i = 0; i < 18; i++) {
    budget.sample({ cost: 13, gap: i === 2 ? 90 : 34 });
    budget.sample({ cost: 14, gap: i === 6 ? 1000 : 34 });
  }
  assert.equal(budget.level, 0);
  for (let i = 0; i < 6; i++) budget.sample({ cost: 30, gap: 47 });
  assert.equal(budget.level, 0);
  budget.reset();
  assert.equal(budget.sample({ cost: 30, gap: 47 }), false);
  for (let i = 0; i < 20; i++) budget.sample({ cost: 30, gap: 47 });
  assert.equal(budget.level, 2);
  assert.equal(budget.sample({ cost: 30, gap: 47 }), false);
});

test("large desktop retains quality and unknown device hints remain safe", () => {
  const q = renderQuality({ width: 1920, height: 1080, pixelRatio: 2 });
  assert.equal(q.shadowSize, 2048);
  assert.ok(Number.isFinite(q.ratio) && q.ratio > 0 && q.ratio <= 1.5);
  assert.ok(1920 * 1080 * q.ratio ** 2 <= q.pixels + 1);
});
