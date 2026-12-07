(function (root) {
  'use strict';

  var UBM = root.UBM;
  var doc = root.document;
  if (!UBM || !doc) return;

  var HASH = '7378a8ebeddd78f4425aa9a1f9680246261086092ee36bfc0af8eafba3f2d0a2';
  var POWERS = ['hint', 'heart', 'extra', 'x2', 'freeze', 'dfreeze'];
  var OPTS = [
    { k: 'god', label: 'Хязгааргүй амь' },
    { k: 'items', label: 'Хязгааргүй эд (99 ширхэг)' },
    { k: 'free', label: 'Бүх худалдан авалт үнэгүй' }
  ];
  var X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

  var st = clean(null);
  var uid = null;
  var dlg = null;
  var body = null;
  var taps = [];

  function clean(v) {
    v = v && typeof v === 'object' ? v : {};
    return { on: v.on === true, god: v.god !== false, items: v.items !== false, free: v.free !== false };
  }
  function key() { return 'ubm:admin:v1:' + uid; }
  function topUp() {
    if (!st.on || !st.items) return;
    POWERS.forEach(function (id) { if (UBM.shopCount(id) < 99) UBM.grant(id, 99); });
  }
  function apply() {
    UBM.setPerk('god', st.on && st.god);
    UBM.setPerk('freeBuy', st.on && st.free);
    doc.documentElement.classList.toggle('ubm-god', st.on && st.god);
    topUp();
    if (dlg && !dlg.hidden) render();
  }
  function save() {
    if (uid) UBM.store.set(key(), st);
    apply();
  }
  function load() {
    var u = UBM.userId();
    if (u === uid) return;
    uid = u;
    st = clean(null);
    apply();
    if (!u) return;
    UBM.store.get(key(), 4000).then(function (v) {
      if (UBM.userId() !== u) return;
      st = clean(v);
      apply();
    });
  }

  function sha(s) {
    var c = root.crypto && root.crypto.subtle;
    if (!c || !root.TextEncoder) return Promise.resolve('');
    return c.digest('SHA-256', new root.TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
    }, function () { return ''; });
  }
  function unlock(code) {
    var c = String(code || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return sha('ubm-admin:' + c).then(function (h) {
      if (h !== HASH) return false;
      st.on = true;
      save();
      return true;
    });
  }

  function render() {
    if (!uid) {
      body.innerHTML = '<p class="note">Usion-д нэвтэрсний дараа нээгдэнэ</p>';
      return;
    }
    if (!st.on) {
      body.innerHTML = '<input id="admCode" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Админ код" aria-label="Админ код">' +
        '<button id="admGo" class="big" type="button">Нээх</button><p id="admNote" class="note" role="status"></p>';
      return;
    }
    body.innerHTML = OPTS.map(function (o) {
      return '<label class="adm-opt"><span>' + o.label + '</span><input type="checkbox" data-k="' + o.k + '"' + (st[o.k] ? ' checked' : '') + '></label>';
    }).join('') + '<button id="admLegend" class="adm-off" type="button">Нэрээ Домогт дэмжигч болгох</button><button id="admOff" class="adm-off" type="button">Админаас гарах</button>';
  }

  function open() {
    if (!dlg) {
      dlg = doc.createElement('div');
      dlg.id = 'admDlg';
      dlg.setAttribute('role', 'dialog');
      dlg.setAttribute('aria-modal', 'true');
      dlg.setAttribute('aria-labelledby', 'admT');
      dlg.innerHTML = '<div class="sheet"><div class="sh"><b id="admT">Админ</b><button id="admX" class="x" type="button" aria-label="Хаах">' + X_SVG + '</button></div><div class="adm-body"></div></div>';
      body = dlg.querySelector('.adm-body');
      dlg.addEventListener('click', onClick);
      dlg.addEventListener('change', function (e) {
        var k = e.target.getAttribute('data-k');
        if (!k) return;
        st[k] = !!e.target.checked;
        save();
      });
      dlg.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.id === 'admCode') submit();
      });
      doc.body.appendChild(dlg);
    }
    load();
    render();
    dlg.hidden = false;
  }
  function close() { if (dlg) dlg.hidden = true; }
  function submit() {
    var inp = doc.getElementById('admCode');
    if (!inp) return;
    unlock(inp.value).then(function (ok) {
      if (ok) { UBM.toast('Админ горим идэвхэжлээ'); render(); return; }
      var n = doc.getElementById('admNote');
      if (n) n.textContent = 'Код буруу';
    });
  }
  function onClick(e) {
    var t = e.target;
    if (t === dlg || t.closest('#admX')) close();
    else if (t.closest('#admGo')) submit();
    else if (t.closest('#admLegend')) { UBM.grant('sup_legend', 1); close(); }
    else if (t.closest('#admOff')) { st.on = false; save(); close(); }
  }

  doc.addEventListener('click', function (e) {
    if (!e.target || !e.target.closest || !e.target.closest('#score')) return;
    var now = Date.now();
    taps = taps.filter(function (x) { return now - x < 3000; });
    taps.push(now);
    if (taps.length >= 7) { taps = []; open(); }
  });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  UBM.on('shop', topUp);
  UBM.on('screen', load);
  var prevOnInit = UBM.onInit;
  UBM.onInit = function (cfg) {
    if (typeof prevOnInit === 'function') prevOnInit.call(this, cfg);
    load();
  };
  load();
})(this);
