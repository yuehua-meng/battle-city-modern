const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Exercise the exact bundle used by the offline entry point, without a DOM.
const browser = { document: { addEventListener() {} } };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../game.js"), "utf8"), browser);
vm.runInNewContext("Math.random = BC.seeded(37)", browser);
const { Engine, center, COLS, ROWS, fortCells, base } = browser.BC;
test("language defaults to Chinese, persists both choices, and handles unavailable storage", () => {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) };
  const bundle = fs.readFileSync(path.join(__dirname, "../game.js"), "utf8");
  function openGame(localStorage) {
    const page = { document: { addEventListener() {} }, localStorage };
    vm.runInNewContext(bundle, page);
    page.BC.restoreLanguage();
    return page.BC;
  }
  let page = openGame(storage);
  assert.equal(page.language, "zh-CN");
  page.chooseLanguage("en");
  page = openGame(storage);
  assert.equal(page.tr(...page.sectors[0]), "Frontier Outpost");
  page.chooseLanguage("zh-CN");
  assert.equal(openGame(storage).language, "zh-CN");
  saved.set("armor-arcade.language", "invalid");
  assert.equal(openGame(storage).language, "zh-CN");
  page = openGame(undefined);
  page.chooseLanguage("en");
  assert.equal(page.language, "en");
});
const idle = { dir: null, fire: false };
const step = (g, frames, controls = idle) => {
  for (let i = 0; i < frames; i++) g.step(1 / 60, controls);
};
function fresh(level = 0) {
  const g = new Engine({ play() {} });
  g.load(level);
  g.start();
  return g;
}
function shootInto(g, x, y, friendly = true, piercing = false) {
  return g.trace({ x, y, friendly, piercing, dir: 2, speed: 60 }, 1 / 60);
}
test("partial brick openings, armor penetration, water and forest", () => {
  const g = fresh();
  const cell = g.tiles[COLS + 4];
  shootInto(g, 4 * 32 + 3, 32 + 3);
  assert.equal(cell.mask, 14);
  assert.equal(shootInto(g, 4 * 32 + 3, 35), true);
  const steel = g.tiles[COLS + 8];
  shootInto(g, center(8), 35);
  assert.equal(steel.kind, "steel");
  shootInto(g, center(8), 35, true, true);
  assert.equal(steel.kind, "road");
  for (const kind of ["water", "bush"]) {
    const n = g.tiles.findIndex((t) => t.kind === kind);
    const x = center(n % COLS),
      y = center(Math.floor(n / COLS));
    assert.equal(shootInto(g, x, y), true);
    assert.equal(g.free(g.player, x, y, false), kind === "bush");
  }
});
test("corner sliding assists a slightly misaligned turn without crossing a wall", () => {
  const g = fresh();
  g.tiles.forEach((t) => (t.kind = "road"));
  g.tiles[3 * COLS + 4] = { kind: "steel", mask: 15 };
  Object.assign(g.player, { x: center(3), y: center(4) - 9 });
  for (let i = 0; i < 50; i++) {
    g.drivePlayer({ dir: 1, fire: false }, 1 / 60);
    assert.ok(g.free(g.player, g.player.x, g.player.y, false));
  }
  assert.ok(g.player.x > center(4));
  assert.ok(g.player.y >= 128 + 10.5);
});
test("power-ups stack, freeze, restore damaged cover and clear only active enemies", () => {
  const g = fresh();
  const [x, y] = fortCells[0],
    n = y * COLS + x;
  g.tiles[n].mask = 5;
  g.collect("shovel");
  g.collect("shovel");
  assert.equal(g.tiles[n].kind, "steel");
  g.fort = 0.001;
  g.collect("freeze");
  const before = JSON.stringify(g.enemies.map((t) => [t.x, t.y]));
  step(g, 60);
  assert.equal(JSON.stringify(g.enemies.map((t) => [t.x, t.y])), before);
  assert.equal(g.shots.length, 0);
  assert.equal(g.tiles[n].mask, 5);
  assert.equal(g.tiles[n].kind, "brick");
  for (let i = 0; i < 5; i++) g.collect("star");
  assert.equal(g.power, 3);
  g.collect("shield");
  g.hitPlayer();
  assert.equal(g.lives, 3);
  g.collect("bomb");
  assert.equal(g.enemies.length, 0);
  assert.equal(g.remaining, g.total - g.spawned);
  assert.ok(g.score > 0);
});
test("the base takes two damage per enemy shell and only a lethal hit overrides stage clear", () => {
  const g = fresh(),
    x = center(base.x),
    y = center(base.y);
  shootInto(g, x, y);
  assert.equal(g.baseHp, 100);
  for (let i = 1; i < 50; i++) {
    assert.equal(shootInto(g, x, y, false), false);
    assert.equal(g.baseHp, 100 - i * 2);
    assert.equal(g.mode, "playing");
  }
  assert.equal(g.mode, "playing");
  g.enemies = [];
  g.spawned = g.total;
  g.shots.push({ x, y, friendly: false, piercing: false, dir: 2, speed: 100 });
  step(g, 1);
  assert.equal(g.mode, "lost");
  assert.equal(g.failedBase, true);
  assert.equal(g.baseHp, 0);
  step(g, 300);
  assert.equal(g.level, 0);
});
test("each player tank takes five unshielded hits and respawns with fresh armor", () => {
  const g = fresh();
  const hit = () => shootInto(g, g.player.x, g.player.y, false);
  for (let lives = 3; lives > 0; lives--) {
    hit();
    assert.equal(g.player.hp, 5);
    g.shield = 0;
    for (let hp = 4; hp > 0; hp--) {
      hit();
      assert.equal(g.player.hp, hp);
      assert.equal(g.lives, lives);
    }
    hit();
    assert.equal(g.lives, lives - 1);
    assert.equal(g.mode, lives > 1 ? "playing" : "lost");
  }
  g.load(0);
  assert.equal(g.player.hp, 5);
  assert.equal(g.lives, 3);
  assert.equal(g.baseHp, 100);
});
test("pause, repeated restart, stage carry and final victory", () => {
  const g = fresh();
  g.pause();
  step(g, 120, { dir: 1, fire: true });
  assert.equal(g.elapsed, 0);
  g.pause();
  for (let i = 0; i < 30; i++) {
    g.load(i % 3);
    g.start();
    step(g, 1);
  }
  g.load(0);
  g.start();
  g.score = 300;
  g.lives = 2;
  g.power = 3;
  for (let level = 0; level < 3; level++) {
    assert.equal(g.level, level);
    assert.equal(g.player.hp, 5);
    assert.equal(g.baseHp, 100);
    g.player.hp = 2;
    g.baseHp = 42;
    g.enemies = [];
    g.spawned = g.total;
    step(g, 1);
    if (level < 2) {
      assert.equal(g.mode, "cleared");
      step(g, 157);
    }
  }
  assert.equal(g.mode, "won");
  assert.equal(g.score, 300);
  assert.equal(g.lives, 2);
  assert.equal(g.power, 3);
});
test("all maps sustain moving enemies, bounded bullets and legal tank positions", () => {
  for (let level = 0; level < 3; level++) {
    const g = fresh(level);
    assert.equal(g.tiles.length, COLS * ROWS);
    const first = g.enemies[0],
      startY = first.y;
    for (let i = 0; i < 3600 && g.mode === "playing"; i++) {
      step(g, 1, { dir: Math.floor(i / 48) % 4, fire: true });
      for (const t of [g.player, ...g.enemies]) assert.ok(g.free(t, t.x, t.y, false));
      assert.ok(g.enemies.length <= 4 + level);
      assert.ok(g.shots.every((s) => Number.isFinite(s.x + s.y)));
    }
    assert.ok(first.y !== startY || first.track > 32);
  }
});
