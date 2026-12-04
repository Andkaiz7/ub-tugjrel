const assert = require('assert');
const T = require('../ugee-buu-mart/blitz.js');

assert.strictEqual(T.DURATION_MS, 60000);
assert.strictEqual(T.BONUS_MS, 2000);
assert.strictEqual(T.URGENT_SEC, 10);

let s = T.create(1000);
assert.strictEqual(T.elapsed(s, 1000), 0);
assert.strictEqual(T.remaining(s, 1000), 60000);
assert.strictEqual(T.seconds(T.remaining(s, 1000)), 60);
assert.strictEqual(T.progress(60000, 60000), 1);

assert.strictEqual(T.elapsed(s, 11000), 10000);
assert.strictEqual(T.remaining(s, 11000), 50000);
assert.strictEqual(T.seconds(50000), 50);
assert.strictEqual(T.seconds(49999), 50);
assert.strictEqual(T.seconds(49001), 50);
assert.strictEqual(T.seconds(49000), 49);
assert.strictEqual(T.seconds(1), 1);
assert.strictEqual(T.seconds(0), 0);

s = T.pause(s, 11000);
assert.strictEqual(T.pause(s, 12000), s);
assert.strictEqual(T.remaining(s, 11000), 50000);
assert.strictEqual(T.remaining(s, 30000), 50000);
assert.strictEqual(T.elapsed(s, 99999), 10000);

s = T.resume(s, 26000);
assert.strictEqual(T.resume(s, 27000), s);
assert.strictEqual(T.elapsed(s, 26000), 10000);
assert.strictEqual(T.remaining(s, 26000), 50000);
assert.strictEqual(T.elapsed(s, 36000), 20000);
assert.strictEqual(T.remaining(s, 36000), 40000);

s = T.bonus(s, T.BONUS_MS, 36000);
assert.strictEqual(T.remaining(s, 36000), 42000);
assert.strictEqual(T.seconds(T.remaining(s, 36000)), 42);

s = T.pause(s, 40000);
assert.strictEqual(T.remaining(s, 40000), 38000);
s = T.bonus(s, T.BONUS_MS, 45000);
assert.strictEqual(T.remaining(s, 50000), 40000);
s = T.resume(s, 50000);
assert.strictEqual(T.remaining(s, 50000), 40000);
assert.strictEqual(T.remaining(s, 89999), 1);
assert.strictEqual(T.remaining(s, 90000), 0);
assert.strictEqual(T.remaining(s, 95000), 0);

const expired = T.bonus(s, T.BONUS_MS, 90000);
assert.strictEqual(expired, s);
assert.strictEqual(T.remaining(expired, 90000), 0);

const early = T.bonus(T.create(0, 60000), 2000, 500);
assert.strictEqual(T.remaining(early, 500), 61500);
assert.strictEqual(T.progress(61500, 60000), 1);
assert.strictEqual(T.progress(30000, 60000), 0.5);
assert.strictEqual(T.progress(-100, 60000), 0);

assert.strictEqual(T.shouldTick(11, 12), false);
assert.strictEqual(T.shouldTick(10, 11), true);
assert.strictEqual(T.shouldTick(10, 10), false);
assert.strictEqual(T.shouldTick(9, 10), true);
assert.strictEqual(T.shouldTick(10, 8), false);
assert.strictEqual(T.shouldTick(1, 2), true);
assert.strictEqual(T.shouldTick(0, 1), false);

console.log('blitz ok');
