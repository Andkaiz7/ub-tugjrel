const assert = require("assert");
const vip = require("../ugee-buu-mart/vip.js");

const DAY = vip.DAY_MS;
assert.strictEqual(DAY, 86400000);
assert.strictEqual(vip.PASS_DAYS, 30);

assert.strictEqual(vip.dayKey(Date.UTC(2026, 11, 4, 15, 59, 59)), "20261204");
assert.strictEqual(vip.dayKey(Date.UTC(2026, 11, 4, 16, 0, 0)), "20261205");
assert.strictEqual(vip.dayKey(Date.UTC(2026, 11, 31, 16, 0, 0)), "20270101");

assert.strictEqual(
  vip.isSameDay(Date.UTC(2026, 11, 4, 16, 0, 0), Date.UTC(2026, 11, 5, 15, 59, 59)),
  true
);
assert.strictEqual(
  vip.isSameDay(Date.UTC(2026, 11, 4, 15, 59, 59), Date.UTC(2026, 11, 4, 16, 0, 0)),
  false
);
assert.strictEqual(vip.isSameDay("20261205", Date.UTC(2026, 11, 4, 16, 0, 0)), true);
assert.strictEqual(vip.isSameDay("20261204", Date.UTC(2026, 11, 4, 16, 0, 0)), false);
assert.strictEqual(vip.isSameDay("bad", "bad"), false);
assert.strictEqual(vip.isSameDay("", Date.now()), false);

const t0 = Date.UTC(2026, 11, 4, 12, 0, 0);
assert.strictEqual(vip.extendUntil(0, t0), t0 + 30 * DAY);
assert.strictEqual(vip.extendUntil(null, t0), t0 + 30 * DAY);
assert.strictEqual(vip.extendUntil(t0 - 5 * DAY, t0), t0 + 30 * DAY);
assert.strictEqual(vip.extendUntil(t0, t0), t0 + 30 * DAY);
assert.strictEqual(vip.extendUntil(t0 + 10 * DAY, t0), t0 + 40 * DAY);

assert.strictEqual(vip.isActive(0, t0), false);
assert.strictEqual(vip.isActive(t0, t0), false);
assert.strictEqual(vip.isActive(t0 + 1, t0), true);
assert.strictEqual(vip.daysLeft(0, t0), 0);
assert.strictEqual(vip.daysLeft(t0, t0), 0);
assert.strictEqual(vip.daysLeft(t0 + 1, t0), 1);
assert.strictEqual(vip.daysLeft(t0 + 2 * DAY + 1, t0), 3);
assert.strictEqual(vip.daysLeft(t0 + 3 * DAY, t0), 3);
assert.strictEqual(vip.daysLeft(t0 + 3 * DAY + 1, t0), 4);
assert.strictEqual(vip.daysLeft(t0 + 30 * DAY, t0), 30);

assert.strictEqual(vip.needsRenew(0, t0), false);
assert.strictEqual(vip.needsRenew(t0 + 4 * DAY, t0), false);
assert.strictEqual(vip.needsRenew(t0 + 3 * DAY + 1, t0), false);
assert.strictEqual(vip.needsRenew(t0 + 3 * DAY, t0), true);
assert.strictEqual(vip.needsRenew(t0 + 1000, t0), true);
assert.strictEqual(vip.needsRenew(t0, t0), true);
assert.strictEqual(vip.needsRenew(t0 - 7 * DAY, t0), true);
assert.strictEqual(vip.needsRenew(t0 - 7 * DAY - 1, t0), false);

const today0 = vip.dayKey(t0);
const yest0 = vip.dayKey(t0 - DAY);
assert.strictEqual(vip.shouldGrantDaily({ until: 0, grantDay: "" }, t0), false);
assert.strictEqual(vip.shouldGrantDaily({ until: t0 + 10 * DAY, grantDay: "" }, t0), true);
assert.strictEqual(vip.shouldGrantDaily({ until: t0 + 10 * DAY, grantDay: today0 }, t0), false);
assert.strictEqual(vip.shouldGrantDaily({ until: t0 + 10 * DAY, grantDay: yest0 }, t0), true);

assert.strictEqual(vip.shouldWarnExpiry({ until: 0, warnDay: "" }, t0), false);
assert.strictEqual(vip.shouldWarnExpiry({ until: t0 + 4 * DAY, warnDay: "" }, t0), false);
assert.strictEqual(vip.shouldWarnExpiry({ until: t0 + 3 * DAY, warnDay: "" }, t0), true);
assert.strictEqual(vip.shouldWarnExpiry({ until: t0 + 3 * DAY, warnDay: today0 }, t0), false);
assert.strictEqual(vip.shouldWarnExpiry({ until: t0 + 2 * DAY, warnDay: yest0 }, t0), true);

assert.deepStrictEqual(vip.cleanState(null), { until: 0, grantDay: "", warnDay: "" });
assert.deepStrictEqual(
  vip.cleanState({ until: -5, grantDay: "20250229", warnDay: "20261204" }),
  { until: 0, grantDay: "", warnDay: "20261204" }
);

console.log("ok");
