(function (root) {
  "use strict";

  var LETTERS = "абвгдеёжзийклмноөпрстуүфхцчшщъыьэюя".split("");
  var SKIP = "ьъыщй";
  var TURN_MS = 15000;
  var SUDDEN_MS = 10000;
  var SUDDEN_AT = 40;
  var LIVES = 3;
  var HINT_GIFT = 3;
  var SHOP_ITEMS = ["hint", "heart"];
  var SHOP_CAP = 99;
  var SHOP_DONE_MAX = 50;
  var OPEN_MIN = 20;
  var TIMEOUT_SLACK = 500;
  var WS_RE = /\s+/g;
  var hasOwn = Object.prototype.hasOwnProperty;

  function has(o, k) {
    return hasOwn.call(o, k);
  }

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seedOf(str) {
    var s = String(str);
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function norm(s) {
    if (s == null) return "";
    return String(s).toLowerCase().replace(WS_RE, "");
  }

  function indexWords(text) {
    var set = {};
    var by = {};
    var lines = String(text == null ? "" : text).split("\n");
    for (var i = 0; i < lines.length; i++) {
      var w = lines[i].trim();
      if (!w || has(set, w)) continue;
      set[w] = 1;
      var l = w.charAt(0);
      if (!has(by, l)) by[l] = [];
      by[l].push(w);
    }
    return { set: set, by: by };
  }

  function reqLetter(word) {
    var w = String(word == null ? "" : word);
    for (var i = w.length - 1; i >= 0; i--) {
      if (SKIP.indexOf(w.charAt(i)) < 0) return w.charAt(i);
    }
    return "";
  }

  function check(dict, used, letter, word) {
    if (typeof word !== "string" || word.length < 2) return "short";
    if (word.charAt(0) !== letter) return "letter";
    if (has(used, word)) return "used";
    if (!has(dict.set, word)) return "dict";
    return "ok";
  }

  function turnMs(chainLen) {
    return chainLen >= SUDDEN_AT ? SUDDEN_MS : TURN_MS;
  }

  function points(msLeft, hinted) {
    if (hinted) return 5;
    var s = Math.floor(msLeft / 1000);
    return 10 + (s > 0 ? s : 0);
  }

  function pick(dict, used, letter, rnd) {
    if (!has(dict.by, letter)) return null;
    var list = dict.by[letter];
    var free = [];
    for (var i = 0; i < list.length; i++) {
      if (!has(used, list[i])) free.push(list[i]);
    }
    if (!free.length) return null;
    return free[Math.floor(rnd() * free.length)];
  }

  function openLetter(dict, rnd) {
    var ok = [];
    for (var i = 0; i < LETTERS.length; i++) {
      var l = LETTERS[i];
      if (has(dict.by, l) && dict.by[l].length >= OPEN_MIN) ok.push(l);
    }
    if (!ok.length) return "";
    return ok[Math.floor(rnd() * ok.length)];
  }

  function shopEmpty() {
    var inv = {};
    for (var i = 0; i < SHOP_ITEMS.length; i++) inv[SHOP_ITEMS[i]] = 0;
    return { inv: inv, pend: [], done: [] };
  }

  function cleanShopInt(v, min, max) {
    if (typeof v !== "number" || !isFinite(v) || v < min) return 0;
    var n = Math.floor(v);
    return n > max ? max : n;
  }

  function shopClean(raw) {
    var out = shopEmpty();
    if (!raw || typeof raw !== "object") return out;
    if (raw.inv && typeof raw.inv === "object") {
      for (var i = 0; i < SHOP_ITEMS.length; i++) {
        var k = SHOP_ITEMS[i];
        out.inv[k] = cleanShopInt(raw.inv[k], 0, SHOP_CAP);
      }
    }
    var seenDone = {};
    if (Array.isArray(raw.done)) {
      for (var j = 0; j < raw.done.length; j++) {
        var d = raw.done[j];
        if (typeof d === "string" && d.length > 0 && !has(seenDone, d)) {
          seenDone[d] = true;
          out.done.push(d);
        }
      }
      if (out.done.length > SHOP_DONE_MAX) out.done = out.done.slice(-SHOP_DONE_MAX);
    }
    var seenPend = {};
    if (Array.isArray(raw.pend)) {
      for (var m = 0; m < raw.pend.length; m++) {
        var p = raw.pend[m];
        if (typeof p === "string") {
          if (p.length > 0 && !has(seenPend, p)) {
            seenPend[p] = true;
            out.pend.push(p);
          }
          continue;
        }
        if (!p || typeof p !== "object") continue;
        if (typeof p.tok !== "string" || !p.tok || has(seenPend, p.tok)) continue;
        if (SHOP_ITEMS.indexOf(p.item) < 0) continue;
        var qty = cleanShopInt(p.qty, 1, SHOP_CAP);
        if (qty <= 0) continue;
        seenPend[p.tok] = true;
        out.pend.push({ tok: p.tok, item: p.item, qty: qty });
      }
    }
    return out;
  }

  function shopGrant(state, tok, item, qty) {
    var next = shopClean(state);
    if (typeof tok !== "string" || !tok || SHOP_ITEMS.indexOf(item) < 0) return next;
    var q = cleanShopInt(qty, 1, SHOP_CAP);
    if (q <= 0) return next;
    var filteredPend = [];
    for (var i = 0; i < next.pend.length; i++) {
      var p = next.pend[i];
      if (typeof p === "string" ? p !== tok : p.tok !== tok) filteredPend.push(p);
    }
    next.pend = filteredPend;
    if (next.done.indexOf(tok) >= 0) return next;
    next.inv[item] = Math.min(SHOP_CAP, next.inv[item] + q);
    next.done.push(tok);
    if (next.done.length > SHOP_DONE_MAX) next.done = next.done.slice(-SHOP_DONE_MAX);
    return next;
  }

  function shopUse(state, item) {
    if (SHOP_ITEMS.indexOf(item) < 0) return null;
    var next = shopClean(state);
    if (next.inv[item] <= 0) return null;
    next.inv[item] -= 1;
    return next;
  }

  function copy(o) {
    var out = {};
    for (var k in o) {
      if (has(o, k)) out[k] = o[k];
    }
    return out;
  }

  function clone(s) {
    var out = copy(s);
    out.seats = s.seats.slice();
    out.lives = copy(s.lives);
    out.words = copy(s.words);
    out.used = copy(s.used);
    out.chain = s.chain.slice();
    return out;
  }

  function opening(full, bot, used, r) {
    var l = openLetter(bot, r);
    var w = pick(bot, used, l, r);
    if (!w) w = pick(full, used, l, r);
    return w;
  }

  function isTime(n) {
    return typeof n === "number" && isFinite(n);
  }

  function isId(v) {
    return typeof v === "string" && v.length > 0;
  }

  function reduceStart(full, bot, state, a, d) {
    if (state && state.phase === "play") return state;
    if (!isTime(a.at) || !isTime(d.seed)) return state;
    if (d.first !== 0 && d.first !== 1) return state;
    var seats = d.seats;
    if (!Array.isArray(seats) || seats.length !== 2) return state;
    if (!isId(seats[0]) || !isId(seats[1]) || seats[0] === seats[1]) return state;
    var r = rng(d.seed);
    var w = pick(bot, {}, openLetter(bot, r), r);
    if (!w) return state;
    var lives = {};
    var words = {};
    var used = {};
    lives[seats[0]] = LIVES;
    lives[seats[1]] = LIVES;
    words[seats[0]] = 0;
    words[seats[1]] = 0;
    used[w] = 1;
    return {
      phase: "play",
      seats: [seats[0], seats[1]],
      lives: lives,
      words: words,
      chain: [{ w: w, by: null }],
      used: used,
      letter: reqLetter(w),
      turn: d.first,
      deadline: a.at + turnMs(1),
      seed: d.seed,
      winner: null,
      forfeit: false
    };
  }

  function reduce(full, bot, state, a) {
    if (!a || typeof a !== "object") return state;
    var d = a.data && typeof a.data === "object" ? a.data : {};
    if (a.type === "start") return reduceStart(full, bot, state, a, d);
    if (!state || state.phase !== "play") return state;
    var s;
    if (a.type === "word") {
      if (!isTime(a.at) || a.by !== state.seats[state.turn] || typeof d.w !== "string") return state;
      var w = norm(d.w);
      if (check(full, state.used, state.letter, w) !== "ok") return state;
      s = clone(state);
      s.chain.push({ w: w, by: a.by });
      s.used[w] = 1;
      s.words[a.by] += 1;
      s.letter = reqLetter(w);
      s.turn = state.turn ^ 1;
      s.deadline = a.at + turnMs(s.chain.length);
      return s;
    }
    if (a.type === "timeout") {
      if (!isTime(a.at) || d.seat !== state.turn || a.at < state.deadline - TIMEOUT_SLACK) return state;
      s = clone(state);
      var loser = s.seats[state.turn];
      s.lives[loser] -= 1;
      if (s.lives[loser] <= 0) {
        s.phase = "end";
        s.winner = s.seats[state.turn ^ 1];
        return s;
      }
      var nw = opening(full, bot, s.used, rng(s.seed + s.chain.length));
      if (nw) {
        s.chain.push({ w: nw, by: null });
        s.used[nw] = 1;
        s.letter = reqLetter(nw);
      }
      s.turn = state.turn ^ 1;
      s.deadline = a.at + turnMs(s.chain.length);
      return s;
    }
    if (a.type === "leave") {
      var at = state.seats.indexOf(d.id);
      if (at < 0) return state;
      s = clone(state);
      s.phase = "end";
      s.winner = s.seats[at ^ 1];
      s.forfeit = true;
      return s;
    }
    return state;
  }

  var HelheeCore = {
    LETTERS: LETTERS,
    SKIP: SKIP,
    TURN_MS: TURN_MS,
    SUDDEN_MS: SUDDEN_MS,
    SUDDEN_AT: SUDDEN_AT,
    LIVES: LIVES,
    HINT_GIFT: HINT_GIFT,
    SHOP_ITEMS: SHOP_ITEMS,
    rng: rng,
    seedOf: seedOf,
    norm: norm,
    indexWords: indexWords,
    reqLetter: reqLetter,
    check: check,
    turnMs: turnMs,
    points: points,
    pick: pick,
    openLetter: openLetter,
    shopEmpty: shopEmpty,
    shopClean: shopClean,
    shopGrant: shopGrant,
    shopUse: shopUse,
    reduce: reduce
  };

  if (typeof module !== "undefined" && module.exports) module.exports = HelheeCore;
  else root.HelheeCore = HelheeCore;
})(this);
