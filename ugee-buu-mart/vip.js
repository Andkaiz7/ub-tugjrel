(function (root) {
  'use strict';

  var DAY_MS = 86400000;
  var PASS_DAYS = 30;
  var PASS_MS = PASS_DAYS * DAY_MS;
  var UTC8_MS = 8 * 3600000;
  var RENEW_WARN_DAYS = 3;
  var EXPIRED_GRACE_DAYS = 7;

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function dayKey(ms) {
    var t = typeof ms === 'number' && isFinite(ms) ? ms : Date.now();
    var d = new Date(t + UTC8_MS);
    return d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate());
  }

  function parseDay(key) {
    if (typeof key !== 'string' || !/^\d{8}$/.test(key)) return null;
    var y = Number(key.slice(0, 4));
    var m = Number(key.slice(4, 6));
    var d = Number(key.slice(6, 8));
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) return null;
    return { y: y, m: m, d: d, ms: dt.getTime() };
  }

  function toDayKey(v) {
    if (typeof v === 'number' && isFinite(v)) return dayKey(v);
    if (typeof v === 'string' && parseDay(v)) return v;
    return '';
  }

  function isSameDay(a, b) {
    var ka = toDayKey(a);
    var kb = toDayKey(b);
    return !!(ka && kb && ka === kb);
  }

  function cleanUntil(v) {
    return typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0;
  }

  function cleanState(raw) {
    if (!raw || typeof raw !== 'object') return { until: 0, grantDay: '', warnDay: '' };
    return {
      until: cleanUntil(raw.until),
      grantDay: parseDay(raw.grantDay) ? raw.grantDay : '',
      warnDay: parseDay(raw.warnDay) ? raw.warnDay : ''
    };
  }

  function extendUntil(curUntil, nowMs, days) {
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    var prev = cleanUntil(curUntil);
    var d = typeof days === 'number' && isFinite(days) && days > 0 ? days : PASS_DAYS;
    var base = prev > now ? prev : now;
    return base + d * DAY_MS;
  }

  function isActive(until, nowMs) {
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    return cleanUntil(until) > now;
  }

  function daysLeft(until, nowMs) {
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    var u = cleanUntil(until);
    if (u <= now) return 0;
    return Math.ceil((u - now) / DAY_MS);
  }

  function needsRenew(until, nowMs) {
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    var u = cleanUntil(until);
    if (!u) return false;
    if (u > now) return daysLeft(u, now) <= RENEW_WARN_DAYS;
    return now - u <= EXPIRED_GRACE_DAYS * DAY_MS;
  }

  function shouldGrantDaily(state, nowMs) {
    var s = cleanState(state);
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    if (!isActive(s.until, now)) return false;
    return !isSameDay(s.grantDay, dayKey(now));
  }

  function shouldWarnExpiry(state, nowMs) {
    var s = cleanState(state);
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    if (!isActive(s.until, now)) return false;
    if (daysLeft(s.until, now) > RENEW_WARN_DAYS) return false;
    return !isSameDay(s.warnDay, dayKey(now));
  }

  var VIPCore = {
    DAY_MS: DAY_MS,
    PASS_DAYS: PASS_DAYS,
    PASS_MS: PASS_MS,
    UTC8_MS: UTC8_MS,
    RENEW_WARN_DAYS: RENEW_WARN_DAYS,
    EXPIRED_GRACE_DAYS: EXPIRED_GRACE_DAYS,
    dayKey: dayKey,
    parseDay: parseDay,
    isSameDay: isSameDay,
    cleanState: cleanState,
    extendUntil: extendUntil,
    isActive: isActive,
    daysLeft: daysLeft,
    needsRenew: needsRenew,
    shouldGrantDaily: shouldGrantDaily,
    shouldWarnExpiry: shouldWarnExpiry
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = VIPCore;
    return;
  }

  var UBM = root.UBM;
  if (!UBM) return;

  var doc = root.document;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var KEY_VIP = 'ubm:vip';
  var ITEM_ID = 'vip30';
  var VIP_PRICE = 1500;
  var DAILY_HINTS = 3;
  var TICK_MS = 60000;
  var CROWN_PATH = 'M3 18h18v2H3v-2zm0-2l2-9 4.5 4L12 5l2.5 6L19 7l2 9H3z';

  UBM.addStrings({
    mn: {
      vipMode: 'VIP',
      vipTitle: 'VIP',
      vipName: 'VIP · 30 хоног',
      vipDesc: 'Амь хасагдахгүй · өдөр бүр 3 санамж · 👑',
      vipStatusActive: 'Идэвхтэй · %s хоног үлдлээ',
      vipStatusActive1: 'Идэвхтэй · 1 хоног үлдлээ',
      vipStatusInactive: 'Идэвхгүй',
      vipPerksTitle: 'VIP давуу талууд',
      vipPerk1: 'Соло үед алдахад амь хасагдахгүй',
      vipPerk2: 'Өдөр бүр 3 үнэгүй санамж бэлэглэнэ',
      vipPerk3: 'Онооны хажууд алтан VIP титэм',
      vipPerkFair: 'Шударга өрсөлдөөнт горимд (60с) үйлчлэхгүй',
      vipBuyBtn: 'VIP авах · 1500',
      vipExtendBtn: 'VIP сунгах · 1500',
      vipActivatedToast: 'VIP идэвхэжлээ · 30 хоног',
      vipDailyToast: 'VIP: өнөөдрийн 3 санамж',
      vipWarnToast: 'VIP %s хоногийн дараа дуусна',
      vipWarnToast1: 'VIP 1 хоногийн дараа дуусна',
      vipRenew: 'VIP сунгах'
    },
    en: {
      vipMode: 'VIP',
      vipTitle: 'VIP',
      vipName: 'VIP · 30 days',
      vipDesc: 'No lost lives · 3 free hints daily · 👑',
      vipStatusActive: 'Active · %s days left',
      vipStatusActive1: 'Active · 1 day left',
      vipStatusInactive: 'Inactive',
      vipPerksTitle: 'VIP Benefits',
      vipPerk1: 'No lives lost on mistakes in solo rounds',
      vipPerk2: '3 free hints granted every day',
      vipPerk3: 'Golden VIP crown beside your score',
      vipPerkFair: 'Disabled in competitive modes (60s blitz)',
      vipBuyBtn: 'Get VIP · 1500',
      vipExtendBtn: 'Extend VIP · 1500',
      vipActivatedToast: 'VIP activated · 30 days',
      vipDailyToast: 'VIP: 3 daily hints',
      vipWarnToast: 'VIP expires in %s days',
      vipWarnToast1: 'VIP expires in 1 day',
      vipRenew: 'Renew VIP'
    }
  });

  var vipState = { until: 0, grantDay: '', warnDay: '' };
  var loaded = false;
  var loadSeq = 0;
  var lastUser;
  var lastPerk = null;
  var evaluating = false;
  var needReeval = false;
  var firstScreenDone = false;
  var dlgOpen = false;
  var busyBuy = false;
  var walletBalance = null;
  var dlg = null;
  var titleEl = null;
  var balEl = null;
  var closeBtn = null;
  var heroEl = null;
  var heroTitleEl = null;
  var statusEl = null;
  var perksTitleEl = null;
  var perk1El = null;
  var perk2El = null;
  var perk3El = null;
  var fairEl = null;
  var buyBtn = null;
  var noteEl = null;
  var hudCrown = null;
  var endCrown = null;
  var endWrap = null;
  var tickTimer = 0;

  function $(id) { return doc.getElementById(id); }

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
    if (!doc.body || $('vipSprite')) return;
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.id = 'vipSprite';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    var sym = doc.createElementNS(SVG_NS, 'symbol');
    var path = doc.createElementNS(SVG_NS, 'path');
    sym.setAttribute('id', 'vip-crown');
    sym.setAttribute('viewBox', '0 0 24 24');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', CROWN_PATH);
    sym.appendChild(path);
    svg.appendChild(sym);
    doc.body.appendChild(svg);
  }

  function saveState() {
    UBM.store.set(KEY_VIP, {
      until: vipState.until,
      grantDay: vipState.grantDay,
      warnDay: vipState.warnDay
    });
  }

  function syncCrown(active) {
    injectSprite();
    var scoreEl = $('score');
    var endScoreEl = $('endScore');
    if (active) {
      if (scoreEl && scoreEl.parentNode) {
        if (!hudCrown) {
          hudCrown = el('span', 'vip-crown vip-hud-crown');
          hudCrown.id = 'vipHudCrown';
          hudCrown.setAttribute('aria-hidden', 'true');
          hudCrown.appendChild(svgIcon('vip-crown'));
        }
        if (hudCrown.parentNode !== scoreEl.parentNode) {
          scoreEl.parentNode.insertBefore(hudCrown, scoreEl.nextSibling);
        }
      }
      if (endScoreEl && endScoreEl.parentNode) {
        if (!endWrap) {
          endWrap = el('div', 'vip-end-wrap');
          endWrap.id = 'vipEndWrap';
        }
        if (!endCrown) {
          endCrown = el('span', 'vip-crown vip-end-crown');
          endCrown.id = 'vipEndCrown';
          endCrown.setAttribute('aria-hidden', 'true');
          endCrown.appendChild(svgIcon('vip-crown'));
        }
        if (endScoreEl.parentNode !== endWrap) {
          endScoreEl.parentNode.insertBefore(endWrap, endScoreEl);
          endWrap.appendChild(endScoreEl);
          endWrap.appendChild(endCrown);
        } else if (endCrown.parentNode !== endWrap) {
          endWrap.appendChild(endCrown);
        }
      }
      return;
    }
    if (hudCrown && hudCrown.parentNode) hudCrown.parentNode.removeChild(hudCrown);
    if (endCrown && endCrown.parentNode) endCrown.parentNode.removeChild(endCrown);
    if (endWrap && endWrap.parentNode) {
      if (endScoreEl && endScoreEl.parentNode === endWrap) {
        endWrap.parentNode.insertBefore(endScoreEl, endWrap);
      }
      endWrap.parentNode.removeChild(endWrap);
    }
  }

  function syncRenewAction() {
    var box = $('endActs');
    if (!box) return;
    var btn = box.querySelector('[data-act="vipRenew"]');
    if (!btn) return;
    var show = loaded && needsRenew(vipState.until, Date.now());
    btn.hidden = !show;
    if (show) {
      box.hidden = false;
    } else {
      var any = false;
      for (var i = 0; i < box.children.length; i++) {
        if (!box.children[i].hidden) { any = true; break; }
      }
      box.hidden = !any;
    }
  }

  function formatStatus(active, left) {
    if (!active) return UBM.t('vipStatusInactive');
    if (UBM.lang() === 'en' && left === 1) return UBM.t('vipStatusActive1');
    return UBM.t('vipStatusActive').replace('%s', String(left));
  }

  function renderBalance() {
    if (!balEl) return;
    balEl.hidden = walletBalance == null;
    balEl.textContent = walletBalance != null ? walletBalance + ' ' + UBM.t('credits') : '';
  }

  function refreshBalance() {
    var w = null;
    try {
      var u = root.Usion;
      w = u && u.wallet ? u.wallet : null;
    } catch (e) { w = null; }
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

  function renderDialog() {
    if (!dlg) return;
    var now = Date.now();
    var active = isActive(vipState.until, now);
    var left = daysLeft(vipState.until, now);
    titleEl.textContent = UBM.t('vipTitle');
    closeBtn.setAttribute('aria-label', UBM.t('close'));
    heroTitleEl.textContent = UBM.t('vipName');
    statusEl.textContent = formatStatus(active, left);
    statusEl.className = 'vip-status' + (active ? ' is-active' : '');
    heroEl.className = 'vip-hero' + (active ? ' is-active' : '');
    perksTitleEl.textContent = UBM.t('vipPerksTitle');
    perk1El.textContent = UBM.t('vipPerk1');
    perk2El.textContent = UBM.t('vipPerk2');
    perk3El.textContent = UBM.t('vipPerk3');
    fairEl.textContent = UBM.t('vipPerkFair');
    buyBtn.textContent = active ? UBM.t('vipExtendBtn') : UBM.t('vipBuyBtn');
    buyBtn.className = 'big gold vip-buy' + (busyBuy ? ' busy' : '');
    buyBtn.disabled = busyBuy;
    renderBalance();
  }

  function makePerkRow(iconTxt) {
    var li = el('li', 'vip-perk');
    var ic = el('span', 'vip-perk-ic', iconTxt);
    var tx = el('span', '');
    ic.setAttribute('aria-hidden', 'true');
    li.appendChild(ic);
    li.appendChild(tx);
    return { li: li, tx: tx };
  }

  function ensureDialog() {
    if (dlg) return;
    dlg = el('div', '');
    dlg.id = 'vipDlg';
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'vipT');
    dlg.hidden = true;

    var sheet = el('div', 'sheet');
    var sh = el('div', 'sh');
    titleEl = el('b', '');
    titleEl.id = 'vipT';
    balEl = el('span', 'bal');
    balEl.id = 'vipBal';
    balEl.hidden = true;

    closeBtn = el('button', 'x');
    closeBtn.id = 'vipX';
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
    closeBtn.addEventListener('click', closeVip);

    sh.appendChild(titleEl);
    sh.appendChild(balEl);
    sh.appendChild(closeBtn);

    var body = el('div', 'vip-body');
    heroEl = el('div', 'vip-hero');
    var badge = el('span', 'vip-badge');
    badge.setAttribute('aria-hidden', 'true');
    badge.appendChild(svgIcon('vip-crown'));
    var heroTx = el('div', 'vip-hero-tx');
    heroTitleEl = el('div', 'vip-hero-title');
    statusEl = el('span', 'vip-status');
    statusEl.id = 'vipStatus';
    heroTx.appendChild(heroTitleEl);
    heroTx.appendChild(statusEl);
    heroEl.appendChild(badge);
    heroEl.appendChild(heroTx);

    var perksCard = el('div', 'vip-perks-card');
    perksTitleEl = el('div', 'vip-perks-title');
    var list = el('ul', 'vip-perks');
    var p1 = makePerkRow('♥');
    var p2 = makePerkRow('+3');
    var p3 = makePerkRow('👑');
    perk1El = p1.tx;
    perk2El = p2.tx;
    perk3El = p3.tx;
    list.appendChild(p1.li);
    list.appendChild(p2.li);
    list.appendChild(p3.li);
    fairEl = el('p', 'vip-fair');
    perksCard.appendChild(perksTitleEl);
    perksCard.appendChild(list);
    perksCard.appendChild(fairEl);

    buyBtn = el('button', 'big gold vip-buy');
    buyBtn.id = 'vipBuyBtn';
    buyBtn.type = 'button';
    buyBtn.addEventListener('click', onBuyClick);

    noteEl = el('p', 'note');
    noteEl.id = 'vipNote';
    noteEl.setAttribute('role', 'status');

    body.appendChild(heroEl);
    body.appendChild(perksCard);
    body.appendChild(buyBtn);
    body.appendChild(noteEl);

    sheet.appendChild(sh);
    sheet.appendChild(body);
    dlg.appendChild(sheet);

    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) closeVip();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dlgOpen) closeVip();
    });
    doc.body.appendChild(dlg);
  }

  function onBuyClick() {
    if (busyBuy) return;
    setNote('');
    busyBuy = true;
    renderDialog();
    UBM.buy(ITEM_ID).then(function (res) {
      busyBuy = false;
      refreshBalance();
      if (res && res.ok) {
        evaluate();
        renderDialog();
      } else {
        setNote((res && res.msg) || UBM.t('payFail'));
        renderDialog();
      }
    }, function () {
      busyBuy = false;
      setNote(UBM.t('payFail'));
      renderDialog();
    });
  }

  function openVip() {
    injectSprite();
    ensureDialog();
    dlgOpen = true;
    setNote('');
    renderDialog();
    dlg.hidden = false;
    refreshBalance();
  }

  function closeVip() {
    if (!dlgOpen || !dlg) return;
    dlgOpen = false;
    dlg.hidden = true;
  }

  function runEvaluate() {
    var now = Date.now();
    var dirty = false;
    var activatedCount = 0;

    while (UBM.shopCount(ITEM_ID) > 0) {
      if (!UBM.shopUse(ITEM_ID)) break;
      vipState.until = extendUntil(vipState.until, now, PASS_DAYS);
      activatedCount++;
      dirty = true;
    }

    var active = isActive(vipState.until, now);
    var left = daysLeft(vipState.until, now);

    var dailyGranted = false;
    if (active && shouldGrantDaily(vipState, now)) {
      vipState.grantDay = dayKey(now);
      dirty = true;
      dailyGranted = true;
    }

    var warnToShow = 0;
    if (active && shouldWarnExpiry(vipState, now)) {
      vipState.warnDay = dayKey(now);
      dirty = true;
      warnToShow = left;
    }

    if (dirty) saveState();

    if (lastPerk !== active) {
      lastPerk = active;
      UBM.setPerk('noLifeLoss', active);
    }

    syncCrown(active);
    syncRenewAction();
    if (dlgOpen) renderDialog();

    if (activatedCount > 0) {
      UBM.sfx(true);
      UBM.toast(UBM.t('vipActivatedToast'));
    }
    if (dailyGranted) {
      UBM.grant('hint', DAILY_HINTS);
      UBM.toast(UBM.t('vipDailyToast'));
    }
    if (warnToShow > 0) {
      var wMsg = UBM.lang() === 'en' && warnToShow === 1
        ? UBM.t('vipWarnToast1')
        : UBM.t('vipWarnToast').replace('%s', String(warnToShow));
      UBM.toast(wMsg);
    }
  }

  function evaluate() {
    if (!loaded) return;
    if (evaluating) {
      needReeval = true;
      return;
    }
    evaluating = true;
    try {
      do {
        needReeval = false;
        runEvaluate();
      } while (needReeval && loaded);
    } finally {
      evaluating = false;
    }
  }

  function loadUserState() {
    var seq = ++loadSeq;
    lastUser = UBM.userId();
    loaded = false;
    UBM.store.get(KEY_VIP, 1500).then(function (raw) {
      if (seq !== loadSeq) return;
      vipState = cleanState(raw);
      loaded = true;
      evaluate();
    }, function () {
      if (seq !== loadSeq) return;
      vipState = cleanState(null);
      loaded = true;
      evaluate();
    });
  }

  function onShop() {
    if (UBM.userId() !== lastUser) {
      loadUserState();
      return;
    }
    if (loaded) evaluate();
  }

  function init() {
    injectSprite();

    UBM.addShopItem({
      id: ITEM_ID,
      qty: 1,
      price: VIP_PRICE,
      ic: 'vip-crown',
      nameKey: 'vipName',
      descKey: 'vipDesc',
      unlock: false
    });

    UBM.addMode({
      id: 'vip',
      labelKey: 'vipMode',
      ic: 'vip-crown',
      run: openVip
    });

    UBM.addEndAction({
      id: 'vipRenew',
      labelKey: 'vipRenew',
      cls: 'gold vip-renew',
      when: function () {
        return loaded && needsRenew(vipState.until, Date.now());
      },
      run: function () {
        openVip();
      }
    });

    UBM.on('shop', onShop);
    UBM.on('screen', function () {
      if (dlgOpen) closeVip();
      if (!firstScreenDone || UBM.userId() !== lastUser) {
        firstScreenDone = true;
        loadUserState();
      } else {
        evaluate();
      }
    });
    UBM.on('end', function () {
      evaluate();
    });

    var prevOnInit = UBM.onInit;
    UBM.onInit = function (cfg) {
      if (typeof prevOnInit === 'function') prevOnInit.call(this, cfg);
      if (UBM.userId() !== lastUser || !loaded) loadUserState();
      else evaluate();
      if (dlgOpen) renderDialog();
    };

    if (doc.readyState === 'loading') {
      doc.addEventListener('DOMContentLoaded', function () {
        injectSprite();
        syncCrown(loaded && isActive(vipState.until, Date.now()));
      });
    }

    if (!tickTimer) {
      tickTimer = root.setInterval(function () {
        if (loaded) evaluate();
      }, TICK_MS);
    }

    loadUserState();
  }

  init();
})(this);
