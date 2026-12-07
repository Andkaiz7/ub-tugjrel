(function (root) {
  'use strict';

  var AMOUNTS = [100, 500, 1000, 5000];
  var TIERS = [
    { id: 'sup', min: 500 },
    { id: 'gold', min: 2000 },
    { id: 'legend', min: 5000 }
  ];
  var TIER_SET = { sup: true, gold: true, legend: true };
  var AMOUNT_SET = { 100: true, 500: true, 1000: true, 5000: true };
  var MAX_NAME = 24;
  var MAX_USERS = 400;
  var MAX_FEED = 15;
  var FEED_MAX_SHOW = 3;
  var BAD_KEYS = { __proto__: true, constructor: true, prototype: true };
  var hasOwn = Object.prototype.hasOwnProperty;

  function cleanTotal(v) {
    if (typeof v !== 'number' || !isFinite(v) || v <= 0) return 0;
    return Math.min(100000000, Math.floor(v));
  }

  function cleanName(v) {
    if (typeof v !== 'string') return '';
    return v.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
  }

  function cleanTs(v) {
    if (typeof v !== 'number' || !isFinite(v) || v <= 0) return 0;
    return Math.floor(v);
  }

  function isTier(t) {
    return typeof t === 'string' && hasOwn.call(TIER_SET, t);
  }

  function isAmount(a) {
    return typeof a === 'number' && isFinite(a) && Math.floor(a) === a && hasOwn.call(AMOUNT_SET, a);
  }

  function tierFromTotal(total) {
    var val = cleanTotal(total);
    var out = '';
    for (var i = 0; i < TIERS.length; i++) {
      if (val >= TIERS[i].min) out = TIERS[i].id;
    }
    return out;
  }

  function nextTierInfo(total) {
    var val = cleanTotal(total);
    var cur = tierFromTotal(val);
    var min = 0;
    var nextTier = '';
    var nextMin = TIERS[TIERS.length - 1].min;
    for (var i = 0; i < TIERS.length; i++) {
      if (val >= TIERS[i].min) {
        min = TIERS[i].min;
      } else {
        nextTier = TIERS[i].id;
        nextMin = TIERS[i].min;
        break;
      }
    }
    if (!nextTier) {
      return { tier: cur, nextTier: '', remaining: 0, min: min, nextMin: min, progress: 1 };
    }
    var span = Math.max(1, nextMin - min);
    var progress = Math.max(0, Math.min(1, (val - min) / span));
    return {
      tier: cur,
      nextTier: nextTier,
      remaining: Math.max(0, nextMin - val),
      min: min,
      nextMin: nextMin,
      progress: progress
    };
  }

  function cleanState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { total: 0 };
    return { total: cleanTotal(raw.total) };
  }

  function validUid(k) {
    if (typeof k !== 'string') return '';
    var s = k.trim();
    if (!s || s.length > 80 || hasOwn.call(BAD_KEYS, s)) return '';
    return s;
  }

  function cleanShared(raw) {
    var m = {};
    var f = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { m: m, f: f };
    if (raw.m && typeof raw.m === 'object' && !Array.isArray(raw.m)) {
      var keys = Object.keys(raw.m);
      var count = 0;
      for (var i = 0; i < keys.length && count < MAX_USERS; i++) {
        var uid = validUid(keys[i]);
        if (!uid) continue;
        var entry = raw.m[keys[i]];
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        if (!isTier(entry.t)) continue;
        m[uid] = { t: entry.t, n: cleanName(entry.n) };
        count++;
      }
    }
    if (Array.isArray(raw.f)) {
      var tmp = [];
      for (var j = 0; j < raw.f.length; j++) {
        var item = raw.f[j];
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        var name = cleanName(item.n);
        if (!name) continue;
        if (item.t !== '' && !isTier(item.t)) continue;
        if (!isAmount(item.a)) continue;
        var ts = cleanTs(item.ts);
        if (!ts) continue;
        tmp.push({ n: name, t: item.t, a: item.a, ts: ts, idx: j });
      }
      tmp.sort(function (a, b) {
        return a.ts !== b.ts ? a.ts - b.ts : a.idx - b.idx;
      });
      if (tmp.length > MAX_FEED) tmp = tmp.slice(-MAX_FEED);
      for (var k = 0; k < tmp.length; k++) {
        f.push({ n: tmp[k].n, t: tmp[k].t, a: tmp[k].a, ts: tmp[k].ts });
      }
    }
    return { m: m, f: f };
  }

  function mergeShared(raw, entry) {
    var out = cleanShared(raw);
    if (!entry || typeof entry !== 'object') return out;
    var uid = validUid(entry.uid);
    var name = cleanName(entry.name);
    var tier = isTier(entry.tier) ? entry.tier : '';
    if (uid && tier) {
      out.m[uid] = { t: tier, n: name };
      var keys = Object.keys(out.m);
      if (keys.length > MAX_USERS) {
        var trimmed = {};
        trimmed[uid] = out.m[uid];
        var kept = 1;
        for (var i = 0; i < keys.length && kept < MAX_USERS; i++) {
          if (keys[i] === uid) continue;
          trimmed[keys[i]] = out.m[keys[i]];
          kept++;
        }
        out.m = trimmed;
      }
    }
    if (isAmount(entry.amount) && name) {
      var ts = cleanTs(entry.ts);
      if (ts > 0) {
        out.f.push({ n: name, t: tier, a: entry.amount, ts: ts });
        out.f.sort(function (a, b) { return a.ts - b.ts; });
        if (out.f.length > MAX_FEED) out.f = out.f.slice(-MAX_FEED);
      }
    }
    return out;
  }

  function diffFeed(feed, lastSeenTs, maxItems) {
    var list = cleanShared({ f: feed }).f;
    var seen = cleanTs(lastSeenTs);
    var limit = typeof maxItems === 'number' && isFinite(maxItems) && maxItems > 0 ? Math.floor(maxItems) : FEED_MAX_SHOW;
    var newer = [];
    var nextTs = seen;
    for (var i = 0; i < list.length; i++) {
      if (list[i].ts > nextTs) nextTs = list[i].ts;
      if (list[i].ts > seen) newer.push(list[i]);
    }
    if (newer.length > limit) newer = newer.slice(-limit);
    return { items: newer, nextTs: nextTs };
  }

  var SupporterCore = {
    AMOUNTS: AMOUNTS,
    TIERS: TIERS,
    MAX_NAME: MAX_NAME,
    MAX_USERS: MAX_USERS,
    MAX_FEED: MAX_FEED,
    FEED_MAX_SHOW: FEED_MAX_SHOW,
    cleanTotal: cleanTotal,
    cleanName: cleanName,
    cleanTs: cleanTs,
    isTier: isTier,
    isAmount: isAmount,
    tierFromTotal: tierFromTotal,
    nextTierInfo: nextTierInfo,
    cleanState: cleanState,
    cleanShared: cleanShared,
    mergeShared: mergeShared,
    diffFeed: diffFeed
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SupporterCore;
    return;
  }

  var UBM = root.UBM;
  if (!UBM) return;

  var doc = root.document;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var KEY_STATE = 'ubm:supporter';
  var KEY_SEEN = 'ubm:supporter:seen';
  var CLOUD_KEY = 'sup';
  var POLL_MS = 60000;
  var FEED_TTL_MS = 5000;
  var ICONS = {
    'supporter-heart': 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
    'supporter-sup': 'M12 2l7 6-7 14L5 8l7-6z',
    'supporter-crown': 'M3 18h18v2H3v-2zm0-2l2-9 4.5 4L12 5l2.5 6L19 7l2 9H3z',
    'supporter-legend': 'M12 3.5l1.6 3.8 4.1.4-3.1 2.7.9 4-3.5-2.1-3.5 2.1.9-4-3.1-2.7 4.1-.4L12 3.5zM1.5 9.5c2 0 3.6 1 4.4 2.5-1.4.2-2.7-.2-3.7-1-.1 1.2.5 2.4 1.6 3-1.3.3-2.5-.2-3.1-1.2-.5-1 .1-3.3.8-3.3zm21 0c-2 0-3.6 1-4.4 2.5 1.4.2 2.7-.2 3.7-1 .1 1.2-.5 2.4-1.6 3 1.3.3 2.5-.2 3.1-1.2.5-1-.1-3.3-.8-3.3zM7.5 17.5L12 20.5l4.5-3-1.2-1.3L12 18.2l-3.3-2-1.2 1.3z'
  };

  UBM.addStrings({
    mn: {
      donateMode: 'Хандив',
      donateEndAct: '❤ Хандив өгөх',
      donateName: 'Хандив',
      donateTitle: 'Хандив',
      donateSubtitle: 'Тоглоомыг хөгжүүлэхэд туслаарай',
      donateDesc100: '100 кредит хандив',
      donateDesc500: '500 кредит хандив',
      donateDesc1000: '1000 кредит хандив',
      donateDesc5000: '5000 кредит хандив',
      donateTotalLbl: 'Нийт хандив',
      donateNoTier: 'Дэмжигч болоогүй',
      donateNext: '%t хүртэл %n',
      donateMaxTier: 'Хамгийн дээд цолтой!',
      donatePreviewLbl: 'Нэрний харагдах байдал',
      donateYou: 'Та',
      donateThanks: 'Баярлалаа!',
      donateThanksSub: '+%s кредит хандивлалаа',
      donateTierSup: 'Дэмжигч',
      donateTierGold: 'Алтан дэмжигч',
      donateTierLegend: 'Домогт дэмжигч'
    },
    en: {
      donateMode: 'Donate',
      donateEndAct: '❤ Donate',
      donateName: 'Donation',
      donateTitle: 'Donate',
      donateSubtitle: 'Help support game development',
      donateDesc100: '100 credits donation',
      donateDesc500: '500 credits donation',
      donateDesc1000: '1000 credits donation',
      donateDesc5000: '5000 credits donation',
      donateTotalLbl: 'Total donated',
      donateNoTier: 'No tier yet',
      donateNext: '%n to %t',
      donateMaxTier: 'Highest tier unlocked!',
      donatePreviewLbl: 'Name style preview',
      donateYou: 'You',
      donateThanks: 'Thank you!',
      donateThanksSub: 'Donated +%s credits',
      donateTierSup: 'Supporter',
      donateTierGold: 'Gold Supporter',
      donateTierLegend: 'Legend Supporter'
    }
  });

  var supState = { total: 0 };
  var lastSeenTs = 0;
  var loaded = false;
  var loadSeq = 0;
  var lastUser;
  var evaluating = false;
  var needReeval = false;
  var firstScreenDone = false;
  var dlgOpen = false;
  var busyAmt = 0;
  var walletBalance = null;
  var lastThanks = null;
  var sharedCache = { m: {}, f: [] };
  var sharedSeq = 0;
  var lastFetchAt = 0;
  var fetchInFlight = null;
  var publishChain = Promise.resolve();
  var pollTimer = 0;

  var dlg = null;
  var titleEl = null;
  var balEl = null;
  var closeBtn = null;
  var introEl = null;
  var thanksEl = null;
  var thanksIcEl = null;
  var thanksHeadEl = null;
  var thanksSubEl = null;
  var thanksWhoEl = null;
  var totalLblEl = null;
  var totalValEl = null;
  var curChipEl = null;
  var progFillEl = null;
  var progTxEl = null;
  var amtsEl = null;
  var amtBtns = [];
  var pvTitleEl = null;
  var pvListEl = null;
  var noteEl = null;
  var feedEl = null;
  var endChipEl = null;
  var observedEls = [];

  function $(id) { return doc.getElementById(id); }
  function noop() {}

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
    if (!doc.body || $('supporterSprite')) return;
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.id = 'supporterSprite';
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

  function attempt(fn) {
    try { return Promise.resolve(fn()); } catch (e) { return Promise.reject(e); }
  }

  function timed(p, ms) {
    return new Promise(function (ok, no) {
      var id = setTimeout(function () { no({ code: 'TIMEOUT' }); }, ms);
      p.then(function (v) { clearTimeout(id); ok(v); }, function (e) { clearTimeout(id); no(e); });
    });
  }

  function cloudShared(forSet) {
    try {
      var u = root.Usion;
      var s = u && u.cloud && u.cloud.shared;
      if (!s || typeof s.get !== 'function') return null;
      return forSet ? (typeof s.set === 'function' ? s : null) : s;
    } catch (e) {
      return null;
    }
  }

  function cloudFriendsSet() {
    try {
      var u = root.Usion;
      var f = u && u.cloud && u.cloud.friends;
      return f && typeof f.set === 'function' ? f : null;
    } catch (e) {
      return null;
    }
  }

  function isGuest() {
    var uid = UBM.userId();
    return !uid || /^guest_/.test(uid);
  }

  function playerName() {
    try {
      var u = root.Usion;
      var usr = u && u.user;
      var n = usr && typeof usr.getName === 'function' ? usr.getName() : '';
      var cleaned = cleanName(n);
      if (cleaned) return cleaned;
    } catch (e) {}
    return cleanName(UBM.t('donateYou')) || 'Та';
  }

  function tierIconId(tier) {
    if (tier === 'legend') return 'supporter-legend';
    if (tier === 'gold') return 'supporter-crown';
    if (tier === 'sup') return 'supporter-sup';
    return 'supporter-heart';
  }

  function tierLabel(tier) {
    if (tier === 'legend') return UBM.t('donateTierLegend');
    if (tier === 'gold') return UBM.t('donateTierGold');
    if (tier === 'sup') return UBM.t('donateTierSup');
    return UBM.t('donateNoTier');
  }

  function tierForUser(uid) {
    if (!uid || typeof uid !== 'string') return '';
    if (loaded && uid === UBM.userId()) {
      var mine = tierFromTotal(supState.total);
      if (mine) return mine;
    }
    if (sharedCache && sharedCache.m && hasOwn.call(sharedCache.m, uid)) {
      return sharedCache.m[uid].t;
    }
    return '';
  }

  function hasOpenDialog() {
    var list = doc.querySelectorAll('[role="dialog"]:not([hidden])');
    return list.length > 0;
  }

  function makeChip(tier) {
    var chip = el('span', 'sup-chip sup-chip-' + tier);
    chip.appendChild(svgIcon(tierIconId(tier)));
    chip.appendChild(el('span', 'sup-chip-tx', tierLabel(tier)));
    return chip;
  }

  function decorateRow(rowEl, uid) {
    if (!rowEl) return;
    var nm = rowEl.querySelector('.nm');
    if (!nm) return;
    var tier = tierForUser(uid);
    var lg = UBM.lang();
    if (rowEl.getAttribute('data-sup-tier') === tier && rowEl.getAttribute('data-sup-lang') === lg) return;
    rowEl.classList.remove('sup-row');
    nm.classList.remove('sup-name', 'sup-t-sup', 'sup-t-gold', 'sup-t-legend');
    var oldChip = rowEl.querySelector('.sup-chip');
    if (oldChip && oldChip.parentNode) oldChip.parentNode.removeChild(oldChip);
    if (!tier) {
      rowEl.removeAttribute('data-sup-tier');
      rowEl.removeAttribute('data-sup-lang');
      return;
    }
    rowEl.setAttribute('data-sup-tier', tier);
    rowEl.setAttribute('data-sup-lang', lg);
    rowEl.classList.add('sup-row');
    nm.classList.add('sup-name', 'sup-t-' + tier);
    nm.parentNode.insertBefore(makeChip(tier), nm.nextSibling);
  }

  function decorateStripCell(cellEl, uid) {
    if (!cellEl) return;
    var tier = tierForUser(uid);
    if (cellEl.getAttribute('data-sup-tier') === tier) return;
    cellEl.classList.remove('sup-pc-sup', 'sup-pc-gold', 'sup-pc-legend');
    var oldIc = cellEl.querySelector('.sup-strip-ic');
    if (oldIc && oldIc.parentNode) oldIc.parentNode.removeChild(oldIc);
    if (!tier) {
      cellEl.removeAttribute('data-sup-tier');
      return;
    }
    cellEl.setAttribute('data-sup-tier', tier);
    cellEl.classList.add('sup-pc-' + tier);
    var ic = el('span', 'sup-strip-ic');
    ic.setAttribute('aria-hidden', 'true');
    ic.appendChild(svgIcon(tierIconId(tier)));
    var av = cellEl.querySelector('.av');
    if (av && av.parentNode === cellEl) cellEl.insertBefore(ic, av.nextSibling);
    else cellEl.insertBefore(ic, cellEl.firstChild);
  }

  function decorateContainer(box, attr, isStrip) {
    if (!box) return;
    var rows = box.querySelectorAll('[' + attr + ']');
    for (var i = 0; i < rows.length; i++) {
      var uid = rows[i].getAttribute(attr);
      if (isStrip) decorateStripCell(rows[i], uid);
      else decorateRow(rows[i], uid);
    }
  }

  function syncEndChip() {
    var scoreEl = $('endScore');
    if (!scoreEl) return;
    var anchor = $('vipEndWrap') || scoreEl;
    if (!anchor.parentNode) return;
    var tier = loaded ? tierFromTotal(supState.total) : '';
    if (!tier) {
      if (endChipEl) endChipEl.hidden = true;
      return;
    }
    injectSprite();
    if (!endChipEl) {
      endChipEl = el('div', 'sup-end-chip');
      endChipEl.id = 'supEndChip';
    }
    if (endChipEl.parentNode !== anchor.parentNode || endChipEl.previousSibling !== anchor) {
      anchor.parentNode.insertBefore(endChipEl, anchor.nextSibling);
    }
    endChipEl.className = 'sup-end-chip sup-end-chip-' + tier;
    endChipEl.textContent = '';
    endChipEl.appendChild(svgIcon(tierIconId(tier)));
    endChipEl.appendChild(el('span', 'sup-name sup-t-' + tier, playerName()));
    endChipEl.appendChild(el('span', 'sup-end-sep', ' · '));
    endChipEl.appendChild(el('span', 'sup-end-tier', tierLabel(tier)));
    endChipEl.hidden = false;
  }

  function redecorateAll() {
    decorateContainer($('lb'), 'data-uid', false);
    decorateContainer($('hallList'), 'data-pid', false);
    decorateContainer($('resList'), 'data-pid', false);
    decorateContainer($('strip'), 'data-pid', true);
    syncEndChip();
  }

  function ensureObservers() {
    if (typeof root.MutationObserver !== 'function') return;
    [
      { id: 'hallList', strip: false },
      { id: 'resList', strip: false },
      { id: 'strip', strip: true }
    ].forEach(function (cfg) {
      var box = $(cfg.id);
      if (!box || observedEls.indexOf(box) >= 0) return;
      observedEls.push(box);
      var obs = new root.MutationObserver(function () {
        decorateContainer(box, 'data-pid', cfg.strip);
      });
      obs.observe(box, { childList: true });
      decorateContainer(box, 'data-pid', cfg.strip);
    });
  }

  function ensureFeed() {
    if (feedEl || !doc.body) return;
    feedEl = el('div', '');
    feedEl.id = 'supFeed';
    feedEl.setAttribute('aria-live', 'polite');
    doc.body.appendChild(feedEl);
  }

  function pushKillBar(entry) {
    if (!entry || !entry.n || !isAmount(entry.a)) return;
    injectSprite();
    ensureFeed();
    if (!feedEl) return;
    while (feedEl.children.length >= FEED_MAX_SHOW) {
      feedEl.removeChild(feedEl.firstChild);
    }
    var t = isTier(entry.t) ? entry.t : '';
    var bar = el('div', 'sup-kf-bar' + (t ? ' sup-kf-t-' + t : ''));
    var inner = el('div', 'sup-kf-in');
    var ic = el('span', 'sup-kf-ic');
    ic.setAttribute('aria-hidden', 'true');
    ic.appendChild(svgIcon(tierIconId(t)));
    var nm = el('span', 'sup-name' + (t ? ' sup-t-' + t : ''), entry.n);
    var amt = el('span', 'sup-kf-amt', '❤ ' + entry.a);
    inner.appendChild(ic);
    inner.appendChild(nm);
    inner.appendChild(amt);
    if (t) inner.appendChild(el('span', 'sup-kf-tier', tierLabel(t)));
    bar.appendChild(inner);
    feedEl.appendChild(bar);
    root.setTimeout(function () {
      bar.classList.add('is-out');
    }, FEED_TTL_MS - 350);
    root.setTimeout(function () {
      if (bar.parentNode === feedEl) feedEl.removeChild(bar);
    }, FEED_TTL_MS);
  }

  function processPolledFeed() {
    if (!loaded) return;
    var diff = diffFeed(sharedCache.f, lastSeenTs, FEED_MAX_SHOW);
    if (diff.nextTs > lastSeenTs) {
      lastSeenTs = diff.nextTs;
      UBM.store.set(KEY_SEEN, lastSeenTs);
    }
    if (!diff.items.length || hasOpenDialog()) return;
    for (var i = 0; i < diff.items.length; i++) {
      pushKillBar(diff.items[i]);
    }
  }

  function fetchShared(force) {
    var cs = cloudShared(false);
    if (!cs) return Promise.resolve(sharedCache);
    var now = Date.now();
    if (!force && lastFetchAt > 0 && now - lastFetchAt < POLL_MS) {
      return Promise.resolve(sharedCache);
    }
    if (fetchInFlight) return fetchInFlight;
    var seq = ++sharedSeq;
    lastFetchAt = now;
    fetchInFlight = timed(attempt(function () {
      return cs.get(CLOUD_KEY);
    }), 8000).then(function (raw) {
      fetchInFlight = null;
      if (seq !== sharedSeq) return sharedCache;
      sharedCache = cleanShared(raw);
      redecorateAll();
      processPolledFeed();
      return sharedCache;
    }, function () {
      fetchInFlight = null;
      return sharedCache;
    });
    return fetchInFlight;
  }

  function publishDonation(amount, total) {
    var uid = UBM.userId();
    var name = playerName();
    var tier = tierFromTotal(total);
    var ts = Date.now();
    if (ts <= lastSeenTs) ts = lastSeenTs + 1;
    lastSeenTs = ts;
    UBM.store.set(KEY_SEEN, lastSeenTs);

    sharedSeq++;
    if (amount) pushKillBar({ n: name, t: tier, a: amount, ts: ts });
    sharedCache = mergeShared(sharedCache, { uid: uid, name: name, tier: tier, amount: amount, ts: ts });
    redecorateAll();

    if (isGuest()) return;

    var cf = cloudFriendsSet();
    if (cf && tier) {
      attempt(function () { return cf.set(CLOUD_KEY, { t: tier }); }).catch(noop);
    }

    var cs = cloudShared(true);
    if (!cs) return;
    publishChain = publishChain.then(function () {
      return timed(attempt(function () {
        return cs.get(CLOUD_KEY);
      }), 8000).then(function (raw) {
        var next = mergeShared(raw, { uid: uid, name: name, tier: tier, amount: amount, ts: ts });
        sharedSeq++;
        sharedCache = next;
        lastFetchAt = Date.now();
        redecorateAll();
        return timed(attempt(function () { return cs.set(CLOUD_KEY, next); }), 8000);
      });
    }).catch(noop);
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
      }, noop);
    } catch (e) {}
  }

  function setNote(msg) {
    if (noteEl) noteEl.textContent = msg || '';
  }

  function renderDialog() {
    if (!dlg) return;
    var info = nextTierInfo(supState.total);
    var pName = playerName();

    titleEl.textContent = UBM.t('donateTitle');
    closeBtn.setAttribute('aria-label', UBM.t('close'));
    introEl.textContent = UBM.t('donateSubtitle');
    totalLblEl.textContent = UBM.t('donateTotalLbl');
    totalValEl.textContent = supState.total + ' ' + UBM.t('credits');

    curChipEl.textContent = '';
    curChipEl.className = 'sup-cur-chip' + (info.tier ? ' sup-chip-' + info.tier : '');
    if (info.tier) curChipEl.appendChild(svgIcon(tierIconId(info.tier)));
    curChipEl.appendChild(el('span', '', tierLabel(info.tier)));

    progFillEl.style.width = Math.round(info.progress * 100) + '%';
    if (info.nextTier) {
      progTxEl.textContent = UBM.t('donateNext')
        .replace('%t', tierLabel(info.nextTier))
        .replace('%n', String(info.remaining));
    } else {
      progTxEl.textContent = UBM.t('donateMaxTier');
    }

    if (lastThanks) {
      thanksEl.hidden = false;
      thanksEl.className = 'sup-thanks' + (lastThanks.tier ? ' sup-thanks-' + lastThanks.tier : '');
      thanksIcEl.textContent = '';
      thanksIcEl.appendChild(svgIcon(tierIconId(lastThanks.tier)));
      thanksHeadEl.textContent = UBM.t('donateThanks');
      thanksSubEl.textContent = UBM.t('donateThanksSub').replace('%s', String(lastThanks.amount));
      thanksWhoEl.textContent = '';
      thanksWhoEl.appendChild(el('span', 'sup-name' + (lastThanks.tier ? ' sup-t-' + lastThanks.tier : ''), pName));
      if (lastThanks.tier) thanksWhoEl.appendChild(makeChip(lastThanks.tier));
    } else {
      thanksEl.hidden = true;
    }

    for (var i = 0; i < amtBtns.length; i++) {
      var btn = amtBtns[i];
      var amt = AMOUNTS[i];
      var isBusy = busyAmt === amt;
      btn.className = 'sup-amt-btn' + (isBusy ? ' busy' : '');
      btn.disabled = busyAmt > 0;
      btn.setAttribute('aria-label', UBM.t('donateName') + ' ' + amt);
      var lbl = btn.querySelector('.sup-amt-val');
      if (lbl) lbl.textContent = String(amt);
    }

    pvTitleEl.textContent = UBM.t('donatePreviewLbl');
    pvListEl.textContent = '';
    for (var j = 0; j < TIERS.length; j++) {
      var tr = TIERS[j];
      var row = el('div', 'sup-pv-row' + (info.tier === tr.id ? ' is-cur' : ''));
      var left = el('div', 'sup-pv-left');
      left.appendChild(svgIcon(tierIconId(tr.id)));
      left.appendChild(el('span', 'sup-name sup-t-' + tr.id, pName));
      var right = el('div', 'sup-pv-right');
      right.appendChild(el('span', 'sup-pv-min', tr.min + '+'));
      right.appendChild(makeChip(tr.id));
      row.appendChild(left);
      row.appendChild(right);
      pvListEl.appendChild(row);
    }

    renderBalance();
  }

  function ensureDialog() {
    if (dlg) return;
    dlg = el('div', '');
    dlg.id = 'supDlg';
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'supT');
    dlg.hidden = true;

    var sheet = el('div', 'sheet');
    var sh = el('div', 'sh');
    var shTitle = el('span', 'sup-sh-title');
    var shIc = el('span', 'sup-sh-ic');
    shIc.setAttribute('aria-hidden', 'true');
    shIc.appendChild(svgIcon('supporter-heart'));
    titleEl = el('b', '');
    titleEl.id = 'supT';
    shTitle.appendChild(shIc);
    shTitle.appendChild(titleEl);

    balEl = el('span', 'bal');
    balEl.id = 'supBal';
    balEl.hidden = true;

    closeBtn = el('button', 'x');
    closeBtn.id = 'supX';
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
    closeBtn.addEventListener('click', closeDlg);

    sh.appendChild(shTitle);
    sh.appendChild(balEl);
    sh.appendChild(closeBtn);

    var body = el('div', 'sup-body');
    introEl = el('p', 'sup-intro');

    thanksEl = el('div', 'sup-thanks');
    thanksEl.id = 'supThanks';
    thanksEl.hidden = true;
    thanksIcEl = el('span', 'sup-thanks-ic');
    thanksIcEl.setAttribute('aria-hidden', 'true');
    thanksHeadEl = el('div', 'sup-thanks-head');
    thanksSubEl = el('div', 'sup-thanks-sub');
    thanksWhoEl = el('div', 'sup-thanks-who');
    thanksEl.appendChild(thanksIcEl);
    thanksEl.appendChild(thanksHeadEl);
    thanksEl.appendChild(thanksSubEl);
    thanksEl.appendChild(thanksWhoEl);

    var statusCard = el('div', 'sup-status-card');
    var statusTop = el('div', 'sup-status-top');
    var totalBox = el('div', 'sup-total-box');
    totalLblEl = el('span', 'sup-total-lbl');
    totalValEl = el('span', 'sup-total-val');
    totalValEl.id = 'supTotal';
    totalBox.appendChild(totalLblEl);
    totalBox.appendChild(totalValEl);
    curChipEl = el('span', 'sup-cur-chip');
    curChipEl.id = 'supTierChip';
    statusTop.appendChild(totalBox);
    statusTop.appendChild(curChipEl);

    var progTrack = el('div', 'sup-prog-track');
    progFillEl = el('div', 'sup-prog-fill');
    progFillEl.id = 'supProgFill';
    progTrack.appendChild(progFillEl);
    progTxEl = el('div', 'sup-prog-tx');
    progTxEl.id = 'supProgTx';

    statusCard.appendChild(statusTop);
    statusCard.appendChild(progTrack);
    statusCard.appendChild(progTxEl);

    amtsEl = el('div', 'sup-amts');
    amtsEl.id = 'supAmts';
    amtBtns = [];
    AMOUNTS.forEach(function (amt) {
      var b = el('button', 'sup-amt-btn');
      b.type = 'button';
      b.setAttribute('data-amt', String(amt));
      b.appendChild(svgIcon('supporter-heart'));
      b.appendChild(el('span', 'sup-amt-val', String(amt)));
      b.addEventListener('click', function () { onDonateClick(amt); });
      amtsEl.appendChild(b);
      amtBtns.push(b);
    });

    var pvCard = el('div', 'sup-preview-card');
    pvCard.id = 'supPreview';
    pvTitleEl = el('div', 'sup-preview-title');
    pvListEl = el('div', 'sup-preview-list');
    pvCard.appendChild(pvTitleEl);
    pvCard.appendChild(pvListEl);

    noteEl = el('p', 'note');
    noteEl.id = 'supNote';
    noteEl.setAttribute('role', 'status');

    body.appendChild(introEl);
    body.appendChild(thanksEl);
    body.appendChild(statusCard);
    body.appendChild(amtsEl);
    body.appendChild(pvCard);
    body.appendChild(noteEl);

    sheet.appendChild(sh);
    sheet.appendChild(body);
    dlg.appendChild(sheet);

    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) closeDlg();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dlgOpen) closeDlg();
    });
    doc.body.appendChild(dlg);
  }

  function onDonateClick(amt) {
    if (busyAmt > 0) return;
    setNote('');
    busyAmt = amt;
    renderDialog();
    UBM.buy('donate_' + amt).then(function (res) {
      busyAmt = 0;
      refreshBalance();
      if (res && res.ok) {
        evaluate();
        renderDialog();
      } else {
        setNote((res && res.msg) || UBM.t('payFail'));
        renderDialog();
      }
    }, function () {
      busyAmt = 0;
      setNote(UBM.t('payFail'));
      renderDialog();
    });
  }

  function openDlg() {
    injectSprite();
    ensureDialog();
    dlgOpen = true;
    setNote('');
    renderDialog();
    dlg.hidden = false;
    refreshBalance();
  }

  function closeDlg() {
    if (!dlgOpen || !dlg) return;
    dlgOpen = false;
    lastThanks = null;
    dlg.hidden = true;
  }

  function saveState() {
    UBM.store.set(KEY_STATE, { total: supState.total });
  }

  function runEvaluate() {
    var added = 0;
    for (var i = 0; i < AMOUNTS.length; i++) {
      var amt = AMOUNTS[i];
      var id = 'donate_' + amt;
      while (UBM.shopCount(id) > 0) {
        if (!UBM.shopUse(id)) break;
        supState.total = cleanTotal(supState.total + amt);
        added += amt;
      }
    }

    if (UBM.shopCount('sup_legend') > 0) {
      while (UBM.shopCount('sup_legend') > 0) {
        if (!UBM.shopUse('sup_legend')) break;
      }
      supState.total = Math.max(supState.total, TIERS[TIERS.length - 1].min);
      if (!added) {
        saveState();
        UBM.toast(tierLabel('legend'));
        publishDonation(0, supState.total);
      }
    }

    if (added > 0) {
      saveState();
      var tier = tierFromTotal(supState.total);
      lastThanks = { amount: added, total: supState.total, tier: tier };
      UBM.sfx('win');
      if (!dlgOpen) {
        UBM.toast(UBM.t('donateThanks') + ' +' + added + (tier ? ' · ' + tierLabel(tier) : ''));
      }
      publishDonation(added, supState.total);
    }

    redecorateAll();
    if (dlgOpen) renderDialog();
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

  function loadUserState(withCloud) {
    var seq = ++loadSeq;
    lastUser = UBM.userId();
    loaded = false;
    lastThanks = null;
    Promise.all([
      UBM.store.get(KEY_STATE, 1500).then(function (raw) { return cleanState(raw); }, function () { return { total: 0 }; }),
      UBM.store.get(KEY_SEEN, 1500).then(function (raw) { return cleanTs(raw); }, function () { return 0; })
    ]).then(function (res) {
      if (seq !== loadSeq) return;
      supState = res[0];
      lastSeenTs = res[1];
      loaded = true;
      evaluate();
      if (withCloud) fetchShared(false);
    });
  }

  function onShop() {
    if (UBM.userId() !== lastUser) {
      loadUserState(firstScreenDone);
      return;
    }
    if (loaded) evaluate();
  }

  function init() {
    injectSprite();

    AMOUNTS.forEach(function (amt) {
      UBM.addShopItem({
        id: 'donate_' + amt,
        qty: 1,
        price: amt,
        ic: 'supporter-heart',
        nameKey: 'donateName',
        descKey: 'donateDesc' + amt,
        unlock: false,
        when: function () { return false; }
      });
    });

    UBM.addMode({
      id: 'donate',
      labelKey: 'donateMode',
      ic: 'supporter-heart',
      run: openDlg
    });

    UBM.addEndAction({
      id: 'donate',
      labelKey: 'donateEndAct',
      cls: 'sup-end-act',
      when: function () { return true; },
      run: openDlg
    });

    UBM.on('row', function (rowEl, uid) {
      decorateRow(rowEl, uid);
    });

    UBM.on('shop', onShop);

    UBM.on('screen', function () {
      if (dlgOpen) closeDlg();
      ensureObservers();
      if (!firstScreenDone || UBM.userId() !== lastUser) {
        firstScreenDone = true;
        loadUserState(true);
      } else {
        evaluate();
        fetchShared(false);
      }
    });

    UBM.on('end', function () {
      syncEndChip();
      evaluate();
    });

    var prevOnInit = UBM.onInit;
    UBM.onInit = function (cfg) {
      if (typeof prevOnInit === 'function') prevOnInit.call(this, cfg);
      if (UBM.userId() !== lastUser || !loaded) loadUserState(true);
      else {
        evaluate();
        fetchShared(false);
      }
      if (dlgOpen) renderDialog();
    };

    if (doc.readyState === 'loading') {
      doc.addEventListener('DOMContentLoaded', function () {
        injectSprite();
        ensureObservers();
        redecorateAll();
      });
    } else {
      ensureObservers();
    }

    if (!pollTimer) {
      pollTimer = root.setInterval(function () {
        if (loaded && firstScreenDone) fetchShared(false);
      }, POLL_MS + 500);
    }

    loadUserState(false);
  }

  init();
})(this);
