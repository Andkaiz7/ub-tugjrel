const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const core = require("../ugee-buu-mart/core.js");

function makeClassList() {
  const set = new Set();
  return {
    add: function (c) { if (c) set.add(c); },
    remove: function (c) { set.delete(c); },
    contains: function (c) { return set.has(c); },
    toggle: function (c, force) {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c); return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return !!force;
    },
    toArray: function () { return Array.from(set); }
  };
}

function makeEl(tag, ns) {
  const listeners = {};
  const attrs = {};
  const cl = makeClassList();
  const el = {
    tagName: String(tag).toUpperCase(),
    namespaceURI: ns || null,
    id: "",
    children: [],
    style: {},
    hidden: false,
    disabled: false,
    type: "",
    parentNode: null,
    classList: cl,
    _text: "",
    get className() { return cl.toArray().join(" "); },
    set className(v) {
      cl.toArray().forEach(function (c) { cl.remove(c); });
      String(v || "").split(/\s+/).filter(Boolean).forEach(function (c) { cl.add(c); });
    },
    get textContent() { return el._text; },
    set textContent(v) {
      el._text = String(v == null ? "" : v);
      if (v === "") el.children = [];
    },
    setAttribute: function (k, v) {
      attrs[k] = String(v);
      if (k === "id") el.id = String(v);
    },
    getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    appendChild: function (child) {
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    addEventListener: function (ev, fn) {
      (listeners[ev] = listeners[ev] || []).push(fn);
    },
    dispatch: function (ev, data) {
      const list = listeners[ev] || [];
      for (let i = 0; i < list.length; i++) list[i](data || { target: el, key: "" });
    },
    querySelectorAll: function (sel) {
      const out = [];
      function walk(node) {
        for (let i = 0; i < node.children.length; i++) {
          const ch = node.children[i];
          if (sel === "[data-skin]" && ch.getAttribute("data-skin")) out.push(ch);
          else if (sel === "symbol" && ch.tagName === "SYMBOL") out.push(ch);
          else if (sel === ".skins-btn" && ch.classList.contains("skins-btn")) out.push(ch);
          walk(ch);
        }
      }
      walk(el);
      return out;
    }
  };
  return el;
}

function createHarness(opts) {
  opts = opts || {};
  let lang = opts.lang || "mn";
  let uid = opts.uid || "u1";
  const txt = { mn: { buy: "Авах", close: "Хаах", credits: "кредит", payFail: "Төлбөр хийгдсэнгүй" }, en: { buy: "Buy", close: "Close", credits: "credits", payFail: "Payment cancelled" } };
  const storeData = Object.assign({}, opts.store || {});
  let shopState = core.shopClean(opts.shop || null);
  const shopItems = [];
  const modes = [];
  const hooks = {};
  const toasts = [];
  const sfxs = [];
  const docListeners = {};

  const docEl = makeEl("html");
  const body = makeEl("body");
  const doc = {
    documentElement: docEl,
    body: body,
    readyState: "interactive",
    createElement: function (tag) { return makeEl(tag); },
    createElementNS: function (ns, tag) { return makeEl(tag, ns); },
    getElementById: function (id) {
      function find(node) {
        if (node.id === id) return node;
        for (let i = 0; i < node.children.length; i++) {
          const hit = find(node.children[i]);
          if (hit) return hit;
        }
        return null;
      }
      return find(body);
    },
    addEventListener: function (ev, fn) {
      (docListeners[ev] = docListeners[ev] || []).push(fn);
    }
  };

  let origOnInitCalled = false;
  const UBM = {
    addStrings: function (o) {
      Object.keys(txt).forEach(function (l) {
        const add = o && (o[l] || o.mn);
        if (add) Object.keys(add).forEach(function (k) { txt[l][k] = add[k]; });
      });
    },
    t: function (k) { return txt[lang][k] != null ? txt[lang][k] : txt.mn[k] != null ? txt.mn[k] : k; },
    lang: function () { return lang; },
    userId: function () { return uid; },
    addShopItem: function (spec) {
      if (!spec || !core.shopRegister(spec.id)) return false;
      shopItems.push(spec);
      if (!(spec.id in shopState.inv)) shopState.inv[spec.id] = 0;
      return true;
    },
    shopCount: function (id) { return shopState.inv[id] | 0; },
    addMode: function (m) { modes.push(m); },
    on: function (evt, fn) { (hooks[evt] = hooks[evt] || []).push(fn); },
    buy: opts.buyImpl || function (id) {
      shopState.inv[id] = 1;
      (hooks.shop || []).forEach(function (fn) { fn(shopState.inv); });
      return Promise.resolve({ ok: true });
    },
    sfx: function (cue) { sfxs.push(cue); },
    toast: function (s) { toasts.push(s); },
    store: {
      get: function (k) { return Promise.resolve(Object.prototype.hasOwnProperty.call(storeData, k) ? storeData[k] : null); },
      set: function (k, v) { storeData[k] = v; return Promise.resolve(); }
    },
    onInit: function () { origOnInitCalled = true; }
  };

  const sandbox = {
    UBM: UBM,
    UBMCore: core,
    document: doc,
    Promise: Promise,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    Usion: opts.usion
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  const code = fs.readFileSync(path.join(__dirname, "../ugee-buu-mart/skins.js"), "utf8");
  vm.runInNewContext(code, sandbox);

  return {
    UBM: UBM,
    doc: doc,
    docEl: docEl,
    shopItems: shopItems,
    modes: modes,
    hooks: hooks,
    storeData: storeData,
    toasts: toasts,
    sfxs: sfxs,
    setShop: function (next) {
      shopState = core.shopClean(next);
      (hooks.shop || []).forEach(function (fn) { fn(shopState.inv); });
    },
    setUser: function (nextUid) {
      uid = nextUid;
    },
    emitScreen: function (s) {
      (hooks.screen || []).forEach(function (fn) { fn(s); });
    },
    wasOrigOnInitCalled: function () { return origOnInitCalled; }
  };
}

function flush() {
  return new Promise(function (resolve) { setTimeout(resolve, 20); });
}

(async function run() {
  const h1 = createHarness({ store: {}, shop: null });
  await flush();
  assert.strictEqual(h1.shopItems.length, 5);
  const expectedIds = ["skin_ice", "skin_sakura", "skin_gold", "skin_retro", "skin_galaxy"];
  assert.deepStrictEqual(h1.shopItems.map(function (s) { return s.id; }), expectedIds);
  h1.shopItems.forEach(function (s) {
    assert.strictEqual(s.unlock, true);
    assert.strictEqual(s.qty, 1);
    assert.ok(s.price >= 300 && s.price <= 500);
    assert.ok(s.ic.indexOf("skins-") === 0);
  });

  const sprite = h1.doc.getElementById("skinsSprite");
  assert.ok(sprite);
  assert.strictEqual(sprite.querySelectorAll("symbol").length, 6);

  assert.strictEqual(h1.modes.length, 1);
  assert.strictEqual(h1.modes[0].id, "skins");
  assert.strictEqual(h1.UBM.t(h1.modes[0].labelKey), "Загвар");

  h1.modes[0].run();
  const dlg = h1.doc.getElementById("skinsDlg");
  assert.ok(dlg);
  assert.strictEqual(dlg.hidden, false);
  const cards = dlg.querySelectorAll("[data-skin]");
  assert.strictEqual(cards.length, 6);
  const classicBtn = cards[0].querySelectorAll(".skins-btn")[0];
  assert.strictEqual(classicBtn.textContent, "Сонгосон");
  assert.strictEqual(classicBtn.disabled, true);

  const iceBtn = cards[1].querySelectorAll(".skins-btn")[0];
  assert.strictEqual(iceBtn.textContent, "300");
  iceBtn.dispatch("click");
  await flush();
  assert.strictEqual(h1.docEl.classList.contains("skin-ice"), true);
  assert.strictEqual(h1.storeData["ubm:skins:sel"], "skin_ice");

  const updatedCards = dlg.querySelectorAll("[data-skin]");
  assert.strictEqual(updatedCards[1].querySelectorAll(".skins-btn")[0].textContent, "Сонгосон");
  assert.strictEqual(updatedCards[0].querySelectorAll(".skins-btn")[0].textContent, "Сонгох");

  updatedCards[0].querySelectorAll(".skins-btn")[0].dispatch("click");
  assert.strictEqual(h1.docEl.classList.contains("skin-ice"), false);
  assert.strictEqual(h1.storeData["ubm:skins:sel"], "classic");

  h1.doc.getElementById("skinsDlg").querySelectorAll("[data-skin]")[1].querySelectorAll(".skins-btn")[0].dispatch("click");
  assert.strictEqual(h1.docEl.classList.contains("skin-ice"), true);

  h1.setShop({ inv: { skin_ice: 0 } });
  assert.strictEqual(h1.docEl.classList.contains("skin-ice"), false);
  assert.strictEqual(h1.storeData["ubm:skins:sel"], "classic");

  h1.emitScreen("round");
  assert.strictEqual(dlg.hidden, true);

  const h2 = createHarness({
    lang: "en",
    store: { "ubm:skins:sel": "skin_galaxy" },
    shop: { inv: { skin_galaxy: 1 } },
    usion: { wallet: { getBalance: function () { throw new Error("boom"); } } }
  });
  await flush();
  assert.strictEqual(h2.docEl.classList.contains("skin-galaxy"), true);
  assert.strictEqual(h2.UBM.t(h2.modes[0].labelKey), "Skins");
  h2.modes[0].run();
  await flush();
  assert.strictEqual(h2.doc.getElementById("skinsDlg").querySelectorAll("[data-skin]")[5].querySelectorAll(".skins-btn")[0].textContent, "Selected");
  h2.UBM.onInit({});
  assert.strictEqual(h2.wasOrigOnInitCalled(), true);

  const h3 = createHarness({
    store: { "ubm:skins:sel": "skin_gold" },
    shop: { inv: { skin_gold: 0 } }
  });
  await flush();
  assert.strictEqual(h3.docEl.classList.contains("skin-gold"), false);

  console.log("SKINS TEST OK");
})();
