const assert = require("assert");
const core = require("../ugee-buu-mart/core.js");
const daily = require("../ugee-buu-mart/daily.js");

assert.strictEqual(daily.dayKey(Date.UTC(2026, 11, 4, 15, 59, 59)), "20261204");
assert.strictEqual(daily.dayKey(Date.UTC(2026, 11, 4, 16, 0, 0)), "20261205");
assert.strictEqual(daily.dayKey(Date.UTC(2026, 11, 31, 16, 0, 0)), "20270101");

assert.strictEqual(daily.addDays("20260301", -1), "20260228");
assert.strictEqual(daily.addDays("20240301", -1), "20240229");
assert.strictEqual(daily.addDays("20260101", -1), "20251231");
assert.strictEqual(daily.addDays("20261204", -2), "20261202");
assert.strictEqual(daily.addDays("20260230", -1), "");
assert.strictEqual(daily.parseDay("20250229"), null);
assert.strictEqual(daily.parseDay("bad"), null);

assert.strictEqual(daily.dayDiff("20261204", "20261204"), 0);
assert.strictEqual(daily.dayDiff("20261203", "20261204"), 1);
assert.strictEqual(daily.dayDiff("20261202", "20261204"), 2);
assert.strictEqual(daily.dayDiff("20261201", "20261204"), 3);

const s0 = daily.advanceStreak(null, "20261204", false);
assert.deepStrictEqual(s0.streak, { last: "20261204", n: 1, best: 1 });
assert.strictEqual(s0.usedFreeze, false);

const s1 = daily.advanceStreak({ last: "20261203", n: 4, best: 4 }, "20261204", false);
assert.deepStrictEqual(s1.streak, { last: "20261204", n: 5, best: 5 });
assert.strictEqual(s1.usedFreeze, false);

const sSame = daily.advanceStreak({ last: "20261204", n: 5, best: 7 }, "20261204", true);
assert.deepStrictEqual(sSame.streak, { last: "20261204", n: 5, best: 7 });
assert.strictEqual(sSame.usedFreeze, false);
assert.strictEqual(sSame.isSameDay, true);

const sFreeze = daily.advanceStreak({ last: "20261202", n: 4, best: 6 }, "20261204", true);
assert.deepStrictEqual(sFreeze.streak, { last: "20261204", n: 5, best: 6 });
assert.strictEqual(sFreeze.usedFreeze, true);

const sNoFreeze = daily.advanceStreak({ last: "20261202", n: 4, best: 6 }, "20261204", false);
assert.deepStrictEqual(sNoFreeze.streak, { last: "20261204", n: 1, best: 6 });
assert.strictEqual(sNoFreeze.usedFreeze, false);

const sTooLate = daily.advanceStreak({ last: "20261201", n: 4, best: 6 }, "20261204", true);
assert.deepStrictEqual(sTooLate.streak, { last: "20261204", n: 1, best: 6 });
assert.strictEqual(sTooLate.usedFreeze, false);

assert.strictEqual(daily.effectiveStreak({ last: "20261204", n: 5, best: 5 }, "20261204", false), 5);
assert.strictEqual(daily.effectiveStreak({ last: "20261203", n: 5, best: 5 }, "20261204", false), 5);
assert.strictEqual(daily.effectiveStreak({ last: "20261202", n: 5, best: 5 }, "20261204", true), 5);
assert.strictEqual(daily.effectiveStreak({ last: "20261202", n: 5, best: 5 }, "20261204", false), 0);
assert.strictEqual(daily.effectiveStreak({ last: "20261201", n: 5, best: 5 }, "20261204", true), 0);

assert.strictEqual(daily.isPlayedToday({ day: "20261204", score: 1200, lines: 8 }, "20261204"), true);
assert.strictEqual(daily.isPlayedToday({ day: "20261203", score: 1200, lines: 8 }, "20261204"), false);
assert.strictEqual(daily.isPlayedToday(null, "20261204"), false);

function makeGroup(id, views, opts) {
  const x = [];
  for (let i = 0; i < 12; i++) {
    x.push([id + "-" + i, "Өмнөх мөр " + i, "Би чамдаа хайртай шүү дээ " + i]);
  }
  return Object.assign({ id: id, name: "Singer " + id, views: views, songs: [{ t: "Song " + id, x: x }] }, opts || {});
}

const groups = [makeGroup("pack1", 999999, { pack: true }), makeGroup("intl1", 888888, { intl: true })];
for (let i = 0; i < 35; i++) {
  groups.push(makeGroup("mn" + i, 50000 - i * 100));
}

const p1 = daily.pickDaily(groups, "20261204", core);
const p2 = daily.pickDaily(groups, "20261204", core);
assert.strictEqual(JSON.stringify(p1), JSON.stringify(p2));
assert.strictEqual(p1.qs.length, 10);

const allowedIds = new Set();
for (let i = 0; i < 30; i++) allowedIds.add("mn" + i);
const seenDays = new Set();
for (let d = 1; d <= 20; d++) {
  const day = "202612" + (d < 10 ? "0" + d : String(d));
  const picked = daily.pickDaily(groups, day, core);
  assert.strictEqual(allowedIds.has(picked.group.id), true, picked.group.id);
  assert.strictEqual(picked.qs.length, 10);
  seenDays.add(picked.group.id);
}
assert.ok(seenDays.size > 1);

const ranked = daily.sortRanking(
  [
    { userId: "u2", name: "Бат", avatar: "", value: { s: 1200, n: 8 } },
    { userId: "u3", name: "Сараа", avatar: "https://example.com/a.jpg", value: { s: 1850, n: 10 } },
    { userId: "u_me", name: "Dup", avatar: "", value: { s: 9999, n: 10 } },
    { userId: "u_bad", name: "Bad", avatar: "", value: { s: 999999, n: 10 } },
    { userId: "u_zero", name: "Дорж", avatar: "", value: { s: 0, n: 0 } }
  ],
  { score: 1500, lines: 9, name: "Миний нэр", avatar: "" },
  "u_me",
  3450
);
assert.strictEqual(ranked.friendCount, 3);
assert.deepStrictEqual(
  ranked.rows.map(function (r) { return [r.rank, r.id, r.score, r.me]; }),
  [
    [1, "u3", 1850, false],
    [2, "u_me", 1500, true],
    [3, "u2", 1200, false],
    [4, "u_zero", 0, false]
  ]
);

console.log("ok");
