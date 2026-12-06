const assert = require('assert');
const level = require('../ugee-buu-mart/level.js');

assert.strictEqual(level.xpForLevel(1), 100);
assert.strictEqual(level.xpForLevel(2), 150);
assert.strictEqual(level.xpForLevel(3), 200);
assert.strictEqual(level.xpForLevel(7), 400);
assert.strictEqual(level.xpForLevel(0), 100);
assert.strictEqual(level.xpForLevel(-5), 100);
assert.strictEqual(level.xpForLevel(NaN), 100);

assert.deepStrictEqual(level.levelInfo(0), { xp: 0, level: 1, into: 0, need: 100, progress: 0 });
assert.deepStrictEqual(level.levelInfo(99), { xp: 99, level: 1, into: 99, need: 100, progress: 0.99 });
assert.deepStrictEqual(level.levelInfo(100), { xp: 100, level: 2, into: 0, need: 150, progress: 0 });
assert.deepStrictEqual(level.levelInfo(249), { xp: 249, level: 2, into: 149, need: 150, progress: 149 / 150 });
assert.deepStrictEqual(level.levelInfo(250), { xp: 250, level: 3, into: 0, need: 200, progress: 0 });
assert.deepStrictEqual(level.levelInfo(1470), { xp: 1470, level: 7, into: 120, need: 400, progress: 120 / 400 });
assert.deepStrictEqual(level.levelInfo(-40), { xp: 0, level: 1, into: 0, need: 100, progress: 0 });
assert.deepStrictEqual(level.levelInfo(null), { xp: 0, level: 1, into: 0, need: 100, progress: 0 });

assert.strictEqual(level.roundXp({ lines: 2, lives: 3, max: 3, tag: '' }), 35);
assert.strictEqual(level.roundXp({ lines: 5, lives: 2, max: 3, tag: '' }), 35);
assert.strictEqual(level.roundXp({ lines: 10, lives: 3, max: 3, tag: '' }), 75);
assert.strictEqual(level.roundXp({ lines: 0, lives: 0, max: 3, tag: '' }), 10);
assert.strictEqual(level.roundXp({ lines: 4, lives: 4, max: 4, tag: 'blitz' }), 45);
assert.strictEqual(level.roundXp({ lines: 10, lives: 3, max: 3, tag: 'daily' }), 75);
assert.strictEqual(level.roundXp({ lines: 10, lives: 3, max: 3, tag: 'review' }), 37);
assert.strictEqual(level.roundXp({ lines: 4, lives: 2, max: 3, tag: 'review' }), 15);
assert.strictEqual(level.roundXp({ lines: 0, lives: 0, max: 3, tag: 'review' }), 5);
assert.strictEqual(level.roundXp(null), 0);

assert.deepStrictEqual(level.rewardsForLevel(1), { hint: 0, heart: 0, freeze: 0 });
assert.deepStrictEqual(level.rewardsForLevel(2), { hint: 1, heart: 0, freeze: 0 });
assert.deepStrictEqual(level.rewardsForLevel(4), { hint: 1, heart: 0, freeze: 0 });
assert.deepStrictEqual(level.rewardsForLevel(5), { hint: 1, heart: 1, freeze: 1 });
assert.deepStrictEqual(level.rewardsForLevel(10), { hint: 1, heart: 1, freeze: 1 });

assert.deepStrictEqual(level.rewardsForRange(1, 1), { hint: 0, heart: 0, freeze: 0 });
assert.deepStrictEqual(level.rewardsForRange(1, 2), { hint: 1, heart: 0, freeze: 0 });
assert.deepStrictEqual(level.rewardsForRange(4, 5), { hint: 1, heart: 1, freeze: 1 });
assert.deepStrictEqual(level.rewardsForRange(1, 5), { hint: 4, heart: 1, freeze: 1 });
assert.deepStrictEqual(level.rewardsForRange(3, 10), { hint: 7, heart: 2, freeze: 2 });

const ms1 = level.nextMilestones(1, 5);
assert.strictEqual(ms1.length, 5);
assert.strictEqual(ms1[0].level, 2);
assert.strictEqual(ms1[0].major, false);
assert.strictEqual(ms1[3].level, 5);
assert.strictEqual(ms1[3].major, true);
assert.deepStrictEqual(ms1[3].rewards, { hint: 1, heart: 1, freeze: 1 });
assert.strictEqual(ms1[4].level, 6);

assert.strictEqual(level.cleanLevel(1), 1);
assert.strictEqual(level.cleanLevel(999), 999);
assert.strictEqual(level.cleanLevel(0), 0);
assert.strictEqual(level.cleanLevel(-1), 0);
assert.strictEqual(level.cleanLevel(1000), 0);
assert.strictEqual(level.cleanLevel(12.5), 0);
assert.strictEqual(level.cleanLevel('12'), 0);
assert.strictEqual(level.cleanLevel(NaN), 0);
assert.strictEqual(level.cleanLevel(Infinity), 0);

assert.deepStrictEqual(level.cleanState(null), { xp: 0, rew: 1 });
assert.deepStrictEqual(level.cleanState({ xp: 90 }), { xp: 90, rew: 1 });
assert.deepStrictEqual(level.cleanState({ xp: 1470, rew: 7 }), { xp: 1470, rew: 7 });
assert.deepStrictEqual(level.cleanState({ xp: 1470 }), { xp: 1470, rew: 7 });
assert.deepStrictEqual(level.cleanState({ xp: -10, rew: 0 }), { xp: 0, rew: 1 });

const fl = level.cleanFriendLevels([
  { userId: 'u2', value: { l: 12 } },
  { userId: 'u3', value: { l: 1000 } },
  { userId: 'u4', value: { l: 0 } },
  { userId: 'u5', value: { l: '7' } },
  { userId: 'u6', value: { l: 999 } },
  { userId: '__proto__', value: { l: 5 } },
  { userId: '', value: { l: 5 } },
  null,
  { userId: 'u7', value: null }
]);
assert.strictEqual(fl.u2, 12);
assert.strictEqual(fl.u6, 999);
assert.strictEqual(fl.u3, undefined);
assert.strictEqual(fl.u4, undefined);
assert.strictEqual(fl.u5, undefined);
assert.strictEqual(Object.prototype.hasOwnProperty.call(fl, '__proto__'), false);

console.log('ok');
