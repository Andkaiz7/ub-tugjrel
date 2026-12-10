const assert = require("assert");
const core = require("../ugiin-helhee/core.js");

assert.deepStrictEqual(Object.keys(core).sort(), [
  "HINT_GIFT", "LETTERS", "LIVES", "SHOP_ITEMS", "SKIP", "SUDDEN_AT", "SUDDEN_MS", "TURN_MS",
  "check", "indexWords", "norm", "openLetter", "pick", "points", "reduce", "reqLetter", "rng",
  "seedOf", "shopClean", "shopEmpty", "shopGrant", "shopUse", "turnMs"
]);

assert.strictEqual(core.LETTERS.length, 35);
assert.strictEqual(new Set(core.LETTERS).size, 35);
assert.ok(core.LETTERS.indexOf("ө") >= 0 && core.LETTERS.indexOf("ү") >= 0);
assert.ok(core.LETTERS.every(function (l) { return l.length === 1 && l === l.toLowerCase(); }));
assert.strictEqual(core.SKIP, "ьъыщй");
assert.strictEqual(core.TURN_MS, 15000);
assert.strictEqual(core.SUDDEN_MS, 10000);
assert.strictEqual(core.SUDDEN_AT, 40);
assert.strictEqual(core.LIVES, 3);
assert.strictEqual(core.HINT_GIFT, 3);
assert.deepStrictEqual(core.SHOP_ITEMS, ["hint", "heart"]);

const s1 = core.seedOf("room-alpha");
assert.strictEqual(typeof s1, "number");
assert.ok(s1 >= 0 && s1 <= 0xffffffff);
assert.notStrictEqual(s1, core.seedOf("room-beta"));
assert.strictEqual(s1, core.seedOf("room-alpha"));
const ra = core.rng(5);
const rb = core.rng(5);
for (let i = 0; i < 5; i++) {
  const x = ra();
  assert.strictEqual(x, rb());
  assert.ok(x >= 0 && x < 1);
}

assert.strictEqual(core.norm("  Агаар "), "агаар");
assert.strictEqual(core.norm("А г\tаа\nр"), "агаар");
assert.strictEqual(core.norm("ӨВӨӨ"), "өвөө");
assert.strictEqual(core.norm(null), "");
assert.strictEqual(core.norm(undefined), "");

const idx = core.indexWords("тагтаа\r\nагаар\n\n  радио \nагаар\n");
assert.deepStrictEqual(idx.set, { тагтаа: 1, агаар: 1, радио: 1 });
assert.deepStrictEqual(idx.by, { т: ["тагтаа"], а: ["агаар"], р: ["радио"] });
assert.deepStrictEqual(core.indexWords(""), { set: {}, by: {} });

assert.strictEqual(core.reqLetter("цай"), "а");
assert.strictEqual(core.reqLetter("морь"), "р");
assert.strictEqual(core.reqLetter("тагтаа"), "а");
assert.strictEqual(core.reqLetter("далай"), "а");
assert.strictEqual(core.reqLetter("сургууль"), "л");
assert.strictEqual(core.reqLetter("ээж"), "ж");
assert.strictEqual(core.reqLetter("амьй"), "м");
assert.strictEqual(core.reqLetter("ьъыщй"), "");
assert.strictEqual(core.reqLetter(""), "");

const chk = core.indexWords("агаар\nагаа\nарав\nрадио");
assert.strictEqual(core.check(chk, {}, "а", "агаар"), "ok");
assert.strictEqual(core.check(chk, {}, "а", "а"), "short");
assert.strictEqual(core.check(chk, {}, "а", ""), "short");
assert.strictEqual(core.check(chk, {}, "а", "радио"), "letter");
assert.strictEqual(core.check(chk, { агаар: 1 }, "а", "агаар"), "used");
assert.strictEqual(core.check(chk, {}, "а", "аглаа"), "dict");
assert.strictEqual(core.check(chk, {}, "р", "а"), "short");
assert.strictEqual(core.check(chk, { а: 1 }, "р", "а"), "short");
assert.strictEqual(core.check(chk, { радио: 1 }, "а", "радио"), "letter");
assert.strictEqual(core.check(chk, { аглаа: 1 }, "а", "аглаа"), "used");
assert.strictEqual(core.check(chk, {}, "а", "constructor"), "letter");
assert.strictEqual(core.check(chk, {}, "c", "constructor"), "dict");
assert.strictEqual(core.check(chk, {}, "ц", "цц"), "dict");

assert.strictEqual(core.turnMs(0), 15000);
assert.strictEqual(core.turnMs(1), 15000);
assert.strictEqual(core.turnMs(39), 15000);
assert.strictEqual(core.turnMs(40), 10000);
assert.strictEqual(core.turnMs(99), 10000);

assert.strictEqual(core.points(7400, false), 17);
assert.strictEqual(core.points(9000, true), 5);
assert.strictEqual(core.points(0, false), 10);
assert.strictEqual(core.points(-300, false), 10);
assert.strictEqual(core.points(14999, false), 24);
assert.strictEqual(core.points(15000, false), 25);

const pd = core.indexWords("аа\nаб\nав\nба");
assert.strictEqual(core.pick(pd, { аа: 1, аб: 1, ав: 1 }, "а", core.rng(1)), null);
assert.strictEqual(core.pick(pd, { аа: 1, аб: 1 }, "а", core.rng(1)), "ав");
assert.strictEqual(core.pick(pd, {}, "я", core.rng(1)), null);
assert.strictEqual(core.pick(pd, {}, "", core.rng(1)), null);
assert.strictEqual(core.pick(core.indexWords(""), {}, "а", core.rng(1)), null);
const seen = {};
for (let seed = 1; seed <= 60; seed++) {
  const w = core.pick(pd, { аб: 1 }, "а", core.rng(seed));
  assert.ok(w === "аа" || w === "ав");
  assert.strictEqual(w, core.pick(pd, { аб: 1 }, "а", core.rng(seed)));
  seen[w] = 1;
}
assert.deepStrictEqual(Object.keys(seen).sort(), ["аа", "ав"]);

const ol = [];
for (let i = 0; i < 25; i++) ol.push("а" + core.LETTERS[i]);
for (let i = 0; i < 19; i++) ol.push("б" + core.LETTERS[i]);
for (let i = 0; i < 20; i++) ol.push("в" + core.LETTERS[i]);
const od = core.indexWords(ol.join("\n"));
const openSeen = {};
for (let seed = 1; seed <= 80; seed++) {
  const l = core.openLetter(od, core.rng(seed));
  assert.ok(l === "а" || l === "в", "letter with fewer than 20 words must not open");
  assert.strictEqual(l, core.openLetter(od, core.rng(seed)));
  openSeen[l] = 1;
}
assert.deepStrictEqual(Object.keys(openSeen).sort(), ["а", "в"]);
assert.strictEqual(core.openLetter(core.indexWords("аа\nаб"), core.rng(1)), "");

const emptyShop = core.shopEmpty();
assert.deepStrictEqual(emptyShop, { inv: { hint: 0, heart: 0 }, pend: [], done: [] });
const cleaned = core.shopClean({
  inv: { hint: 120, heart: -5, extra: 2.8, bogus: 9 },
  pend: [
    { tok: "rt-1", item: "hint", qty: 3 },
    { tok: "rt-1", item: "hint", qty: 3 },
    { tok: "", item: "hint", qty: 1 },
    { tok: "rt-2", item: "bogus", qty: 1 },
    { tok: "rt-3", item: "x2", qty: 0 },
    { tok: "rt-4", item: "heart", qty: 0 },
    null,
    42
  ],
  done: ["t1", 123, "", "t1", "t2"]
});
assert.deepStrictEqual(cleaned.inv, { hint: 99, heart: 0 });
assert.deepStrictEqual(cleaned.pend, [{ tok: "rt-1", item: "hint", qty: 3 }]);
assert.deepStrictEqual(cleaned.done, ["t1", "t2"]);
assert.deepStrictEqual(core.shopClean(null), emptyShop);
assert.deepStrictEqual(core.shopClean({ inv: { hint: 2.8, heart: "3" } }).inv, { hint: 2, heart: 0 });

const manyDone = [];
for (let k = 0; k < 60; k++) manyDone.push("tok-" + k);
const cappedDone = core.shopClean({ done: manyDone });
assert.strictEqual(cappedDone.done.length, 50);
assert.strictEqual(cappedDone.done[0], "tok-10");
assert.strictEqual(cappedDone.done[49], "tok-59");

const sWithPend = {
  inv: { hint: 0, heart: 0 },
  pend: [{ tok: "rt-a", item: "hint", qty: 3 }, { tok: "rt-b", item: "heart", qty: 1 }],
  done: []
};
const g1 = core.shopGrant(sWithPend, "rt-a", "hint", 3);
assert.strictEqual(sWithPend.inv.hint, 0);
assert.strictEqual(g1.inv.hint, 3);
assert.deepStrictEqual(g1.pend, [{ tok: "rt-b", item: "heart", qty: 1 }]);
assert.deepStrictEqual(g1.done, ["rt-a"]);
const gDup = core.shopGrant(g1, "rt-a", "hint", 3);
assert.strictEqual(gDup.inv.hint, 3);
assert.deepStrictEqual(gDup.done, ["rt-a"]);
assert.strictEqual(core.shopGrant(g1, "rt-x", "unknown", 1).inv.hint, 3);
assert.deepStrictEqual(core.shopGrant(g1, "rt-x", "unknown", 1).done, ["rt-a"]);
assert.deepStrictEqual(core.shopGrant(g1, "", "hint", 1).done, ["rt-a"]);
assert.strictEqual(core.shopGrant(g1, "rt-y", "hint", 0).inv.hint, 3);
let gCap = core.shopClean({ inv: { hint: 98 } });
gCap = core.shopGrant(gCap, "rt-cap", "hint", 5);
assert.strictEqual(gCap.inv.hint, 99);
let gMany = core.shopClean({ done: manyDone.slice(0, 50) });
gMany = core.shopGrant(gMany, "rt-new", "heart", 1);
assert.strictEqual(gMany.done.length, 50);
assert.strictEqual(gMany.done[49], "rt-new");
assert.strictEqual(gMany.inv.heart, 1);

const u1 = core.shopUse(g1, "hint");
assert.strictEqual(g1.inv.hint, 3);
assert.strictEqual(u1.inv.hint, 2);
assert.strictEqual(core.shopUse(u1, "heart"), null);
assert.strictEqual(core.shopUse(u1, "unknown"), null);
assert.strictEqual(core.shopUse(core.shopEmpty(), "hint"), null);

function dicts() {
  const botWords = core.LETTERS.map(function (l) { return "а" + l + "а"; });
  const extra = ["агаар", "радио", "орой", "орон", "нар", "рамаа", "цай", "аймаг", "морь"];
  return {
    bot: core.indexWords(botWords.join("\n")),
    full: core.indexWords(botWords.concat(extra).join("\n"))
  };
}

const D = dicts();
const full = D.full;
const bot = D.bot;
const P0 = "p0";
const P1 = "p1";
const T0 = 1000000;
const SEED = 42;

function startAct(first, seed, at) {
  return { type: "start", by: P0, at: at === undefined ? T0 : at, data: { seats: [P0, P1], first: first, seed: seed } };
}
function wordAct(by, w, at) {
  return { type: "word", by: by, at: at, data: { w: w } };
}
function timeoutAct(by, seat, at) {
  return { type: "timeout", by: by, at: at, data: { seat: seat } };
}
function snap(s) {
  return JSON.stringify(s);
}
function run(f, b, actions) {
  let s = null;
  for (let i = 0; i < actions.length; i++) s = core.reduce(f, b, s, actions[i]);
  return s;
}

const st0 = core.reduce(full, bot, null, startAct(0, SEED));
const rr = core.rng(SEED);
const openL = core.openLetter(bot, rr);
const openW = core.pick(bot, {}, openL, rr);
assert.strictEqual(st0.phase, "play");
assert.deepStrictEqual(st0.seats, [P0, P1]);
assert.deepStrictEqual(st0.lives, { p0: 3, p1: 3 });
assert.deepStrictEqual(st0.words, { p0: 0, p1: 0 });
assert.deepStrictEqual(st0.chain, [{ w: openW, by: null }]);
assert.deepStrictEqual(st0.used, { [openW]: 1 });
assert.strictEqual(st0.letter, core.reqLetter(openW));
assert.strictEqual(st0.turn, 0);
assert.strictEqual(st0.deadline, T0 + 15000);
assert.strictEqual(st0.seed, SEED);
assert.strictEqual(st0.winner, null);
assert.strictEqual(st0.forfeit, false);
assert.strictEqual(st0.letter, "а");
assert.strictEqual(core.reduce(full, bot, null, startAct(1, SEED)).turn, 1);
assert.deepStrictEqual(core.reduce(full, bot, null, startAct(0, SEED)), st0);
const openings = {};
for (let seed = 1; seed <= 40; seed++) openings[core.reduce(full, bot, null, startAct(0, seed)).chain[0].w] = 1;
assert.ok(Object.keys(openings).length > 5);

assert.strictEqual(core.reduce(full, bot, st0, startAct(1, 7)), st0);
const lobby = { phase: "hall" };
assert.strictEqual(core.reduce(full, bot, lobby, startAct(0, SEED)).phase, "play");
[
  { seats: [P0], first: 0, seed: 1 },
  { seats: [P0, P0], first: 0, seed: 1 },
  { seats: [P0, ""], first: 0, seed: 1 },
  { seats: [P0, 5], first: 0, seed: 1 },
  { seats: "p0p1", first: 0, seed: 1 },
  { seats: [P0, P1], first: 2, seed: 1 },
  { seats: [P0, P1], first: "0", seed: 1 },
  { seats: [P0, P1], first: 0, seed: NaN },
  { seats: [P0, P1], first: 0 },
  null
].forEach(function (data) {
  assert.strictEqual(core.reduce(full, bot, lobby, { type: "start", by: P0, at: T0, data: data }), lobby);
});
assert.strictEqual(core.reduce(full, bot, lobby, { type: "start", by: P0, at: "x", data: { seats: [P0, P1], first: 0, seed: 1 } }), lobby);
assert.strictEqual(core.reduce(core.indexWords(""), core.indexWords(""), lobby, startAct(0, 1)), lobby);

const before0 = snap(st0);
const st1 = core.reduce(full, bot, st0, wordAct(P0, "  Агаар ", T0 + 3000));
assert.notStrictEqual(st1, st0);
assert.strictEqual(snap(st0), before0);
assert.strictEqual(st1.chain.length, 2);
assert.deepStrictEqual(st1.chain[1], { w: "агаар", by: P0 });
assert.strictEqual(st1.used["агаар"], 1);
assert.deepStrictEqual(st1.words, { p0: 1, p1: 0 });
assert.strictEqual(st1.letter, "р");
assert.strictEqual(st1.turn, 1);
assert.strictEqual(st1.deadline, T0 + 3000 + 15000);
assert.deepStrictEqual(st1.lives, { p0: 3, p1: 3 });
assert.strictEqual(st1.phase, "play");

assert.strictEqual(core.reduce(full, bot, st1, wordAct(P0, "радио", T0 + 4000)), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct(P0, "агаар", T0 + 4000)), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct("p9", "радио", T0 + 4000)), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct(P1, "агаа", T0 + 4000)), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct(P1, "рзщ", T0 + 4000)), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct(P1, "р", T0 + 4000)), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct(P1, "", T0 + 4000)), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct(P1, 12, T0 + 4000)), st1);
assert.strictEqual(core.reduce(full, bot, st1, { type: "word", by: P1, at: T0 + 4000 }), st1);
assert.strictEqual(core.reduce(full, bot, st1, { type: "word", by: P1, at: T0 + 4000, data: null }), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct(P1, "радио", "soon")), st1);
assert.strictEqual(core.reduce(full, bot, st1, wordAct(P1, "радио", NaN)), st1);
assert.strictEqual(core.reduce(full, bot, st1, { type: "bogus", by: P1, at: T0 }), st1);
assert.strictEqual(core.reduce(full, bot, st1, null), st1);
assert.strictEqual(core.reduce(full, bot, st1, undefined), st1);
assert.strictEqual(core.reduce(full, bot, st1, {}), st1);
assert.strictEqual(core.reduce(full, bot, null, wordAct(P0, "агаар", T0)), null);
assert.strictEqual(core.reduce(full, bot, lobby, wordAct(P0, "агаар", T0)), lobby);
assert.strictEqual(core.reduce(full, bot, lobby, timeoutAct(P0, 0, T0 + 99999)), lobby);

const st2 = core.reduce(full, bot, st1, wordAct(P1, "радио", T0 + 5000));
assert.strictEqual(st2.letter, "о");
assert.strictEqual(st2.turn, 0);
assert.deepStrictEqual(st2.words, { p0: 1, p1: 1 });
assert.strictEqual(st2.deadline, T0 + 5000 + 15000);

const st3 = core.reduce(full, bot, st2, wordAct(P0, "орой", T0 + 6000));
assert.strictEqual(st3.letter, "о");
assert.strictEqual(st3.turn, 1);
assert.strictEqual(st3.chain.length, 4);

assert.strictEqual(core.reduce(full, bot, st3, wordAct(P1, "орой", T0 + 7000)), st3);
assert.strictEqual(core.reduce(full, bot, st3, wordAct(P0, "орой", T0 + 7000)), st3);
assert.strictEqual(core.reduce(full, bot, st3, wordAct(P0, "орон", T0 + 7000)), st3);
assert.strictEqual(core.reduce(full, bot, st2, wordAct(P0, "орой", T0 + 6000)).letter, "о");
assert.strictEqual(core.reduce(full, bot, st3, wordAct(P1, "  ОРОЙ", T0 + 7000)), st3);

const tEarly = st3.deadline - 501;
assert.strictEqual(core.reduce(full, bot, st3, timeoutAct(P1, 1, tEarly)), st3);
assert.strictEqual(core.reduce(full, bot, st3, timeoutAct(P0, 1, T0)), st3);
assert.strictEqual(core.reduce(full, bot, st3, timeoutAct(P0, 0, st3.deadline + 5000)), st3);
assert.strictEqual(core.reduce(full, bot, st3, timeoutAct(P1, 2, st3.deadline)), st3);
assert.strictEqual(core.reduce(full, bot, st3, timeoutAct(P1, "1", st3.deadline)), st3);
assert.strictEqual(core.reduce(full, bot, st3, { type: "timeout", by: P1, at: st3.deadline }), st3);
assert.strictEqual(core.reduce(full, bot, st3, timeoutAct(P1, 1, undefined)), st3);

const before3 = snap(st3);
const stT = core.reduce(full, bot, st3, timeoutAct(P1, 1, st3.deadline - 500));
assert.notStrictEqual(stT, st3);
assert.strictEqual(snap(st3), before3);
assert.deepStrictEqual(stT.lives, { p0: 3, p1: 2 });
assert.deepStrictEqual(stT.words, st3.words);
assert.strictEqual(stT.turn, 0);
assert.strictEqual(stT.phase, "play");
assert.strictEqual(stT.chain.length, 5);
const rt = core.rng(SEED + st3.chain.length);
const tl = core.openLetter(bot, rt);
const tw = core.pick(bot, st3.used, tl, rt);
assert.deepStrictEqual(stT.chain[4], { w: tw, by: null });
assert.strictEqual(stT.used[tw], 1);
assert.strictEqual(stT.letter, core.reqLetter(tw));
assert.strictEqual(stT.deadline, st3.deadline - 500 + 15000);
assert.strictEqual(core.reduce(full, bot, stT, timeoutAct(P1, 1, st3.deadline + 20000)), stT);
assert.strictEqual(core.reduce(full, bot, stT, timeoutAct(P0, 1, st3.deadline + 20000)), stT);
assert.strictEqual(core.reduce(full, bot, stT, wordAct(P1, "орон", st3.deadline)), stT);

const proxied = core.reduce(full, bot, st3, timeoutAct(P0, 1, st3.deadline + 10000));
assert.deepStrictEqual(proxied.lives, { p0: 3, p1: 2 });
assert.strictEqual(proxied.turn, 0);

function drive(first, loserSeat) {
  let s = core.reduce(full, bot, null, startAct(first, 99));
  let guard = 0;
  while (s.phase === "play") {
    assert.ok(guard++ < 30);
    if (s.turn === loserSeat) {
      s = core.reduce(full, bot, s, timeoutAct(s.seats[1 - s.turn], s.turn, s.deadline));
    } else {
      const w = core.pick(full, s.used, s.letter, core.rng(guard));
      assert.ok(w);
      const next = core.reduce(full, bot, s, wordAct(s.seats[s.turn], w, s.deadline - 4000));
      assert.notStrictEqual(next, s);
      s = next;
    }
  }
  return s;
}

const endA = drive(0, 0);
assert.strictEqual(endA.phase, "end");
assert.strictEqual(endA.winner, P1);
assert.strictEqual(endA.lives.p0, 0);
assert.strictEqual(endA.lives.p1, 3);
assert.strictEqual(endA.forfeit, false);
assert.strictEqual(endA.words.p1, 2);
assert.strictEqual(endA.words.p0, 0);
const endB = drive(1, 1);
assert.strictEqual(endB.phase, "end");
assert.strictEqual(endB.winner, P0);
assert.strictEqual(endB.lives.p1, 0);
assert.strictEqual(endB.lives.p0, 3);
const endC = drive(1, 0);
assert.strictEqual(endC.winner, P1);
assert.strictEqual(endC.lives.p0, 0);
const endD = drive(0, 1);
assert.strictEqual(endD.winner, P0);

assert.strictEqual(core.reduce(full, bot, endA, wordAct(P1, "агаар", endA.deadline)), endA);
assert.strictEqual(core.reduce(full, bot, endA, timeoutAct(P1, endA.turn, endA.deadline + 99999)), endA);
assert.strictEqual(core.reduce(full, bot, endA, { type: "leave", by: P1, at: T0, data: { id: P1 } }), endA);
const rematch = core.reduce(full, bot, endA, startAct(1, 123, T0 + 500000));
assert.strictEqual(rematch.phase, "play");
assert.strictEqual(rematch.turn, 1);
assert.strictEqual(rematch.winner, null);
assert.strictEqual(rematch.forfeit, false);
assert.deepStrictEqual(rematch.lives, { p0: 3, p1: 3 });
assert.deepStrictEqual(rematch.words, { p0: 0, p1: 0 });
assert.strictEqual(rematch.chain.length, 1);
assert.strictEqual(rematch.deadline, T0 + 500000 + 15000);

const lv = core.reduce(full, bot, st3, { type: "leave", by: P1, at: T0 + 9000, data: { id: P1 } });
assert.strictEqual(lv.phase, "end");
assert.strictEqual(lv.winner, P0);
assert.strictEqual(lv.forfeit, true);
assert.deepStrictEqual(lv.lives, st3.lives);
assert.strictEqual(snap(st3), before3);
const lv0 = core.reduce(full, bot, st3, { type: "leave", by: P0, at: T0 + 9000, data: { id: P0 } });
assert.strictEqual(lv0.winner, P1);
assert.strictEqual(lv0.forfeit, true);
assert.strictEqual(core.reduce(full, bot, st3, { type: "leave", by: "p9", at: T0, data: { id: "p9" } }), st3);
assert.strictEqual(core.reduce(full, bot, st3, { type: "leave", by: P1, at: T0 }), st3);
assert.strictEqual(core.reduce(full, bot, lobby, { type: "leave", by: P1, at: T0, data: { id: P1 } }), lobby);
assert.strictEqual(core.reduce(full, bot, lv, { type: "leave", by: P0, at: T0, data: { id: P0 } }), lv);
assert.strictEqual(core.reduce(full, bot, lv, wordAct(P0, "орон", T0)), lv);

const filler = [];
for (let i = 0; i < 39; i++) filler.push({ w: "ф" + i, by: null });
const near = JSON.parse(snap(st0));
near.chain = filler;
near.letter = "а";
near.turn = 0;
const sd = core.reduce(full, bot, near, wordAct(P0, "агаар", T0 + 100));
assert.strictEqual(sd.chain.length, 40);
assert.strictEqual(sd.deadline, T0 + 100 + 10000);
const nearer = JSON.parse(snap(near));
nearer.chain = filler.slice(0, 37);
const nd = core.reduce(full, bot, nearer, wordAct(P0, "агаар", T0 + 100));
assert.strictEqual(nd.chain.length, 38);
assert.strictEqual(nd.deadline, T0 + 100 + 15000);
const nd2 = JSON.parse(snap(near));
nd2.chain = filler.concat([{ w: "ф39", by: null }]);
nd2.turn = 1;
nd2.deadline = T0;
const sdT = core.reduce(full, bot, nd2, timeoutAct(P0, 1, T0));
assert.strictEqual(sdT.chain.length, 41);
assert.strictEqual(sdT.deadline, T0 + 10000);

const actions = [
  startAct(0, SEED),
  wordAct(P1, "агаар", T0 + 100),
  wordAct(P0, "  Агаар ", T0 + 3000),
  wordAct(P0, "агаар", T0 + 3100),
  wordAct(P1, "агаар", T0 + 3200),
  timeoutAct(P0, 1, T0 + 3300),
  wordAct(P1, "радио", T0 + 5000),
  timeoutAct(P0, 0, T0 + 5001),
  wordAct(P0, "орой", T0 + 6000),
  wordAct(P1, "орой", T0 + 6001),
  wordAct(P1, "цай", T0 + 6002),
  timeoutAct(P1, 1, T0 + 6003),
  timeoutAct(P0, 1, T0 + 6000 + 15000),
  timeoutAct(P0, 1, T0 + 6000 + 15000),
  wordAct(P0, "агаар", T0 + 22000),
  wordAct(P0, "аймаг", T0 + 22001),
  wordAct(P1, "орон", T0 + 22002),
  { type: "leave", by: "zz", at: T0, data: { id: "zz" } },
  { type: "nope", by: P0, at: T0 }
];
const origDateNow = Date.now;
const origRandom = Math.random;
let runA;
let runB;
try {
  Date.now = function () { throw new Error("reduce read the clock"); };
  Math.random = function () { throw new Error("reduce used Math.random"); };
  const Da = dicts();
  const Db = dicts();
  runA = run(Da.full, Da.bot, actions);
  runB = run(Db.full, Db.bot, actions);
} finally {
  Date.now = origDateNow;
  Math.random = origRandom;
}
assert.deepStrictEqual(runA, runB);
assert.strictEqual(snap(runA), snap(runB));
assert.strictEqual(runA.phase, "play");
assert.deepStrictEqual(runA.lives, { p0: 3, p1: 2 });
assert.deepStrictEqual(runA.words, { p0: 3, p1: 1 });
assert.strictEqual(runA.letter, "г");
assert.strictEqual(runA.turn, 1);

const mid = run(full, bot, actions.slice(0, 4));
let applied = mid;
for (let i = 4; i < actions.length; i++) {
  const prev = applied;
  applied = core.reduce(full, bot, applied, actions[i]);
  if (applied === prev) continue;
  assert.notStrictEqual(snap(applied), snap(prev));
}
assert.deepStrictEqual(applied, runA);

assert.strictEqual(core.reduce(full, bot, runA, actions[2]), runA);
assert.strictEqual(core.reduce(full, bot, runA, actions[12]), runA);
assert.strictEqual(core.reduce(full, bot, runA, actions[13]), runA);

console.log("ok");
