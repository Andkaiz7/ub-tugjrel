const assert = require("assert");
const sup = require("../ugee-buu-mart/supporter.js");

assert.deepStrictEqual(sup.AMOUNTS, [100, 500, 1000, 5000]);
assert.strictEqual(sup.MAX_NAME, 24);
assert.strictEqual(sup.MAX_USERS, 400);
assert.strictEqual(sup.MAX_FEED, 15);

assert.strictEqual(sup.tierFromTotal(0), "");
assert.strictEqual(sup.tierFromTotal(100), "");
assert.strictEqual(sup.tierFromTotal(499), "");
assert.strictEqual(sup.tierFromTotal(500), "sup");
assert.strictEqual(sup.tierFromTotal(1999), "sup");
assert.strictEqual(sup.tierFromTotal(2000), "gold");
assert.strictEqual(sup.tierFromTotal(4999), "gold");
assert.strictEqual(sup.tierFromTotal(5000), "legend");
assert.strictEqual(sup.tierFromTotal(15000), "legend");
assert.strictEqual(sup.tierFromTotal(-100), "");
assert.strictEqual(sup.tierFromTotal(NaN), "");
assert.strictEqual(sup.tierFromTotal("5000"), "");

assert.deepStrictEqual(sup.nextTierInfo(0), {
  tier: "",
  nextTier: "sup",
  remaining: 500,
  min: 0,
  nextMin: 500,
  progress: 0
});
assert.deepStrictEqual(sup.nextTierInfo(250), {
  tier: "",
  nextTier: "sup",
  remaining: 250,
  min: 0,
  nextMin: 500,
  progress: 0.5
});
assert.deepStrictEqual(sup.nextTierInfo(500), {
  tier: "sup",
  nextTier: "gold",
  remaining: 1500,
  min: 500,
  nextMin: 2000,
  progress: 0
});
assert.deepStrictEqual(sup.nextTierInfo(1250), {
  tier: "sup",
  nextTier: "gold",
  remaining: 750,
  min: 500,
  nextMin: 2000,
  progress: 0.5
});
assert.deepStrictEqual(sup.nextTierInfo(2000), {
  tier: "gold",
  nextTier: "legend",
  remaining: 3000,
  min: 2000,
  nextMin: 5000,
  progress: 0
});
assert.deepStrictEqual(sup.nextTierInfo(5000), {
  tier: "legend",
  nextTier: "",
  remaining: 0,
  min: 5000,
  nextMin: 5000,
  progress: 1
});

assert.deepStrictEqual(sup.cleanState(null), { total: 0 });
assert.deepStrictEqual(sup.cleanState({ total: -5 }), { total: 0 });
assert.deepStrictEqual(sup.cleanState({ total: 500.9 }), { total: 500 });

assert.deepStrictEqual(sup.cleanShared(null), { m: {}, f: [] });
assert.deepStrictEqual(sup.cleanShared("bad"), { m: {}, f: [] });
assert.deepStrictEqual(sup.cleanShared([]), { m: {}, f: [] });

const dirty = {
  m: {
    "": { t: "sup", n: "Empty" },
    u1: { t: "legend", n: "  Very   Long   Supporter   Name   Over  24  " },
    u2: { t: "admin", n: "Evil" },
    u3: null,
    u4: { t: "gold", n: 123 },
    constructor: { t: "legend", n: "Bad" }
  },
  f: [
    null,
    { n: "BadAmt", t: "sup", a: 250, ts: 100 },
    { n: "BadTier", t: "hacker", a: 500, ts: 200 },
    { n: "BadTs", t: "sup", a: 500, ts: -5 },
    { n: "   ", t: "sup", a: 500, ts: 300 },
    { n: "Second", t: "gold", a: 1000, ts: 200 },
    { n: "First", t: "", a: 100, ts: 100 }
  ]
};
const cleaned = sup.cleanShared(dirty);
assert.deepStrictEqual(cleaned.m, {
  u1: { t: "legend", n: "Very Long Supporter Name" },
  u4: { t: "gold", n: "" }
});
assert.deepStrictEqual(cleaned.f, [
  { n: "First", t: "", a: 100, ts: 100 },
  { n: "Second", t: "gold", a: 1000, ts: 200 }
]);

const manyM = {};
const manyF = [];
for (let i = 0; i < 450; i++) {
  manyM["user_" + i] = { t: "sup", n: "N" + i };
}
for (let i = 1; i <= 20; i++) {
  manyF.push({ n: "F" + i, t: "sup", a: 500, ts: i * 100 });
}
const capped = sup.cleanShared({ m: manyM, f: manyF });
assert.strictEqual(Object.keys(capped.m).length, 400);
assert.strictEqual(capped.f.length, 15);
assert.strictEqual(capped.f[0].ts, 600);
assert.strictEqual(capped.f[14].ts, 2000);

const mergedFull = sup.mergeShared(capped, {
  uid: "new_me",
  name: "Бат",
  tier: "gold",
  amount: 5000,
  ts: 2500
});
assert.strictEqual(Object.keys(mergedFull.m).length, 400);
assert.deepStrictEqual(mergedFull.m.new_me, { t: "gold", n: "Бат" });
assert.strictEqual(mergedFull.f.length, 15);
assert.deepStrictEqual(mergedFull.f[14], { n: "Бат", t: "gold", a: 5000, ts: 2500 });

const merged100 = sup.mergeShared(null, {
  uid: "u10",
  name: "Сараа",
  tier: "",
  amount: 100,
  ts: 500
});
assert.deepStrictEqual(merged100.m, {});
assert.deepStrictEqual(merged100.f, [{ n: "Сараа", t: "", a: 100, ts: 500 }]);

const feedList = [
  { n: "A", t: "sup", a: 500, ts: 100 },
  { n: "B", t: "gold", a: 1000, ts: 200 },
  { n: "C", t: "legend", a: 5000, ts: 300 },
  { n: "D", t: "sup", a: 500, ts: 400 },
  { n: "E", t: "gold", a: 1000, ts: 500 }
];
const diff1 = sup.diffFeed(feedList, 100, 3);
assert.strictEqual(diff1.nextTs, 500);
assert.deepStrictEqual(diff1.items.map(function (x) { return x.n; }), ["C", "D", "E"]);

const diff2 = sup.diffFeed(feedList, 500, 3);
assert.strictEqual(diff2.nextTs, 500);
assert.deepStrictEqual(diff2.items, []);

console.log("ok");
