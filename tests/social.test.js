const assert = require('assert');
const S = require('../ugee-buu-mart/social.js');

assert.strictEqual(typeof S.encodeB64Url, 'function');
assert.strictEqual(typeof S.decodeB64Url, 'function');
assert.strictEqual(typeof S.encodePath, 'function');
assert.strictEqual(typeof S.parsePath, 'function');
assert.strictEqual(typeof S.compareScore, 'function');

const samples = [
  '',
  'a',
  'ab',
  'abc',
  'Үгээ бүү март',
  'Бат 🎤🔥',
  JSON.stringify({ g: '2ca00e15', i: ['e802668a68'], s: 1234, u: 'u1', nm: 'Бат-Эрдэнэ' })
];

for (const s of samples) {
  const enc = S.encodeB64Url(s);
  assert.strictEqual(/^[A-Za-z0-9_-]*$/.test(enc), true);
  assert.strictEqual(enc.indexOf('='), -1);
  if (s.length > 0) {
    assert.strictEqual(S.decodeB64Url(enc), s);
  }
}

assert.strictEqual(S.decodeB64Url(''), null);
assert.strictEqual(S.decodeB64Url('A'), null);
assert.strictEqual(S.decodeB64Url('abc+def'), null);
assert.strictEqual(S.decodeB64Url('abc/def'), null);
assert.strictEqual(S.decodeB64Url('abcd===='), null);
assert.strictEqual(S.decodeB64Url('__8'), null);

const validIds = [];
for (let k = 0; k < 35; k++) {
  validIds.push('id_' + String(k).padStart(7, '0'));
}

const longName = 'Ө'.repeat(50);
const path30 = S.encodePath({
  gid: '2ca00e15',
  ids: validIds,
  score: 1234,
  userId: 'u_test',
  name: '  ' + longName + '  '
});

assert.strictEqual(path30.startsWith('/c/'), true);
assert.strictEqual(path30.length < 1500, true);

const groups = { '2ca00e15': { id: '2ca00e15', name: 'Камертон' } };
const groupById = function (id) { return groups[id] || null; };

const parsed30 = S.parsePath(path30, groupById);
assert.ok(parsed30);
assert.strictEqual(parsed30.g, '2ca00e15');
assert.strictEqual(parsed30.i.length, 30);
assert.strictEqual(parsed30.s, 1234);
assert.strictEqual(parsed30.u, 'u_test');
assert.strictEqual(parsed30.nm.length, 40);
assert.strictEqual(parsed30.group.id, '2ca00e15');

const feedPath = S.encodePath({
  gid: '2ca00e15',
  ids: validIds,
  score: 1234,
  userId: 'u_test',
  name: 'Бат'
}, S.MAX_FEED_PATH + 1);
assert.strictEqual(feedPath.startsWith('/c/'), true);
assert.strictEqual(feedPath.length <= 512, true);
assert.ok(S.parsePath(feedPath, groupById));

const zeroScorePath = S.encodePath({
  gid: '2ca00e15',
  ids: ['a1'],
  score: 0,
  userId: '',
  name: ''
});
const parsedZero = S.parsePath(zeroScorePath, groupById);
assert.ok(parsedZero);
assert.strictEqual(parsedZero.s, 0);
assert.strictEqual(parsedZero.nm, '');

const maxScorePath = S.encodePath({
  gid: '2ca00e15',
  ids: ['a1'],
  score: 100000,
  userId: 'u1',
  name: 'А'.repeat(40)
});
assert.ok(S.parsePath(maxScorePath, groupById));

assert.strictEqual(S.parsePath('/x/' + path30.slice(3), groupById), null);
assert.strictEqual(S.parsePath(path30.slice(1), groupById), null);
assert.strictEqual(S.parsePath('/c/', groupById), null);
assert.strictEqual(S.parsePath(path30, function () { return null; }), null);

function makeRawPath(obj) {
  return '/c/' + S.encodeJson(obj);
}

assert.strictEqual(S.parsePath(makeRawPath(['not', 'obj']), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '', i: ['a'], s: 10, nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: [], s: 10, nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: validIds, s: 10, nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: [123], s: 10, nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: [''], s: 10, nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: ['a'], s: -1, nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: ['a'], s: 100001, nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: ['a'], s: 12.5, nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: ['a'], s: '100', nm: 'Бат' }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: ['a'], s: 10, nm: 42 }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: ['a'], s: 10, nm: 'А'.repeat(41) }), groupById), null);
assert.strictEqual(S.parsePath(makeRawPath({ g: '2ca00e15', i: ['a'], s: 10, nm: 'Бат', u: 123 }), groupById), null);

const hugeToken = '/c/' + 'A'.repeat(1500);
assert.strictEqual(S.parsePath(hugeToken, groupById), null);

assert.strictEqual(S.compareScore(1234, 980), 'win');
assert.strictEqual(S.compareScore(800, 980), 'lose');
assert.strictEqual(S.compareScore(980, 980), 'draw');

console.log('ok');
