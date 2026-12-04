(function (root) {
  'use strict';

  var UBM = root.UBM;
  var C = root.UBMCore;
  if (!UBM) return;

  var KEY_SEL = 'ubm:skins:sel';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var doc = root.document;

  var SKINS = [
    { id: 'classic', cls: '', price: 0, ic: 'skins-palette', nameKey: 'skinClassic', descKey: 'skinClassicDesc', free: true },
    { id: 'skin_ice', cls: 'skin-ice', price: 300, ic: 'skins-ice', nameKey: 'skinIce', descKey: 'skinIceDesc' },
    { id: 'skin_sakura', cls: 'skin-sakura', price: 350, ic: 'skins-sakura', nameKey: 'skinSakura', descKey: 'skinSakuraDesc' },
    { id: 'skin_gold', cls: 'skin-gold', price: 450, ic: 'skins-gold', nameKey: 'skinGold', descKey: 'skinGoldDesc' },
    { id: 'skin_retro', cls: 'skin-retro', price: 400, ic: 'skins-retro', nameKey: 'skinRetro', descKey: 'skinRetroDesc' },
    { id: 'skin_galaxy', cls: 'skin-galaxy', price: 500, ic: 'skins-galaxy', nameKey: 'skinGalaxy', descKey: 'skinGalaxyDesc' }
  ];

  var ICONS = {
    'skins-palette': 'M12 2a10 10 0 0 0 0 20c1.4 0 2.5-1.1 2.5-2.5 0-.6-.2-1.2-.6-1.6-.4-.4-.6-.9-.6-1.5 0-1.4 1.1-2.4 2.5-2.4H18a4 4 0 0 0 4-4c0-4.4-4.5-8-10-8zM6.5 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
    'skins-ice': 'M12 2l2.4 4.4L19 5l-1.4 4.6L22 12l-4.4 2.4L19 19l-4.6-1.4L12 22l-2.4-4.4L5 19l1.4-4.6L2 12l4.4-2.4L5 5l4.6 1.4L12 2zm0 5.5L9.5 12 12 16.5 14.5 12 12 7.5z',
    'skins-sakura': 'M12 2.5c1.7 2.2 2.2 4.6.8 6.8 2.4-.9 4.8-.1 6.7 2-2.2 1.6-4.7 2-6.8.7 1.3 2.2.8 4.8-1 6.8-1.8-2-2.2-4.6-.9-6.8-2.1 1.3-4.6.9-6.8-.7 1.9-2.1 4.3-2.9 6.7-2-1.4-2.2-.9-4.6 1.3-6.8zM12 10.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z',
    'skins-gold': 'M3 18h18v2H3v-2zm0-2l2-9 4.5 4L12 5l2.5 6L19 7l2 9H3z',
    'skins-retro': 'M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6l2 2H8l2-2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 2v10h16V6H4zm3 3h2v2H7V9zm4 0h6v2h-6V9zm-4 4h10v1.5H7V13z',
    'skins-galaxy': 'M12 3l1.8 4.4L18.2 9l-4.4 1.8L12 15.2l-1.8-4.4L5.8 9l4.4-1.6L12 3zm6.5 11l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1zM5.5 15l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8.8-1.8z'
  };

  UBM.addStrings({
    mn: {
      skinsMode: 'Загвар',
      skinsTitle: 'Загвар',
      skinsSelect: 'Сонгох',
      skinsSelected: 'Сонгосон',
      skinsApplied: 'Загвар солигдлоо',
      skinsPreviewA: 'хайр',
      skinsPreviewB: 'дуу',
      skinClassic: 'Энгийн',
      skinClassicDesc: 'Үндсэн алтан загвар',
      skinIce: 'Мөсөн шил',
      skinIceDesc: 'Цэнхэр тунгалаг мөс',
      skinSakura: 'Сакура',
      skinSakuraDesc: 'Ягаан дэлбээний өнгө',
      skinGold: 'Алтан хар',
      skinGoldDesc: 'Хар алтан тансаг загвар',
      skinRetro: 'Ретро CRT',
      skinRetroDesc: 'Ногоон аркад дэлгэц',
      skinGalaxy: 'Галактик',
      skinGalaxyDesc: 'Одтой ягаан сансар'
    },
    en: {
      skinsMode: 'Skins',
      skinsTitle: 'Skins',
      skinsSelect: 'Select',
      skinsSelected: 'Selected',
      skinsApplied: 'Skin applied',
      skinsPreviewA: 'song',
      skinsPreviewB: 'beat',
      skinClassic: 'Classic',
      skinClassicDesc: 'Original neon gold',
      skinIce: 'Icy Glass',
      skinIceDesc: 'Frosted cyan glass',
      skinSakura: 'Sakura',
      skinSakuraDesc: 'Soft cherry blossom',
      skinGold: 'Luxury Gold',
      skinGoldDesc: 'Obsidian & gold foil',
      skinRetro: 'Retro CRT',
      skinRetroDesc: 'Arcade green phosphor',
      skinGalaxy: 'Galaxy',
      skinGalaxyDesc: 'Purple starfield nebula'
    }
  });

  var selectedId = 'classic';
  var wantedId = 'classic';
  var busyId = '';
  var dlgOpen = false;
  var dlg = null;
  var titleEl = null;
  var balEl = null;
  var closeBtn = null;
  var gridEl = null;
  var noteEl = null;
  var loadSeq = 0;
  var lastUser;
  var firstScreenDone = false;
  var walletBalance = null;

  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function svgIcon(id) {
    var s = doc.createElementNS(SVG_NS, 'svg');
    var u = doc.createElementNS(SVG_NS, 'use');
    s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }

  function injectSprite() {
    if (!doc.body || doc.getElementById('skinsSprite')) return;
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.id = 'skinsSprite';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    Object.keys(ICONS).forEach(function (id) {
      var sym = doc.createElementNS(SVG_NS, 'symbol');
      var path = doc.createElementNS(SVG_NS, 'path');
      sym.setAttribute('id', id);
      sym.setAttribute('viewBox', '0 0 24 24');
      path.setAttribute('fill', 'currentColor');
      path.setAttribute('d', ICONS[id]);
      sym.appendChild(path);
      svg.appendChild(sym);
    });
    doc.body.appendChild(svg);
  }

  function findSkin(id) {
    for (var i = 0; i < SKINS.length; i++) {
      if (SKINS[i].id === id) return SKINS[i];
    }
    return null;
  }

  function isOwned(id, inv) {
    if (id === 'classic') return true;
    if (inv && typeof inv === 'object' && (inv[id] | 0) > 0) return true;
    return UBM.shopCount(id) > 0;
  }

  function applySkinClass(id) {
    var rootEl = doc.documentElement;
    var skin = findSkin(id) || SKINS[0];
    if (rootEl && rootEl.classList) {
      for (var i = 0; i < SKINS.length; i++) {
        if (SKINS[i].cls) rootEl.classList.remove(SKINS[i].cls);
      }
      if (skin.cls) rootEl.classList.add(skin.cls);
    }
    selectedId = skin.id;
  }

  function selectSkin(id, persist) {
    var skin = findSkin(id);
    var target = skin && isOwned(skin.id) ? skin.id : 'classic';
    loadSeq++;
    wantedId = target;
    applySkinClass(target);
    if (persist) UBM.store.set(KEY_SEL, target);
    if (dlgOpen) renderGrid();
  }

  function syncSelection() {
    var seq = ++loadSeq;
    lastUser = UBM.userId();
    UBM.store.get(KEY_SEL, 1500).then(function (val) {
      if (seq !== loadSeq) return;
      var id = typeof val === 'string' && findSkin(val) ? val : 'classic';
      wantedId = id;
      if (id === 'classic' || isOwned(id)) {
        applySkinClass(id);
        if (dlgOpen) renderGrid();
        return;
      }
      applySkinClass('classic');
      if (dlgOpen) renderGrid();
      UBM.store.get('ubm:shop', 1500).then(function () {
        if (seq !== loadSeq) return;
        root.setTimeout(function () {
          if (seq !== loadSeq) return;
          if (isOwned(wantedId)) {
            applySkinClass(wantedId);
          } else {
            wantedId = 'classic';
            applySkinClass('classic');
          }
          if (dlgOpen) renderGrid();
        }, 0);
      });
    });
  }

  function onShop(inv) {
    var uid = UBM.userId();
    if (uid !== lastUser) {
      syncSelection();
      return;
    }
    if (wantedId !== 'classic' && isOwned(wantedId, inv)) {
      applySkinClass(wantedId);
    } else if (selectedId !== 'classic' && !isOwned(selectedId, inv)) {
      wantedId = 'classic';
      applySkinClass('classic');
      UBM.store.set(KEY_SEL, 'classic');
    }
    if (dlgOpen) renderGrid();
  }

  function renderBalance() {
    if (!balEl) return;
    balEl.hidden = walletBalance == null;
    balEl.textContent = walletBalance != null ? walletBalance + ' ' + UBM.t('credits') : '';
  }

  function refreshBalance() {
    var u = root.Usion;
    var w = u && u.wallet;
    if (!w || typeof w.getBalance !== 'function') {
      walletBalance = null;
      renderBalance();
      return;
    }
    try {
      Promise.resolve(w.getBalance()).then(function (b) {
        var val = typeof b === 'number' ? b : (b && typeof b.balance === 'number' ? b.balance : null);
        if (typeof val === 'number' && isFinite(val)) {
          walletBalance = val;
          renderBalance();
        }
      }, function () {});
    } catch (e) {}
  }

  function setNote(msg) {
    if (noteEl) noteEl.textContent = msg || '';
  }

  function buySkin(skin) {
    if (!skin || busyId) return;
    setNote('');
    busyId = skin.id;
    renderGrid();
    UBM.buy(skin.id).then(function (res) {
      busyId = '';
      refreshBalance();
      if (res && res.ok) {
        selectSkin(skin.id, true);
        UBM.sfx(true);
        UBM.toast(UBM.t('skinsApplied'));
      } else {
        setNote((res && res.msg) || UBM.t('payFail'));
        renderGrid();
      }
    }, function () {
      busyId = '';
      setNote(UBM.t('payFail'));
      renderGrid();
    });
  }

  function refreshDlgTexts() {
    if (!dlg) return;
    titleEl.textContent = UBM.t('skinsTitle');
    closeBtn.setAttribute('aria-label', UBM.t('close'));
    renderBalance();
  }

  function buildCard(skin) {
    var owned = isOwned(skin.id);
    var active = selectedId === skin.id;
    var busy = busyId === skin.id;
    var cls = skin.cls || 'skin-classic';
    var card = el('div', 'skins-card' + (active ? ' is-active' : ''));
    var pv = el('div', 'skins-pv ' + cls);
    var slot = el('span', 'skins-pv-slot', '\u00a0');
    var tiles = el('div', 'skins-pv-tiles');
    var t1 = el('span', 'skins-pv-tile', UBM.t('skinsPreviewA'));
    var t2 = el('span', 'skins-pv-tile', UBM.t('skinsPreviewB'));
    var head = el('div', 'skins-head');
    var ic = el('span', 'skins-ic');
    var name = el('span', 'skins-name', UBM.t(skin.nameKey));
    var btn = el('button', 'skins-btn');

    card.setAttribute('data-skin', skin.id);
    pv.setAttribute('aria-hidden', 'true');
    tiles.appendChild(t1);
    tiles.appendChild(t2);
    pv.appendChild(slot);
    pv.appendChild(tiles);

    ic.appendChild(svgIcon(skin.ic));
    head.appendChild(ic);
    head.appendChild(name);

    btn.type = 'button';
    if (active) {
      btn.className = 'skins-btn is-selected';
      btn.textContent = UBM.t('skinsSelected');
      btn.setAttribute('aria-pressed', 'true');
      btn.disabled = true;
    } else if (owned) {
      btn.className = 'skins-btn is-owned';
      btn.textContent = UBM.t('skinsSelect');
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', function () {
        setNote('');
        selectSkin(skin.id, true);
        UBM.sfx(true);
        UBM.toast(UBM.t('skinsApplied'));
      });
    } else {
      btn.className = 'skins-btn buy' + (busy ? ' busy' : '');
      btn.textContent = String(skin.price);
      btn.setAttribute('aria-label', UBM.t('buy') + ' ' + UBM.t(skin.nameKey) + ', ' + skin.price);
      btn.disabled = !!busyId;
      btn.addEventListener('click', function () {
        buySkin(skin);
      });
    }

    card.appendChild(pv);
    card.appendChild(head);
    card.appendChild(btn);
    return card;
  }

  function renderGrid() {
    if (!gridEl) return;
    gridEl.textContent = '';
    for (var i = 0; i < SKINS.length; i++) {
      gridEl.appendChild(buildCard(SKINS[i]));
    }
  }

  function ensureDialog() {
    if (dlg) return;
    dlg = el('div', '');
    dlg.id = 'skinsDlg';
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'skinsT');
    dlg.hidden = true;

    var sheet = el('div', 'sheet');
    var sh = el('div', 'sh');
    titleEl = el('b', '');
    titleEl.id = 'skinsT';
    balEl = el('span', 'bal');
    balEl.id = 'skinsBal';
    balEl.hidden = true;

    closeBtn = el('button', 'x');
    closeBtn.id = 'skinsX';
    closeBtn.type = 'button';
    var xSvg = doc.createElementNS(SVG_NS, 'svg');
    var xPath = doc.createElementNS(SVG_NS, 'path');
    xSvg.setAttribute('viewBox', '0 0 24 24');
    xSvg.setAttribute('aria-hidden', 'true');
    xPath.setAttribute('d', 'M6 6l12 12M18 6L6 18');
    xPath.setAttribute('stroke', 'currentColor');
    xPath.setAttribute('stroke-width', '2.6');
    xPath.setAttribute('stroke-linecap', 'round');
    xSvg.appendChild(xPath);
    closeBtn.appendChild(xSvg);
    closeBtn.addEventListener('click', closeSkins);

    sh.appendChild(titleEl);
    sh.appendChild(balEl);
    sh.appendChild(closeBtn);

    gridEl = el('div', 'skins-grid');
    gridEl.id = 'skinsGrid';
    noteEl = el('p', 'note');
    noteEl.id = 'skinsNote';
    noteEl.setAttribute('role', 'status');

    sheet.appendChild(sh);
    sheet.appendChild(gridEl);
    sheet.appendChild(noteEl);
    dlg.appendChild(sheet);

    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) closeSkins();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dlgOpen) closeSkins();
    });
    doc.body.appendChild(dlg);
  }

  function openSkins() {
    injectSprite();
    ensureDialog();
    dlgOpen = true;
    setNote('');
    refreshDlgTexts();
    renderGrid();
    dlg.hidden = false;
    refreshBalance();
  }

  function closeSkins() {
    if (!dlgOpen || !dlg) return;
    dlgOpen = false;
    dlg.hidden = true;
  }

  function init() {
    injectSprite();
    for (var i = 0; i < SKINS.length; i++) {
      if (!SKINS[i].free) {
        UBM.addShopItem({
          id: SKINS[i].id,
          qty: 1,
          price: SKINS[i].price,
          ic: SKINS[i].ic,
          nameKey: SKINS[i].nameKey,
          descKey: SKINS[i].descKey,
          unlock: true
        });
      }
    }
    UBM.addMode({
      id: 'skins',
      labelKey: 'skinsMode',
      ic: 'skins-palette',
      run: openSkins
    });
    UBM.on('shop', onShop);
    UBM.on('screen', function () {
      if (dlgOpen) closeSkins();
      if (!firstScreenDone || UBM.userId() !== lastUser) {
        firstScreenDone = true;
        syncSelection();
      }
    });
    var prevOnInit = UBM.onInit;
    UBM.onInit = function (cfg) {
      if (typeof prevOnInit === 'function') prevOnInit.call(this, cfg);
      syncSelection();
      if (dlgOpen) {
        refreshDlgTexts();
        renderGrid();
      }
    };
    if (doc.readyState === 'loading') {
      doc.addEventListener('DOMContentLoaded', injectSprite);
    }
    syncSelection();
  }

  init();
})(this);
