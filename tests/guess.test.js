const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function makeClassList(el) {
  const set = new Set();
  return {
    add: function () {
      for (let i = 0; i < arguments.length; i++) set.add(arguments[i]);
    },
    remove: function () {
      for (let i = 0; i < arguments.length; i++) set.delete(arguments[i]);
    },
    toggle: function (cls, force) {
      if (force === undefined) {
        if (set.has(cls)) { set.delete(cls); return false; }
        set.add(cls);
        return true;
      }
      if (force) set.add(cls);
      else set.delete(cls);
      return !!force;
    },
    contains: function (cls) { return set.has(cls); }
  };
}

function makeEl(tag, doc) {
  const listeners = {};
  const attrs = {};
  const el = {
    tagName: String(tag).toUpperCase(),
    id: "",
    className: "",
    _text: "",
    hidden: false,
    disabled: false,
    type: "",
    style: {},
    children: [],
    parentNode: null,
    scrollTop: 0,
    offsetWidth: 100,
    preload: "",
    src: "",
    duration: 30,
    currentTime: 0,
    paused: true,
    ended: false,
    readyState: 0,
    classList: null,
    setAttribute: function (k, v) {
      attrs[k] = String(v);
      if (k === "id") el.id = String(v);
    },
    getAttribute: function (k) {
      return k in attrs ? attrs[k] : null;
    },
    removeAttribute: function (k) {
      delete attrs[k];
      if (k === "src") el.src = "";
    },
    appendChild: function (c) {
      c.parentNode = el;
      el.children.push(c);
      if (c.id) doc._byId[c.id] = c;
      return c;
    },
    addEventListener: function (evt, fn) {
      (listeners[evt] = listeners[evt] || []).push(fn);
    },
    dispatchEvent: function (evt) {
      const name = typeof evt === "string" ? evt : evt.type;
      const list = listeners[name] || [];
      for (let i = 0; i < list.length; i++) list[i](typeof evt === "string" ? { type: name } : evt);
    },
    click: function () {
      if (!el.disabled) el.dispatchEvent({ type: "click", target: el });
    },
    load: function () {
      doc._audios.push(el);
    },
    play: function () {
      if (doc._playReject) return Promise.reject(doc._playReject);
      el.paused = false;
      el.readyState = 4;
      el.dispatchEvent("loadedmetadata");
      el.dispatchEvent("playing");
      return Promise.resolve();
    },
    pause: function () {
      el.paused = true;
      el.dispatchEvent("pause");
    }
  };
  el.classList = makeClassList(el);
  Object.defineProperty(el, "textContent", {
    get: function () { return el._text; },
    set: function (v) {
      el._text = String(v);
      if (v === "") el.children = [];
    }
  });
  Object.defineProperty(el, "id", {
    get: function () { return el._id || ""; },
    set: function (v) {
      el._id = String(v);
      if (el._id) doc._byId[el._id] = el;
    }
  });
  return el;
}

function makeEnv(opts) {
  opts = opts || {};
  const docListeners = {};
  const doc = {
    _byId: {},
    _audios: [],
    _playReject: null,
    hidden: false,
    body: null,
    createElement: function (t) { return makeEl(t, doc); },
    createElementNS: function (ns, t) { return makeEl(t, doc); },
    getElementById: function (id) { return doc._byId[id] || null; },
    addEventListener: function (evt, fn) {
      (docListeners[evt] = docListeners[evt] || []).push(fn);
    },
    dispatchEvent: function (evt) {
      const name = typeof evt === "string" ? evt : evt.type;
      const list = docListeners[name] || [];
      for (let i = 0; i < list.length; i++) list[i](typeof evt === "string" ? { type: name } : evt);
    }
  };
  doc.body = makeEl("body", doc);

  const strings = { mn: {}, en: {} };
  let lang = opts.lang || "mn";
  const modes = [];
  const toasts = [];
  const store = Object.assign({}, opts.store || {});
  let soloCalled = 0;
  let musicStopped = 0;
  let state = Object.assign({ screen: "round", over: false, groupId: "g1", total: 10 }, opts.state || {});
  const groups = opts.groups || [];
  const preMap = opts.pre || {};
  const byId = {};
  groups.forEach(function (g) { byId[g.id] = g; });
  if (opts.extraGroups) Object.keys(opts.extraGroups).forEach(function (k) { byId[k] = opts.extraGroups[k]; });

  let nowMs = 1000;
  const ctx = {
    document: doc,
    performance: { now: function () { return nowMs; } },
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    setInterval: setInterval,
    clearInterval: clearInterval,
    Usion: opts.usion === undefined ? null : opts.usion,
    UBMCore: require("../ugee-buu-mart/core.js"),
    UBM: {
      addStrings: function (o) {
        Object.keys(o.mn || {}).forEach(function (k) { strings.mn[k] = o.mn[k]; });
        Object.keys(o.en || {}).forEach(function (k) { strings.en[k] = o.en[k]; });
      },
      addMode: function (m) { modes.push(m); },
      t: function (k) { return strings[lang][k] || strings.mn[k] || k; },
      lang: function () { return lang; },
      state: function () { return state; },
      groupById: function (id) { return byId[id] || null; },
      groups: function () { return groups; },
      media: {
        pre: function (gid, song) { return (preMap[gid] && preMap[gid][song]) || ""; },
        img: function () { return ""; }
      },
      avatar: function () {},
      closeDialogs: function () {},
      musicStop: function () { musicStopped++; },
      solo: function () { soloCalled++; },
      sfx: function () {},
      toast: function (s) { toasts.push(s); },
      userId: function () { return opts.userId || "u_test"; },
      openProfile: function () {},
      store: {
        get: function (k) { return Promise.resolve(k in store ? store[k] : null); },
        set: function (k, v) { store[k] = v; return Promise.resolve(); }
      }
    }
  };
  ctx.window = ctx;
  const src = fs.readFileSync(path.join(__dirname, "../ugee-buu-mart/guess.js"), "utf8");
  vm.runInNewContext(src, ctx);
  return {
    ctx: ctx,
    doc: doc,
    modes: modes,
    toasts: toasts,
    store: store,
    setNow: function (ms) { nowMs = ms; },
    setState: function (s) { state = s; },
    soloCount: function () { return soloCalled; },
    musicStopCount: function () { return musicStopped; }
  };
}

function makeSongs(n, prefix, gid) {
  const arr = [];
  for (let i = 1; i <= n; i++) {
    const s = { t: prefix + " " + i, x: [["x" + i, "p", "a b c"]] };
    if (gid) s.gid = gid;
    arr.push(s);
  }
  return arr;
}

(async function run() {
  const g1 = { id: "g1", name: "Singer 1", views: 500, songs: makeSongs(5, "SongA") };
  const g2 = { id: "g2", name: "Singer 2", views: 900, songs: makeSongs(10, "SongB") };
  const gLow = { id: "gLow", name: "Low", views: 100, songs: makeSongs(2, "SongL") };
  const gMix = {
    id: "gLow+g1",
    name: "Low +1",
    mix: ["gLow", "g1"],
    songs: makeSongs(2, "SongL", "gLow").concat(makeSongs(3, "SongA", "g1"))
  };
  const pre = { g1: {}, g2: {}, gLow: {} };
  g1.songs.forEach(function (s) { pre.g1[s.t] = "https://example.com/" + s.t + ".m4a"; });
  g2.songs.forEach(function (s) { pre.g2[s.t] = "https://example.com/" + s.t + ".m4a"; });
  gLow.songs.forEach(function (s) { pre.gLow[s.t] = "https://example.com/" + s.t + ".m4a"; });

  const env = makeEnv({
    groups: [g2, g1, gLow],
    extraGroups: { "gLow+g1": gMix },
    pre: pre,
    state: { screen: "round", over: false, groupId: "gLow+g1", total: 10 }
  });

  assert.strictEqual(env.modes.length, 1);
  assert.strictEqual(env.modes[0].id, "guess");
  env.modes[0].run();
  assert.strictEqual(env.doc.getElementById("guess").hidden, false);
  assert.strictEqual(env.musicStopCount() >= 1, true);
  assert.strictEqual(env.doc.getElementById("guessErr").hidden, true);

  env.doc.getElementById("guessStart").click();
  let st = env.ctx.UBMGuess.state();
  assert.strictEqual(st.q, 0);
  assert.strictEqual(st.total, 10);
  assert.strictEqual(st.lives, 3);
  assert.strictEqual(st.score, 0);
  assert.ok(st.answer.length > 0);
  const optsBox = env.doc.getElementById("guessOpts");
  assert.strictEqual(optsBox.children.length, 4);
  const optTexts = optsBox.children.map(function (b) { return b.children[1].textContent; });
  assert.strictEqual(new Set(optTexts).size, 4);
  assert.ok(optTexts.indexOf(st.answer) >= 0);

  const ansBtn = optsBox.children.find(function (b) { return b.children[1].textContent === st.answer; });
  env.setNow(1000);
  ansBtn.click();
  st = env.ctx.UBMGuess.state();
  assert.strictEqual(st.score, 200);
  assert.strictEqual(ansBtn.classList.contains("ok"), true);

  env.doc.getElementById("guessPlayX").click();
  assert.strictEqual(env.doc.getElementById("guess").hidden, true);
  assert.strictEqual(env.soloCount(), 0);

  env.setState({ screen: "round", over: false, groupId: "gLow", total: 10 });
  env.modes[0].run();
  env.doc.getElementById("guessStart").click();
  assert.ok(env.ctx.UBMGuess.state().answer.indexOf("SongB") === 0);
  env.doc.getElementById("guessPlayX").click();

  env.doc._playReject = { name: "NotSupportedError" };
  env.modes[0].run();
  env.doc.getElementById("guessStart").click();
  await new Promise(function (r) { setTimeout(r, 30); });
  assert.strictEqual(env.toasts.length, 2);
  assert.strictEqual(env.doc.getElementById("guessErr").hidden, false);
  env.doc.getElementById("guessErrX").click();
  assert.strictEqual(env.doc.getElementById("guess").hidden, true);

  env.setState({ screen: "end", over: true, groupId: "g1", total: 10 });
  env.modes[0].run();
  env.doc.getElementById("guessIntroX").click();
  assert.strictEqual(env.soloCount(), 1);

  console.log("ok");
})();
