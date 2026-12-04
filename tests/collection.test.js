const assert = require("assert");
const col = require("../ugee-buu-mart/collection.js");

assert.deepStrictEqual(
  col.BADGES.map(function (b) { return [b.id, b.pct]; }),
  [["bronze", 25], ["silver", 50], ["gold", 90], ["crown", 100]]
);

assert.strictEqual(col.badgeFor(0, 100), null);
assert.strictEqual(col.badgeFor(24, 100), null);
assert.strictEqual(col.badgeFor(25, 100), "bronze");
assert.strictEqual(col.badgeFor(49, 100), "bronze");
assert.strictEqual(col.badgeFor(50, 100), "silver");
assert.strictEqual(col.badgeFor(89, 100), "silver");
assert.strictEqual(col.badgeFor(90, 100), "gold");
assert.strictEqual(col.badgeFor(99, 100), "gold");
assert.strictEqual(col.badgeFor(100, 100), "crown");
assert.strictEqual(col.badgeFor(150, 100), "crown");
assert.strictEqual(col.badgeFor(10, 0), null);
assert.strictEqual(col.badgeFor(-3, 10), null);

assert.strictEqual(col.badgeFor(199, 200), "gold");
assert.deepStrictEqual(col.calcProgress(199, 200), { seen: 199, total: 200, pct: 99, badge: "gold" });

assert.deepStrictEqual(col.calcProgress(3, 13), { seen: 3, total: 13, pct: 23, badge: null });
assert.deepStrictEqual(col.calcProgress(4, 13), { seen: 4, total: 13, pct: 30, badge: "bronze" });
assert.deepStrictEqual(col.calcProgress(7, 13), { seen: 7, total: 13, pct: 53, badge: "silver" });
assert.deepStrictEqual(col.calcProgress(12, 13), { seen: 12, total: 13, pct: 92, badge: "gold" });
assert.deepStrictEqual(col.calcProgress(13, 13), { seen: 13, total: 13, pct: 100, badge: "crown" });
assert.deepStrictEqual(col.calcProgress(0, 0), { seen: 0, total: 0, pct: 0, badge: null });

assert.deepStrictEqual(col.newlyCrossed(null, 24, 100), []);
assert.deepStrictEqual(col.newlyCrossed(null, 25, 100), ["bronze"]);
assert.deepStrictEqual(col.newlyCrossed(null, 60, 100), ["bronze", "silver"]);
assert.deepStrictEqual(col.newlyCrossed("bronze", 60, 100), ["silver"]);
assert.deepStrictEqual(col.newlyCrossed("silver", 60, 100), []);
assert.deepStrictEqual(col.newlyCrossed("silver", 100, 100), ["gold", "crown"]);
assert.deepStrictEqual(col.newlyCrossed("crown", 100, 100), []);

assert.deepStrictEqual(col.cleanBadges(null), {});
assert.deepStrictEqual(col.cleanBadges([]), {});
assert.deepStrictEqual(
  col.cleanBadges({ a: "bronze", b: "bogus", c: ["bronze", "gold"], d: 42, "": "silver" }),
  { a: "bronze", c: "gold" }
);

assert.deepStrictEqual(
  col.cleanStarted({ a: 5, b: 0, c: -2, d: "x" }),
  { a: 5 }
);

assert.deepStrictEqual(
  col.summarizeBadges({ g1: "bronze", g2: "silver", g3: "gold", g4: "crown", g5: "gold", p1: "crown" }, { g1: true, g2: true, g3: true, g4: true, g5: true }),
  { bronze: 1, silver: 1, gold: 2, crown: 1, total: 5 }
);

assert.deepStrictEqual(col.splitGids(""), []);
assert.deepStrictEqual(col.splitGids("a"), ["a"]);
assert.deepStrictEqual(col.splitGids("a+b+a+"), ["a", "b"]);

assert.strictEqual(col.badgeToastText("bronze", "Хурд", "mn"), "🥉 Хүрэл: Хурд");
assert.strictEqual(col.badgeToastText("silver", "Хурд", "mn"), "🥈 Мөнгө: Хурд");
assert.strictEqual(col.badgeToastText("gold", "Хурд", "mn"), "🥇 Алт: Хурд");
assert.strictEqual(col.badgeToastText("crown", "Хурд", "mn"), "👑 Титэм: Хурд");
assert.strictEqual(col.badgeToastText("bronze", "Adele", "en"), "🥉 Bronze: Adele");
assert.strictEqual(col.badgeToastText("crown", "Adele", "en"), "👑 Crown: Adele");
assert.strictEqual(col.badgeToastText("nope", "Adele", "en"), "");

const sample = [
  { id: "a", name: "Хурд", nameLower: "хурд", intl: false },
  { id: "b", name: "Camerton", nameLower: "camerton", intl: false },
  { id: "c", name: "Adele", nameLower: "adele", intl: true }
];
assert.deepStrictEqual(col.filterSingers(sample, "all", "").map(function (x) { return x.id; }), ["a", "b", "c"]);
assert.deepStrictEqual(col.filterSingers(sample, "mn", "").map(function (x) { return x.id; }), ["a", "b"]);
assert.deepStrictEqual(col.filterSingers(sample, "intl", "").map(function (x) { return x.id; }), ["c"]);
assert.deepStrictEqual(col.filterSingers(sample, "started", "", function (id) { return id === "b"; }).map(function (x) { return x.id; }), ["b"]);
assert.deepStrictEqual(col.filterSingers(sample, "all", "CAM").map(function (x) { return x.id; }), ["b"]);
assert.deepStrictEqual(col.filterSingers(sample, "mn", "adele").map(function (x) { return x.id; }), []);

console.log("ok");
