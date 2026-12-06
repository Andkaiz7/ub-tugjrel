const assert = require("assert");
const core = require("../ugee-buu-mart/core.js");
const rev = require("../ugee-buu-mart/review.js");

assert.strictEqual(rev.MAX_PERSIST, 30);

assert.deepStrictEqual(rev.cleanList(null), []);
assert.deepStrictEqual(rev.cleanList("bad"), []);
assert.deepStrictEqual(
  rev.cleanList([
    null,
    { id: "", gid: "g1" },
    { id: "q1", gid: "" },
    { id: "q1", gid: "g1" },
    { id: "q2", gid: "g2" },
    { id: "q1", gid: "g9" }
  ]),
  [
    { id: "q1", gid: "g1" },
    { id: "q2", gid: "g2" }
  ]
);

const big = [];
for (let i = 0; i < 40; i++) big.push({ id: "id" + i, gid: "g" + i });
assert.strictEqual(rev.cleanList(big).length, 30);
assert.strictEqual(rev.cleanList(big)[0].id, "id0");
assert.strictEqual(rev.cleanList(big)[29].id, "id29");

const qOrig = {
  id: "ex1",
  gid: "",
  song: "Song A",
  prev: "Prev line",
  shown: ["a", "b"],
  answer: ["c"],
  tiles: ["c", "d", "e"]
};
const qCopy = rev.cloneQuestion(qOrig, "g_fb");
assert.deepStrictEqual(qCopy, {
  id: "ex1",
  gid: "g_fb",
  song: "Song A",
  prev: "Prev line",
  shown: ["a", "b"],
  answer: ["c"],
  tiles: ["c", "d", "e"]
});
qCopy.shown.push("x");
qCopy.answer.push("y");
qCopy.tiles.push("z");
assert.strictEqual(qOrig.shown.length, 2);
assert.strictEqual(qOrig.answer.length, 1);
assert.strictEqual(qOrig.tiles.length, 3);
assert.strictEqual(rev.cloneQuestion(null, "g1"), null);
assert.strictEqual(rev.cloneQuestion({ id: "" }, "g1"), null);

let list = [];
list = rev.recordMiss(list, { id: "a", gid: "g1" });
list = rev.recordMiss(list, { id: "b", gid: "g2" });
list = rev.recordMiss(list, { id: "a", gid: "g1" });
assert.deepStrictEqual(list, [
  { id: "a", gid: "g1" },
  { id: "b", gid: "g2" }
]);

let capped = [];
for (let i = 0; i < 35; i++) capped = rev.recordMiss(capped, { id: "m" + i, gid: "g1" });
assert.strictEqual(capped.length, 30);
assert.strictEqual(capped[0].id, "m34");
assert.strictEqual(capped[29].id, "m5");

const rem1 = rev.removeSolved(list, "a");
assert.strictEqual(rem1.removed, true);
assert.deepStrictEqual(rem1.list, [{ id: "b", gid: "g2" }]);
assert.strictEqual(list.length, 2);

const rem2 = rev.removeSolved(list, "missing");
assert.strictEqual(rem2.removed, false);
assert.deepStrictEqual(rem2.list, list);

const g1 = { id: "g1", name: "G1", songs: [{ t: "S1", x: [["id1", "p", "a b c"], ["id2", "p", "d e f"]] }] };
const g2 = { id: "g2", name: "G2", songs: [{ t: "S2", x: [["id3", "p", "x y z"]] }] };
const g3 = { id: "g3", name: "G3", songs: [{ t: "S3", x: [["id4", "p", "1 2 3"]] }] };
const map = { g1: g1, g2: g2, g3: g3 };
function fakeGroupById(id) {
  if (map[id]) return map[id];
  if (id.indexOf("+") >= 0) return core.mix(id.split("+").map(function (k) { return map[k]; }).filter(Boolean));
  return null;
}

const singleGrp = rev.buildGroupForItems([{ id: "id1", gid: "g1" }], "g1", fakeGroupById, core.mix);
assert.strictEqual(singleGrp.id, "g1");

const mixRoundGrp = rev.buildGroupForItems(
  [{ id: "id1", gid: "g1" }, { id: "id3", gid: "g2" }],
  "g1+g2",
  fakeGroupById,
  core.mix
);
assert.strictEqual(mixRoundGrp.id, "g1+g2");
assert.strictEqual(rev.groupHasIds(mixRoundGrp, ["id1", "id3"]), true);

const crossRoundGrp = rev.buildGroupForItems(
  [{ id: "id1", gid: "g1" }, { id: "id3", gid: "g2" }],
  "g3",
  fakeGroupById,
  core.mix
);
assert.strictEqual(crossRoundGrp.id, "g1+g2");
assert.strictEqual(rev.groupHasIds(crossRoundGrp, ["id1", "id3"]), true);

console.log("ok");
