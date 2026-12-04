const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList(el) {
  const set = new Set();
  function sync() { el._classes = Array.from(set); }
  return {
    _set: set,
    _sync: sync,
    add: function () { for (let i = 0; i < arguments.length; i++) set.add(arguments[i]); sync(); },
    remove: function () { for (let i = 0; i < arguments.length; i++) set.delete(arguments[i]); sync(); },
    toggle: function (c, force) {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); sync(); return false; }
        set.add(c); sync(); return true;
      }
      if (force) set.add(c); else set.delete(c);
      sync();
      return !!force;
    },
    contains: function (c) { return set.has(c); }
  };
}

function makeEl(tag, doc) {
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    type: '',
    hidden: false,
    _text: '',
    _attrs: {},
    _classes: [],
    style: {},
    children: [],
    parentNode: null,
    _listeners: {},
    set className(v) {
      el.classList._set.clear();
      String(v || '').split(/\s+/).filter(Boolean).forEach(function (c) { el.classList._set.add(c); });
      el.classList._sync();
    },
    get className() {
      return el._classes.join(' ');
    },
    get textContent() {
      if (el.children.length === 0) return el._text;
      return el._text + el.children.map(function (c) { return c.textContent; }).join('');
    },
    set textContent(v) {
      el._text = v == null ? '' : String(v);
      el.children = [];
    },
    get firstChild() {
      return el._text ? { nodeType: 3, textContent: el._text } : (el.children[0] || null);
    },
    setAttribute: function (k, v) {
      el._attrs[k] = String(v);
      if (k === 'id') el.id = String(v);
      if (k === 'class') el.className = String(v);
    },
    getAttribute: function (k) {
      if (k === 'id' && el.id) return el.id;
      return k in el._attrs ? el._attrs[k] : null;
    },
    removeAttribute: function (k) {
      delete el._attrs[k];
    },
    appendChild: function (child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = el;
      el.children.push(child);
      return child;
    },
    removeChild: function (child) {
      const idx = el.children.indexOf(child);
      if (idx >= 0) {
        el.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    addEventListener: function (evt, fn) {
      (el._listeners[evt] = el._listeners[evt] || []).push(fn);
    },
    dispatchEvent: function (evt) {
      evt.target = evt.target || el;
      const list = el._listeners[evt.type] || [];
      list.forEach(function (fn) { fn(evt); });
    },
    click: function () {
      el.dispatchEvent({ type: 'click', target: el });
    },
    querySelector: function (sel) {
      return el.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll: function (sel) {
      const out = [];
      function walk(node) {
        for (let i = 0; i < node.children.length; i++) {
          const ch = node.children[i];
          if (matches(ch, sel)) out.push(ch);
          walk(ch);
        }
      }
      walk(el);
      return out;
    },
    closest: function (sel) {
      let cur = el;
      while (cur) {
        if (matches(cur, sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    }
  };
  el.classList = makeClassList(el);
  const origSetAttr = el.setAttribute;
  el.setAttribute = function (k, v) {
    origSetAttr(k, v);
    if (k === 'class') {
      el._classes.forEach(function (c) { el.classList.add(c); });
    }
  };
  return el;
}

function matches(el, sel) {
  const parts = sel.trim().split(/\s+/);
  const last = parts[parts.length - 1];
  if (!matchSimple(el, last)) return false;
  if (parts.length === 1) return true;
  let anc = el.parentNode;
  const rest = parts.slice(0, -1).join(' ');
  while (anc) {
    if (matches(anc, rest)) return true;
    anc = anc.parentNode;
  }
  return false;
}

function matchSimple(el, s) {
  let rem = s;
  const attrM = /\[([^=\]]+)(?:="([^"]*)")?\]/.exec(rem);
  if (attrM) {
    const val = el.getAttribute(attrM[1]);
    if (attrM[2] !== undefined ? val !== attrM[2] : val == null) return false;
    rem = rem.replace(attrM[0], '');
  }
  if (rem.startsWith('#')) {
    const clsIdx = rem.indexOf('.');
    const id = clsIdx >= 0 ? rem.slice(1, clsIdx) : rem.slice(1);
    if (el.id !== id) return false;
    rem = clsIdx >= 0 ? rem.slice(clsIdx) : '';
  }
  const clsParts = rem.split('.').filter(Boolean);
  for (let i = 0; i < clsParts.length; i++) {
    if (el._classes.indexOf(clsParts[i]) < 0) return false;
  }
  return true;
}

function createHarness(opts) {
  opts = opts || {};
  const listeners = {};
  const doc = {
    readyState: 'complete',
    _listeners: {},
    addEventListener: function (evt, fn) { (doc._listeners[evt] = doc._listeners[evt] || []).push(fn); },
    createElement: function (t) { return makeEl(t, doc); },
    createElementNS: function (ns, t) { return makeEl(t, doc); },
    getElementById: function (id) {
      return doc.body.querySelector('#' + id);
    },
    querySelectorAll: function (sel) {
      return doc.body.querySelectorAll(sel);
    }
  };
  doc.body = makeEl('body', doc);

  const hallList = makeEl('div', doc); hallList.id = 'hallList';
  const strip = makeEl('div', doc); strip.id = 'strip';
  const resList = makeEl('div', doc); resList.id = 'resList';
  doc.body.appendChild(hallList);
  doc.body.appendChild(strip);
  doc.body.appendChild(resList);

  let state = { screen: 'round', mode: 'solo' };
  const strings = { mn: {}, en: {} };
  const toasts = [];
  const ubmHooks = {};

  const UBM = {
    addStrings: function (o) {
      Object.assign(strings.mn, o.mn || {});
      Object.assign(strings.en, o.en || {});
    },
    t: function (k) { return strings.mn[k] || k; },
    on: function (evt, fn) { (ubmHooks[evt] = ubmHooks[evt] || []).push(fn); },
    state: function () { return state; },
    userId: function () { return 'u1'; },
    toast: function (m) { toasts.push(m); }
  };

  const sandbox = {
    UBM: UBM,
    document: doc,
    Usion: opts.usion,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    addEventListener: function (evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); },
    Promise: Promise
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const src = fs.readFileSync(path.join(__dirname, '../ugee-buu-mart/voice.js'), 'utf8');
  vm.runInContext(src, sandbox);

  function setScreen(scr, mode) {
    state = { screen: scr, mode: mode || null };
    (ubmHooks.screen || []).forEach(function (fn) { fn(scr); });
  }
  function addRow(box, cls, pid, name, isMe) {
    const row = makeEl('div', doc);
    row.className = cls;
    row.setAttribute('data-pid', pid);
    const nm = makeEl('span', doc);
    nm.className = 'nm';
    nm._text = name;
    if (isMe) {
      const tag = makeEl('span', doc);
      tag.className = 'tag dim';
      tag.textContent = 'Би';
      nm.appendChild(tag);
    }
    row.appendChild(nm);
    box.appendChild(row);
    return row;
  }

  return {
    doc: doc,
    hallList: hallList,
    strip: strip,
    resList: resList,
    toasts: toasts,
    setScreen: setScreen,
    addRow: addRow,
    firePageHide: function () {
      (listeners.pagehide || []).forEach(function (fn) { fn(); });
    }
  };
}

async function runTests() {
  {
    const h = createHarness({ usion: {} });
    h.setScreen('hall');
    assert.strictEqual(h.doc.getElementById('voiceMic'), null);
  }

  {
    const h = createHarness({ usion: { call: { isAvailable: function () { return false; } } } });
    h.setScreen('hall');
    assert.strictEqual(h.doc.getElementById('voiceMic'), null);
  }

  {
    const calls = { micOn: [], micOff: 0, mute: [], countOff: 0 };
    let speakCb = null;
    let countCb = null;
    let changeCb = null;
    let failMicOn = false;

    const h = createHarness({
      usion: {
        call: {
          isAvailable: function () { return true; },
          micOn: function (o) {
            calls.micOn.push(o);
            if (failMicOn) return Promise.reject({ code: 'VOICE_FAILED' });
            return Promise.resolve();
          },
          micOff: function () {
            calls.micOff++;
            return Promise.resolve();
          },
          onSpeaking: function (cb) { speakCb = cb; },
          onChange: function (cb) { changeCb = cb; },
          onCount: function (o, cb) {
            countCb = cb;
            return function () { calls.countOff++; };
          },
          mutePeer: function (id, muted) {
            calls.mute.push([id, muted]);
            return Promise.resolve();
          }
        }
      }
    });

    assert.strictEqual(h.doc.getElementById('voiceMic'), null);

    h.addRow(h.hallList, 'pl', 'u1', 'Бат', true);
    h.addRow(h.hallList, 'pl', 'u2', 'Сараа', false);
    h.addRow(h.strip, 'pc', 'u2', 'Сараа', false);
    h.addRow(h.resList, 'pl rr', 'u2', 'Сараа', false);

    h.setScreen('hall');
    const mic = h.doc.getElementById('voiceMic');
    const badge = h.doc.getElementById('voiceCount');
    assert(mic && mic.hidden === false);
    assert.strictEqual(mic.getAttribute('data-state'), 'off');
    assert.strictEqual(badge.hidden, true);

    countCb(3);
    assert.strictEqual(badge.hidden, false);
    assert.strictEqual(badge.textContent, '3');
    countCb(0);
    assert.strictEqual(badge.hidden, true);

    mic.click();
    assert.strictEqual(mic.getAttribute('data-state'), 'connecting');
    await new Promise(function (r) { setTimeout(r, 10); });
    assert.deepStrictEqual(JSON.parse(JSON.stringify(calls.micOn)), [{ channel: 'ubm-race', scope: 'room' }]);
    assert.strictEqual(mic.getAttribute('data-state'), 'on');

    speakCb(['u2']);
    assert(h.hallList.querySelector('.pl[data-pid="u2"]').classList.contains('voice-talking'));
    assert(!h.hallList.querySelector('.pl[data-pid="u1"]').classList.contains('voice-talking'));
    assert(h.strip.querySelector('.pc[data-pid="u2"]').classList.contains('voice-talking'));
    assert(h.resList.querySelector('.pl[data-pid="u2"]').classList.contains('voice-talking'));

    speakCb([]);
    assert(!h.hallList.querySelector('.pl[data-pid="u2"]').classList.contains('voice-talking'));

    const r1 = h.hallList.querySelector('.pl[data-pid="u1"]');
    h.hallList.dispatchEvent({ type: 'pointerdown', target: r1, button: 0, clientX: 10, clientY: 10 });
    await new Promise(function (r) { setTimeout(r, 650); });
    assert.strictEqual(h.doc.getElementById('voiceDlg').hidden, true);

    const r2 = h.hallList.querySelector('.pl[data-pid="u2"]');
    h.hallList.dispatchEvent({ type: 'pointerdown', target: r2, button: 0, clientX: 10, clientY: 10 });
    await new Promise(function (r) { setTimeout(r, 650); });
    assert.strictEqual(h.doc.getElementById('voiceDlg').hidden, false);
    assert.strictEqual(h.doc.getElementById('voiceMuteBtn').textContent, 'Дууг нь хаах');
    h.doc.getElementById('voiceMuteBtn').click();
    await new Promise(function (r) { setTimeout(r, 10); });
    assert.deepStrictEqual(JSON.parse(JSON.stringify(calls.mute)), [['u2', true]]);
    assert.strictEqual(h.doc.getElementById('voiceDlg').hidden, true);
    assert(r2.classList.contains('voice-muted'));

    h.setScreen('round', 'race');
    assert.strictEqual(mic.hidden, false);
    assert.strictEqual(mic.getAttribute('data-state'), 'on');

    h.setScreen('round', 'solo');
    assert.strictEqual(mic.hidden, true);
    assert.strictEqual(calls.micOff, 1);
    assert.strictEqual(calls.countOff, 1);

    h.setScreen('results');
    assert.strictEqual(mic.hidden, false);
    failMicOn = true;
    mic.click();
    await new Promise(function (r) { setTimeout(r, 10); });
    assert.strictEqual(mic.getAttribute('data-state'), 'error');
    assert(h.toasts.length > 0);

    failMicOn = false;
    changeCb({ on: true, status: 'connected', micOn: true });
    assert.strictEqual(mic.getAttribute('data-state'), 'on');
    h.firePageHide();
    assert.strictEqual(calls.micOff, 2);
  }

  console.log('ok');
}

runTests().catch(function (e) {
  console.error(e);
  process.exit(1);
});
