(function (root) {
  'use strict';

  var TXT = {
    mn: {
      lives: 'Амь', score: 'Оноо', lines: 'мөр', pick: 'Дуучнаа сонго', search: 'Хайх', packs: 'Багц',
      intl: 'Гадаад', singers: 'Дуучид', unpick: 'Хасах', none: 'Олдсонгүй', close: 'Хаах', again: 'Дахин', friends: 'Найзууд',
      global: 'Дэлхий', next: 'Дараагийн дуучин', perfect: 'Төгс!', done: 'Дууслаа', out: 'Амь дууслаа',
      saving: 'Хадгалж байна…', saved: 'Хадгалагдлаа', failed: 'Хадгалагдаагүй', guest: 'Нэвтэрч байж хадгална',
      retry: 'Дахин илгээх', loading: 'Ачаалж байна…', empty: 'Одоохондоо хоосон', error: 'Ачаалж чадсангүй',
      me: 'Би', mute: 'Дуу хаах', board: 'Тэргүүлэгчид', skip: 'Алгасах', start: 'Эхлэх', menu: 'Цэс', appTitle: 'Үгээ бүү март', count: 'Дууны тоо',
      shop: 'Дэлгүүр', buy: 'Авах', back: 'Буцах', have: 'Танд', pcs: 'ширхэг',
      catPower: 'Тусламж', catSkin: 'Загвар', catVip: 'VIP',
      sub_power: 'Тоглож байхдаа ашиглана', sub_skin: 'Үгийн товчны өнгө, хэв маяг', sub_vip: '30 хоногийн онцгой эрх', owned: 'Эзэмшиж буй', giveUp: 'Дуусгах',
      useHeart: 'Амь ашиглах (×%s)', buyHeart: 'Амь авах · %s', reviveTx: 'Амиа нөхөөд үргэлжлүүлэх үү?',
      credits: 'кредит', shopAuth: 'Usion-д нэвтэрч байж худалдан авна', payFail: 'Төлбөр хийгдсэнгүй',
      payPend: 'Төлбөр баталгаажаагүй, дараа дахин шалгана', payRefund: 'Төлбөр буцаагдлаа',
      toastFreeze: 'Combo хамгаалагдлаа', toastHeart: 'Амь дүүрлээ', toastExtra: '4-р амь нэмэгдлээ', toastX2: 'Оноо ×2 идэвхэжлээ',
      pwHint: 'Туслах үг', pwHeart: 'Амь дүүргэх', pwExtra: 'Нэмэлт 4-р амь', pwX2: 'Хоёр дахин оноо', pwFreeze: 'Streak хадгалагч',
      packDeal: '3 авбал 1 үнэгүй', pack: 'багц', descHint: 'Дараагийн үгийг нөхнө', descHeart: 'Бүх амь дүүргэнэ', descExtra: 'Энэ үед 4 амьтай болно', descX2: 'Үе дуустал оноо ×2', descFreeze: 'Алдахад combo хадгална'
    },
    en: {
      lives: 'Lives', score: 'Score', lines: 'lines', pick: 'Pick a singer', search: 'Search', packs: 'Packs',
      intl: 'International', singers: 'Singers', unpick: 'Remove', none: 'No match', close: 'Close', again: 'Again', friends: 'Friends',
      global: 'Global', next: 'Next singer', perfect: 'Perfect!', done: 'Finished', out: 'Out of lives',
      saving: 'Saving…', saved: 'Saved', failed: 'Not saved', guest: 'Sign in to save',
      retry: 'Retry', loading: 'Loading…', empty: 'No records yet', error: 'Could not load',
      me: 'Me', mute: 'Mute', board: 'Leaderboard', skip: 'Skip', start: 'Start', menu: 'Menu', appTitle: 'Үгээ бүү март', count: 'Songs',
      shop: 'Shop', buy: 'Buy', back: 'Back', have: 'You have', pcs: 'pcs',
      catPower: 'Power-ups', catSkin: 'Skins', catVip: 'VIP',
      sub_power: 'Use them during a round', sub_skin: 'Colours and style of the word tiles', sub_vip: '30-day perks', owned: 'Owned', giveUp: 'Give up',
      useHeart: 'Use heart (×%s)', buyHeart: 'Buy heart · %s', reviveTx: 'Refill lives and continue?',
      credits: 'credits', shopAuth: 'Sign in to Usion to purchase', payFail: 'Payment cancelled',
      payPend: 'Payment unconfirmed, will check again later', payRefund: 'Payment refunded',
      toastFreeze: 'Combo protected', toastHeart: 'Lives refilled', toastExtra: '4th life added', toastX2: 'Double score active',
      pwHint: 'Hint', pwHeart: 'Full Hearts', pwExtra: 'Extra 4th Life', pwX2: 'Double Score', pwFreeze: 'Streak Shield',
      packDeal: 'Buy 3, get 1 free', pack: 'pack', descHint: 'Fills the next word', descHeart: 'Refills all lives', descExtra: '4 max lives this round', descX2: '2× points this round', descFreeze: 'Protects combo on a miss'
    }
  };
  var KEY_LAST = 'ubm:last';
  var KEY_N = 'ubm:n';
  var KEY_PEND = 'ubm:pend';
  var KEY_MUTE = 'ubm:mute';
  var KEY_SHOP = 'ubm:shop';
  var SETTLE_URL = 'https://mobile.mongolai.mn/wallet/receipt/settle';
  var SHOP = [].concat.apply([], [
    { id: 'hint', qty: 3, price: 100, ic: 'ic-hint', nameKey: 'pwHint', descKey: 'descHint' },
    { id: 'heart', qty: 1, price: 150, ic: 'ic-heart-plus', nameKey: 'pwHeart', descKey: 'descHeart' },
    { id: 'extra', qty: 1, price: 200, ic: 'ic-heart4', nameKey: 'pwExtra', descKey: 'descExtra' },
    { id: 'x2', qty: 1, price: 250, ic: 'ic-x2', nameKey: 'pwX2', descKey: 'descX2' },
    { id: 'freeze', qty: 2, price: 150, ic: 'ic-freeze', nameKey: 'pwFreeze', descKey: 'descFreeze' }
  ].map(function (sp) {
    return [sp, { id: sp.id + '_pack', grant: sp.id, qty: sp.qty * 4, price: sp.price * 3, ic: sp.ic, nameKey: sp.nameKey, descKey: 'packDeal' }];
  }));
  var BGM_VOL = 0.3;
  var SFX_OK_VOL = 0.28;
  var SFX_BAD_VOL = 0.1;
  var NEXT_MS = 900;
  var AV = [
    ['#ff7eb3', '#d6246e'], ['#ffad5c', '#e2540f'], ['#ffd86b', '#e08a00'], ['#5fd4f4', '#1767c9'],
    ['#8f95ff', '#4a35d6'], ['#c79bff', '#8226c9'], ['#63e6a8', '#0e8f68'], ['#ff8a80', '#c8283c'],
    ['#7ab8ff', '#2556d8'], ['#f59bd6', '#9b2fc0'], ['#4fe0d0', '#0b8a8e'], ['#ffb39a', '#ef3d5e']
  ];
  var LOST_MS = 1600;
  var FAST_MS = 1200;

  var C = root.UBMCore;
  var GROUPS = root.LYRICS && Array.isArray(root.LYRICS.groups) ? root.LYRICS.groups : [];
  var SORTED = GROUPS.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
  var BY_ID = {};
  var MIX = {};
  GROUPS.forEach(function (g) { BY_ID[g.id] = g; });

  var doc = root.document;
  var lang = 'mn';
  var t = TXT.mn;
  var userId = null;
  var hostReady = false;
  var started = false;
  var scr = 'round';
  var R = null;
  var soloSeq = 0;
  var seenP = {};
  var pickerOpen = false;
  var boardOpen = false;
  var shopOpen = false;
  var reviveOpen = false;
  var boardEl = null;
  var boardNext = null;
  var shop = C && C.shopEmpty ? C.shopEmpty() : { inv: { hint: 0, heart: 0, extra: 0, x2: 0, freeze: 0 }, pend: [], done: [] };
  var shopSeq = 0;
  var shopDirty = false;
  var shopFlashTimer = 0;
  var buying = {};
  var settling = {};
  var balance = null;
  var walletWired = false;
  var toastTimer = 0;
  var toastQ = [];
  var shopTab = 'power';
  var hooks = {};
  var modes = [];
  var endActs = [];
  var routes = [];
  var routed = false;
  var perks = {};
  var pickCb = null;
  var endRes = null;
  var current = null;
  var pickerSel = [];
  var pickerN = C ? C.ROUND : 10;
  var roundN = C ? C.ROUND : 10;
  var nTouched = false;
  var tab = 'friends';
  var lbN = 0;
  var boardSeq = 0;
  var flushing = false;
  var countSeq = 0;
  var reduce = false;
  var bootCfg = null;
  var waiting = false;
  var bgm = null;
  var actx = null;
  var sctx = null;
  var gainNode = null;
  var muted = false;
  var muteTouched = false;
  var wantUrl = '';
  var curUrl = '';
  var audioTried = false;
  var fadeTimer = 0;
  var musicSeq = 0;
  var comboSeq = 0;
  var confettiEl = null;
  var confettiTimer = 0;
  var hasOwn = Object.prototype.hasOwnProperty;

  function $(id) { return doc.getElementById(id); }
  function noop() {}
  function setText(el, s) { if (el.textContent !== s) el.textContent = s; }
  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function clock() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }
  function replay(e, cls) {
    e.classList.remove(cls);
    void e.offsetWidth;
    e.classList.add(cls);
  }
  function call(f) {
    if (typeof f !== 'function') return;
    try { f.apply(null, Array.prototype.slice.call(arguments, 1)); } catch (e) { root.setTimeout(function () { throw e; }); }
  }

  function usion() { return root.Usion; }
  function attempt(f) {
    try { return Promise.resolve(f()); } catch (e) { return Promise.reject(e); }
  }
  function timed(p, ms) {
    return new Promise(function (ok, no) {
      var id = setTimeout(function () { no({ code: 'TIMEOUT' }); }, ms);
      p.then(function (v) { clearTimeout(id); ok(v); }, function (e) { clearTimeout(id); no(e); });
    });
  }
  function lbApi(m) {
    var u = usion();
    var l = hostReady && u && u.leaderboard;
    return l && typeof l[m] === 'function' ? l : null;
  }
  function cloudFriends(forList) {
    var u = usion();
    var f = hostReady && u && u.cloud && u.cloud.friends;
    if (!f || typeof f.get !== 'function') return null;
    return forList ? (typeof f.list === 'function' ? f : null) : (typeof f.set === 'function' ? f : null);
  }
  function cloudShared(forSet) {
    var u = usion();
    var s = hostReady && u && u.cloud && u.cloud.shared;
    if (!s || typeof s.get !== 'function') return null;
    return forSet ? (typeof s.set === 'function' ? s : null) : s;
  }
  function cleanStr(v, max) {
    return typeof v === 'string' ? v.trim().slice(0, max) : '';
  }
  function cleanAv(v) {
    return typeof v === 'string' && /^https?:\/\//i.test(v) && v.length <= 500 ? v : '';
  }
  function cleanScore(v) {
    return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v > 0 && v <= 100000 ? v : 0;
  }
  function myProfile() {
    var u = usion();
    var usr = u && u.user;
    var name = '';
    var av = '';
    try { if (usr && typeof usr.getName === 'function') name = cleanStr(usr.getName(), 40); } catch (e) {}
    try { if (usr && typeof usr.getAvatar === 'function') av = cleanAv(usr.getAvatar()); } catch (e) {}
    return { name: name, avatar: av };
  }
  function sanitiseTop(raw, n) {
    var cap = C.maxScore(validCount(n)) * 2;
    if (!Array.isArray(raw)) return [];
    var byU = Object.create(null);
    for (var i = 0; i < raw.length; i++) {
      var e = raw[i];
      if (!e || typeof e !== 'object') continue;
      var u = typeof e.u === 'string' ? e.u.trim() : '';
      var s = cleanScore(e.s);
      if (!u || !s) continue;
      if (s > cap) continue;
      var item = { u: u, n: cleanStr(e.n, 40), s: s };
      if (!byU[u] || s > byU[u].s) byU[u] = item;
    }
    var out = Object.keys(byU).map(function (k) { return byU[k]; });
    out.sort(function (a, b) { return b.s - a.s; });
    return out.slice(0, 30);
  }
  function boardN() {
    return lbN || validCount(endRes ? endRes.n : R ? R.n : roundN);
  }
  function remote() {
    var u = usion();
    var st = hostReady && u && u.storage;
    return st && typeof st.get === 'function' && typeof st.set === 'function' ? st : null;
  }
  function lsKey(k) { return 'ubm:' + (userId || 'anon') + ':' + k; }
  function lsGet(k) {
    try { var v = root.localStorage.getItem(lsKey(k)); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function lsSet(k, v) {
    try {
      if (v == null) root.localStorage.removeItem(lsKey(k));
      else root.localStorage.setItem(lsKey(k), JSON.stringify(v));
    } catch (e) {}
  }
  function rGet(k, ms) {
    return timed(attempt(function () { return Usion.storage.get(k); }), ms || 4000);
  }
  function rSet(k, v) {
    var st = remote();
    if (!st) return;
    attempt(function () {
      return v == null ? (typeof st.remove === 'function' ? Usion.storage.remove(k) : Usion.storage.set(k, null)) : Usion.storage.set(k, v);
    }).catch(noop);
  }
  function sGet(k, ms) {
    var local = lsGet(k);
    if (!remote()) return Promise.resolve(local);
    return rGet(k, ms).then(function (v) { return v == null ? local : v; }, function () { return local; });
  }
  function sSet(k, v) {
    lsSet(k, v);
    rSet(k, v);
    return Promise.resolve();
  }

  function seenKey(gid) { return 'ubm:seen:' + gid; }
  function ids(v) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : []; }
  function mergeIds(a, b) {
    var out = ids(a);
    ids(b).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out;
  }
  function loadSeen(gid) {
    if (!seenP[gid]) {
      var k = seenKey(gid);
      var local = lsGet(k);
      seenP[gid] = !remote() ? Promise.resolve({ ids: ids(local), synced: false }) : rGet(k, FAST_MS).then(function (v) {
        return { ids: mergeIds(v, local), synced: true };
      }, function () {
        return { ids: ids(local), synced: false };
      });
    }
    return seenP[gid];
  }
  function markSeen(gid, id) {
    var k = seenKey(gid);
    seenP[gid] = loadSeen(gid).then(function (s) {
      var at = s.ids.indexOf(id);
      if (at >= 0) s.ids.splice(at, 1);
      s.ids.push(id);
      lsSet(k, s.ids);
      if (s.synced) rSet(k, s.ids.slice());
      return s;
    });
  }
  function validCount(v) {
    return typeof v === 'number' && C && C.COUNTS && C.COUNTS.indexOf(v) >= 0 ? v : (C ? C.ROUND : 10);
  }
  function groupById(id) {
    if (typeof id !== 'string' || !id) return null;
    if (hasOwn.call(BY_ID, id)) return BY_ID[id];
    if (hasOwn.call(MIX, id)) return MIX[id];
    if (id.indexOf('+') < 0) return null;
    var raw = id.split('+');
    var seen = {};
    var parts = [];
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i];
      if (!hasOwn.call(BY_ID, p)) return null;
      if (!seen[p] && parts.length < 20) {
        seen[p] = true;
        parts.push(BY_ID[p]);
      }
    }
    if (!parts.length) return null;
    var g = C.mix(parts);
    if (!g) return null;
    if (hasOwn.call(MIX, g.id)) return MIX[g.id];
    if (g.mix) MIX[g.id] = g;
    return g;
  }
  function sourceGids(g) {
    return g && Array.isArray(g.mix) ? g.mix : g ? [g.id] : [];
  }
  function loadAllSeen(g) {
    var gids = sourceGids(g);
    return Promise.all(gids.map(loadSeen)).then(function (list) {
      var all = [];
      var seenSet = {};
      for (var i = 0; i < list.length; i++) {
        var arr = list[i].ids;
        for (var j = 0; j < arr.length; j++) {
          if (!seenSet[arr[j]]) {
            seenSet[arr[j]] = true;
            all.push(arr[j]);
          }
        }
      }
      return all;
    });
  }
  function loadCount() {
    if (!nTouched) roundN = validCount(lsGet(KEY_N));
    return sGet(KEY_N, FAST_MS).then(function (v) {
      if (!nTouched) roundN = validCount(v);
      return roundN;
    });
  }
  function excerpts(g) {
    return g.songs.reduce(function (n, s) { return n + s.x.length; }, 0);
  }
  function autoGroup() {
    var list = SORTED.filter(function (g) { return !g.pack && !g.intl; });
    if (list.length) loadSeen(list[0].id);
    return sGet(KEY_LAST, FAST_MS).then(function (gid) {
      var saved = groupById(gid);
      if (saved) return saved;
      var i = 0;
      function next() {
        if (i >= list.length) return list[0] || SORTED[0];
        var g = list[i++];
        return loadSeen(g.id).then(function (s) { return excerpts(g) - s.ids.length >= roundN ? g : next(); });
      }
      return next();
    });
  }

  function mediaImg(gid) {
    var m = root.MEDIA;
    return m && m.img && hasOwn.call(m.img, gid) && typeof m.img[gid] === 'string' ? m.img[gid] : '';
  }
  function mediaPre(gid, song) {
    var m = root.MEDIA;
    var g = m && m.pre && hasOwn.call(m.pre, gid) ? m.pre[gid] : null;
    return g && hasOwn.call(g, song) && typeof g[song] === 'string' ? g[song] : '';
  }
  function initials(name) {
    var w = String(name || '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (!w.length) return '♪';
    return (Array.from(w[0])[0] + (w.length > 1 ? Array.from(w[1])[0] : '')).toUpperCase();
  }
  function paintAv(e, g) {
    if (!g) {
      e.textContent = '';
      e._avG = '';
      e._avU = '';
      e._avFail = '';
      return;
    }
    var url = mediaImg(g.id);
    if (e._avG === g.id && e._avU === url && (e.querySelector('.avimg') || !url || e._avFail === url)) return;
    e._avG = g.id;
    e._avU = url;
    e._avFail = '';
    var c = AV[C.seedOf(g.id) % AV.length];
    e.textContent = initials(g.name);
    e.style.background = 'linear-gradient(145deg,' + c[0] + ',' + c[1] + ')';
    e.classList.toggle('pack', !!g.pack);
    if (!url) return;
    var img = doc.createElement('img');
    img.className = 'avimg';
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.draggable = false;
    img.onerror = function () {
      e._avFail = url;
      if (img.parentNode === e) e.removeChild(img);
    };
    img.src = url;
    e.appendChild(img);
  }
  function paintHearts(box, lives, max) {
    var m = max > 0 ? max : C.LIVES;
    var hs = box.children;
    for (var k = 0; k < hs.length; k++) {
      hs[k].hidden = k >= m;
      hs[k].classList.toggle('off', k < m && k >= lives);
    }
    box.setAttribute('aria-label', t.lives + ': ' + lives);
  }
  function showToast(text) {
    var box = $('toast');
    if (!box || !text) return;
    if (toastTimer) {
      if (toastQ.length < 4 && toastQ.indexOf(text) < 0 && box.textContent !== text) toastQ.push(text);
      return;
    }
    setText(box, text);
    box.hidden = false;
    replay(box, 'show');
    toastTimer = setTimeout(function () {
      toastTimer = 0;
      box.classList.remove('show');
      box.hidden = true;
      var next = toastQ.shift();
      if (next) showToast(next);
    }, 1600);
  }

  function ensureAudio() {
    if (!bgm) {
      bgm = $('bgm');
      if (!bgm) return;
      bgm.muted = muted;
    }
    if (!audioTried) {
      audioTried = true;
      var AC = root.AudioContext || root.webkitAudioContext;
      if (AC) {
        var ctx = null;
        try {
          ctx = new AC();
          var srcNode = ctx.createMediaElementSource(bgm);
          var gn = ctx.createGain();
          gn.gain.value = muted ? 0 : BGM_VOL;
          srcNode.connect(gn);
          gn.connect(ctx.destination);
          actx = ctx;
          gainNode = gn;
        } catch (e) {
          if (ctx && typeof ctx.close === 'function') attempt(function () { return ctx.close(); }).catch(noop);
          actx = null;
          gainNode = null;
        }
      }
      if (!gainNode) bgm.volume = muted ? 0 : BGM_VOL;
    }
  }
  function setGain(v, ms) {
    if (!bgm) return;
    var target = muted ? 0 : v;
    if (gainNode && actx && actx.state !== 'closed') {
      var now = actx.currentTime;
      var g = gainNode.gain;
      g.cancelScheduledValues(now);
      if (ms > 0 && actx.state === 'running') {
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(target, now + ms / 1000);
      } else {
        g.setValueAtTime(target, now);
      }
    } else {
      bgm.volume = target;
    }
  }
  function applyMute(on) {
    muted = !!on;
    if (bgm) {
      bgm.muted = muted;
      if (muted && !bgm.paused) bgm.pause();
    }
    setGain(muted ? 0 : BGM_VOL, 0);
    var btn = $('muteBtn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(muted));
      btn.classList.toggle('off', muted);
    }
  }
  function loadMute() {
    if (!muteTouched) applyMute(!!lsGet(KEY_MUTE));
    sGet(KEY_MUTE, FAST_MS).then(function (v) {
      if (!muteTouched && typeof v === 'boolean') {
        var wasMuted = muted;
        applyMute(v);
        if (wasMuted && !muted && wantUrl && shouldPlay()) musicResume();
      }
    });
  }
  function shouldPlay() {
    return scr === 'round' && !pickerOpen && !doc.hidden && !!R && !R.over;
  }
  function resumeActx() {
    if (actx && actx.state !== 'running' && actx.state !== 'closed') {
      attempt(function () { return actx.resume(); }).catch(noop);
    }
  }
  function tryPlay() {
    if (!bgm || muted || !shouldPlay()) return;
    resumeActx();
    attempt(function () { return bgm.play(); }).catch(noop);
  }
  function musicStop() {
    var seq = ++musicSeq;
    clearTimeout(fadeTimer);
    fadeTimer = 0;
    if (!bgm || bgm.paused) return;
    if (doc.hidden) {
      setGain(0, 0);
      bgm.pause();
      return;
    }
    setGain(0, 250);
    fadeTimer = setTimeout(function () {
      fadeTimer = 0;
      if (seq === musicSeq && bgm) bgm.pause();
    }, 250);
  }
  function musicPause() {
    musicSeq++;
    clearTimeout(fadeTimer);
    fadeTimer = 0;
    if (bgm && !bgm.paused) {
      setGain(0, 0);
      bgm.pause();
    }
  }
  function musicResume() {
    if (!wantUrl || muted || !shouldPlay()) return;
    ensureAudio();
    if (!bgm) return;
    musicSeq++;
    clearTimeout(fadeTimer);
    fadeTimer = 0;
    if (curUrl !== wantUrl) {
      curUrl = wantUrl;
      bgm.src = wantUrl;
    }
    if (bgm.paused) {
      setGain(0, 0);
      tryPlay();
      setGain(BGM_VOL, 400);
    } else {
      setGain(BGM_VOL, 400);
    }
  }
  function music(Q) {
    var gid = Q && Q.gid ? Q.gid : (R && R.g ? R.g.id : '');
    var url = Q && gid ? mediaPre(gid, Q.song) : '';
    var srcEl = $('songSrc');
    if (srcEl) srcEl.hidden = !url;
    if (!url) {
      wantUrl = '';
      musicStop();
      return;
    }
    wantUrl = url;
    ensureAudio();
    if (!bgm) return;
    var seq = ++musicSeq;
    clearTimeout(fadeTimer);
    fadeTimer = 0;
    if (curUrl === url) {
      if (!bgm.paused) {
        setGain(BGM_VOL, 400);
        return;
      }
      if (!muted && shouldPlay()) {
        setGain(0, 0);
        tryPlay();
        setGain(BGM_VOL, 400);
      }
      return;
    }
    if (curUrl && !bgm.paused && !muted && shouldPlay()) {
      setGain(0, 250);
      fadeTimer = setTimeout(function () {
        fadeTimer = 0;
        if (seq !== musicSeq || !bgm) return;
        curUrl = url;
        bgm.src = url;
        if (!muted && shouldPlay()) {
          tryPlay();
          setGain(BGM_VOL, 400);
        }
      }, 250);
      return;
    }
    curUrl = url;
    bgm.src = url;
    if (!muted && shouldPlay()) {
      setGain(0, 0);
      tryPlay();
      setGain(BGM_VOL, 400);
    }
  }
  var SFX_CUES = {
    ok: { type: 'triangle', vol: SFX_OK_VOL, notes: [[880, 0, 0.12], [1318.5, 0.08, 0.22]] },
    bad: { type: 'square', vol: SFX_BAD_VOL, notes: [[196, 0, 0.16], [146.8, 0.13, 0.26]] },
    line: { type: 'triangle', vol: 0.16, notes: [[1046.5, 0.18, 0.14], [1318.5, 0.25, 0.14], [1568, 0.32, 0.24]] },
    combo: { type: 'sine', vol: 0.14, notes: [[880, 0.36, 0.22, 1760], [1318.5, 0.42, 0.2, 2093]] },
    heart: { type: 'sine', vol: 0.15, notes: [[523.25, 0.42, 0.16], [659.25, 0.52, 0.24]] },
    win: { type: 'triangle', vol: 0.18, notes: [[523.25, 0, 0.13], [659.25, 0.09, 0.13], [783.99, 0.18, 0.14], [1046.5, 0.28, 0.32]] },
    over: { type: 'triangle', vol: 0.16, notes: [[392, 0, 0.16], [349.23, 0.14, 0.16], [311.13, 0.28, 0.28, 261.63]] }
  };
  function sfx(cue) {
    if (muted) return;
    var key = cue === true ? 'ok' : cue === false ? 'bad' : cue;
    var cfg = SFX_CUES[key];
    if (!cfg) return;
    try {
      ensureAudio();
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!actx && !sctx && AC) {
        try { sctx = new AC(); } catch (e) { sctx = null; }
      }
      var ctx = actx || sctx;
      if (!ctx || ctx.state === 'closed') return;
      if (ctx.state !== 'running') attempt(function () { return ctx.resume(); }).catch(noop);
      var now = ctx.currentTime;
      cfg.notes.forEach(function (n) {
        try {
          var o = ctx.createOscillator();
          var gn = ctx.createGain();
          var t0 = now + n[1];
          o.type = cfg.type;
          o.frequency.setValueAtTime(n[0], t0);
          if (n[3]) o.frequency.exponentialRampToValueAtTime(n[3], t0 + n[2]);
          gn.gain.setValueAtTime(0.0001, t0);
          gn.gain.exponentialRampToValueAtTime(cfg.vol, t0 + 0.012);
          gn.gain.exponentialRampToValueAtTime(0.0001, t0 + n[2]);
          o.connect(gn);
          gn.connect(ctx.destination);
          o.start(t0);
          o.stop(t0 + n[2] + 0.02);
        } catch (e) {}
      });
    } catch (e) {}
  }
  function toggleMute() {
    muteTouched = true;
    applyMute(!muted);
    sSet(KEY_MUTE, muted);
    if (!muted && wantUrl && shouldPlay()) {
      ensureAudio();
      if (bgm && bgm.paused) {
        setGain(0, 0);
        tryPlay();
        setGain(BGM_VOL, 400);
      }
    }
  }
  function onVisChange() {
    syncClock();
    if (doc.hidden) musicPause();
    else if (wantUrl && !muted && shouldPlay()) musicResume();
  }
  function onUnlock() {
    resumeActx();
    if (wantUrl && !muted && shouldPlay()) {
      ensureAudio();
      if (bgm && bgm.paused) {
        musicResume();
      }
    }
  }

  function clearConfetti() {
    clearTimeout(confettiTimer);
    confettiTimer = 0;
    if (confettiEl && confettiEl.parentNode) confettiEl.parentNode.removeChild(confettiEl);
    confettiEl = null;
  }
  function launchConfetti() {
    clearConfetti();
    if (reduce) return;
    var host = $('end');
    if (!host) return;
    var cols = ['var(--g2)', 'var(--g1)', '#22d3ee', '#8b5cf6', '#ec4899'];
    var wrap = el('div', 'confetti');
    wrap.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 80; i++) {
      var p = el('span', 'confetti-piece');
      var w = 6 + Math.random() * 5;
      var h = Math.random() < 0.25 ? w : 9 + Math.random() * 6;
      p.style.setProperty('--x', (3 + Math.random() * 94).toFixed(2) + '%');
      p.style.setProperty('--dx', ((Math.random() - 0.5) * 140).toFixed(1) + 'px');
      p.style.setProperty('--rot', ((Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540)).toFixed(0) + 'deg');
      p.style.setProperty('--rx', (360 + Math.random() * 540).toFixed(0) + 'deg');
      p.style.setProperty('--dur', (2.15 + Math.random() * 0.55).toFixed(2) + 's');
      p.style.setProperty('--del', (Math.random() * 0.32).toFixed(2) + 's');
      p.style.setProperty('--w', w.toFixed(1) + 'px');
      p.style.setProperty('--h', h.toFixed(1) + 'px');
      p.style.setProperty('--r', w === h ? '50%' : '2px');
      p.style.setProperty('--c', cols[i % cols.length]);
      wrap.appendChild(p);
    }
    host.appendChild(wrap);
    confettiEl = wrap;
    confettiTimer = setTimeout(clearConfetti, 3100);
  }
  function syncCombo(mul, pop, instant) {
    var c = $('combo');
    if (!c) return;
    comboSeq++;
    var seq = comboSeq;
    if (mul > 1) {
      c.removeAttribute('data-closing');
      c.setAttribute('data-mul', String(mul));
      setText(c, '🔥 x' + mul);
      c.hidden = false;
      if (pop && !reduce) replay(c, 'pop');
      else c.classList.remove('pop');
      return;
    }
    c.classList.remove('pop');
    if (instant || reduce) {
      c.hidden = true;
      c.removeAttribute('data-closing');
      c.textContent = '';
      return;
    }
    if (c.hidden || c.hasAttribute('data-closing')) return;
    c.setAttribute('data-closing', '');
    var done = function () {
      if (seq !== comboSeq) return;
      c.hidden = true;
      c.removeAttribute('data-closing');
      c.textContent = '';
    };
    var anims = typeof c.getAnimations === 'function' ? c.getAnimations() : [];
    if (anims.length) {
      Promise.allSettled(anims.map(function (a) { return a.finished; })).then(done);
    }
    setTimeout(done, 280);
  }
  function screen(name) {
    closeBoard();
    closeShop();
    closeRevive();
    scr = name;
    var els = doc.querySelectorAll('[data-screen]');
    for (var i = 0; i < els.length; i++) els[i].hidden = els[i].getAttribute('data-screen') !== name;
    if (name !== 'end') clearConfetti();
    if (name !== 'round') {
      soloSeq++;
      if (R && !R.over) {
        R.over = true;
        clearTimeout(R.timer);
      }
      wantUrl = '';
      musicStop();
    }
    closePicker(true);
    renderPowers();
    emit('screen', name);
    return scr;
  }

  function syncClock() {
    if (!R || R.over) return;
    var stop = (doc.hidden && R.mode !== 'race') || pickerOpen || ((boardOpen || shopOpen || reviveOpen) && R.mode !== 'race');
    if (stop && !R.pausedAt) R.pausedAt = clock();
    else if (!stop && R.pausedAt) {
      R.t0 += clock() - R.pausedAt;
      R.pausedAt = 0;
    }
  }
  function elapsed() { return Math.max(0, Math.round((R.pausedAt || clock()) - R.t0)); }

  function emit(evt) {
    var args = Array.prototype.slice.call(arguments, 1);
    (hooks[evt] || []).slice().forEach(function (fn) { call.apply(null, [fn].concat(args)); });
  }
  function launchPath() {
    try { return String((usion() && Usion.getLaunchParams && (Usion.getLaunchParams() || {}).path) || ''); } catch (e) { return ''; }
  }
  function runRoutes(path) {
    for (var i = 0; i < routes.length; i++) {
      try { if (routes[i](path || '') === true) return true; } catch (e) { root.setTimeout(function () { throw e; }); }
    }
    return false;
  }
  function menu() {
    if (!routed) {
      routed = true;
      if (runRoutes(launchPath())) return;
    }
    screen('menu');
  }
  function solo() {
    if (!routed) {
      routed = true;
      if (runRoutes(launchPath())) return Promise.resolve();
    }
    var seq = ++soloSeq;
    return Promise.all([autoGroup(), loadCount()]).then(function (res) {
      if (seq === soloSeq && res[0]) playSolo(res[0], res[1]);
    });
  }
  function playSolo(g, n) {
    var seq = ++soloSeq;
    var count = n != null ? validCount(n) : roundN;
    return loadAllSeen(g).then(function (seenIds) {
      if (seq !== soloSeq) return;
      var rnd = C.rng((Math.random() * 4294967296) >>> 0);
      var qs = C.round(g, C.pickRefs(g, seenIds, count, rnd), rnd);
      if (qs.length) startRound({ group: g, qs: qs, n: count, mode: 'solo' });
    });
  }
  function startRound(o) {
    o = o || {};
    var g = typeof o.group === 'string' ? groupById(o.group) : o.group;
    if (!g) return;
    var race = o.mode === 'race';
    if (!Array.isArray(o.qs) || !o.qs.length) {
      if (!race) playSolo(g, o.n);
      return;
    }
    var from = Math.max(0, Math.min(o.qs.length, o.from | 0));
    soloSeq++;
    if (R) {
      R.over = true;
      clearTimeout(R.timer);
    }
    R = {
      g: g, qs: o.qs, n: o.n != null ? validCount(o.n) : o.qs.length, mode: race ? 'race' : 'solo', onLine: o.onLine, onEnd: o.onEnd,
      i: from - 1, max: C.LIVES, lives: o.lives > 0 ? Math.min(C.LIVES, o.lives | 0) : C.LIVES,
      score: Math.max(0, o.score | 0), lines: Math.max(0, o.lines | 0), streak: Math.max(0, o.streak | 0),
      miss: false, x2: false, shield: false, filled: 0, used: [], lock: false, over: false, noPowers: !!o.noPowers, tag: o.tag || '',
      t0: 0, pausedAt: 0, timer: 0
    };
    screen('round');
    syncCombo(C.comboMul(R.streak), false, true);
    nextQ();
  }
  function nextQ() {
    R.i++;
    if (R.i >= R.qs.length) { finish(); return; }
    R.filled = 0;
    R.used = [];
    R.miss = false;
    R.shield = false;
    R.lock = false;
    R.t0 = clock();
    R.pausedAt = 0;
    syncClock();
    if (R.mode === 'solo') markSeen(R.qs[R.i].gid || R.g.id, R.qs[R.i].id);
    renderQ();
    renderHud();
  }
  function renderHud() {
    var Q = R && R.i >= 0 && R.i < R.qs.length ? R.qs[R.i] : null;
    var qg = Q && Q.gid ? groupById(Q.gid) : null;
    var g = qg || (R && R.g);
    setText($('chipName'), g ? g.name : '');
    paintAv($('chipAv'), g);
    $('chip').disabled = !!(R && R.mode === 'race');
    $('chip').style.visibility = g ? '' : 'hidden';
    $('chip').setAttribute('aria-label', (g ? g.name + ', ' : '') + t.pick);
    setText($('qn'), R ? Math.min(R.i + 1, R.qs.length) + '/' + R.qs.length : '');
    paintHearts($('hearts'), R ? R.lives : C.LIVES, R ? R.max : C.LIVES);
    setText($('score'), String(R ? R.score : 0));
    $('score').setAttribute('aria-label', t.score + ': ' + (R ? R.score : 0));
    if ($('shopBtn')) $('shopBtn').hidden = !!(R && R.mode === 'race');
    renderPowers();
  }
  function renderQ() {
    var Q = R.qs[R.i];
    var line = $('line');
    var tray = $('tray');
    setText($('songT'), Q.song);
    setText($('prev'), Q.prev);
    line.textContent = '';
    line.className = '';
    Q.shown.forEach(function (w) {
      line.appendChild(el('span', 'w', w));
      line.appendChild(doc.createTextNode(' '));
    });
    Q.answer.forEach(function (w, k) {
      line.appendChild(el('span', 'slot' + (k === 0 ? ' cur' : ''), ' '));
      if (k < Q.answer.length - 1) line.appendChild(doc.createTextNode(' '));
    });
    tray.textContent = '';
    Q.tiles.forEach(function (w, k) {
      var b = el('button', 'tile', w);
      b.type = 'button';
      b.setAttribute('data-i', String(k));
      b.style.animationDelay = k * 35 + 'ms';
      b.addEventListener('click', function () { tap(k, b); });
      tray.appendChild(b);
    });
    $('pop').classList.remove('go');
    $('pop').removeAttribute('data-mul');
    replay($('card'), 'in');
    $('stage').scrollTop = 0;
    music(Q);
  }
  function slots() { return $('line').querySelectorAll('.slot'); }
  function tap(k, b) {
    if (!R || R.over || R.lock || R.used[k] || reviveOpen || shopOpen) return;
    var Q = R.qs[R.i];
    if (C.tileOk(Q, R.filled, Q.tiles[k])) {
      var ss = slots();
      R.used[k] = true;
      b.classList.add('used');
      b.disabled = true;
      ss[R.filled].textContent = Q.answer[R.filled];
      ss[R.filled].className = 'slot on';
      R.filled++;
      sfx(true);
      if (R.filled < ss.length) ss[R.filled].className = 'slot cur';
      else lineDone();
      return;
    }
    if (b.classList.contains('bad')) return;
    if (R.mode === 'solo' && !R.noPowers && C.comboMul(R.streak) > 1 && !R.miss && !R.shield && shop && shop.inv && shop.inv.freeze > 0) {
      var nextF = C.shopUse(shop, 'freeze');
      if (nextF) {
        shop = nextF;
        saveShop();
        R.shield = true;
        showToast(t.toastFreeze);
      }
    }
    var hadMul = C.comboMul(R.streak) > 1 && !R.miss && !R.shield;
    sfx('bad');
    R.miss = true;
    if (!perks.god && !(perks.noLifeLoss && R.mode === 'solo' && !R.noPowers)) R.lives = Math.max(0, R.lives - 1);
    if (hadMul) syncCombo(1, false, false);
    replay(b, 'bad');
    clearTimeout(b._bad);
    b._bad = setTimeout(function () { b.classList.remove('bad'); }, 600);
    renderHud();
    var h = $('hearts').children[R.lives];
    if (h) {
      replay(h, 'lose');
      setTimeout(function () { h.classList.remove('lose'); }, 700);
    }
    if (R.lives <= 0) {
      if (R.mode === 'solo' && !R.noPowers && !R.reviveSeen) {
        R.reviveSeen = true;
        openRevive();
      }
      else lineLost();
    }
  }
  function lineDone() {
    var ms = elapsed();
    var r = R;
    var clean = !r.miss;
    var prevMul = C.comboMul(r.streak);
    r.streak = clean ? r.streak + 1 : (r.shield ? r.streak : 0);
    var mul = C.comboMul(r.streak);
    var pts = C.lineScore(ms, r.streak) * (r.x2 ? 2 : 1);
    var gained = clean && C.refills(r.streak) && r.lives < r.max;
    if (gained) r.lives++;
    r.lock = true;
    r.score += pts;
    r.lines++;
    $('line').className = 'win';
    $('pop').textContent = mul > 1 ? '+' + pts + ' x' + mul : '+' + pts;
    if (mul > 1) $('pop').setAttribute('data-mul', String(mul));
    else $('pop').removeAttribute('data-mul');
    replay($('pop'), 'go');
    renderHud();
    replay($('score'), 'bump');
    sfx('line');
    syncCombo(mul, mul > prevMul, false);
    if (mul > prevMul) sfx('combo');
    if (gained) {
      var gh = $('hearts').children[r.lives - 1];
      if (gh) {
        replay(gh, 'gain');
        setTimeout(function () { gh.classList.remove('gain'); }, 800);
      }
      sfx('heart');
    }
    call(r.onLine, r.i, true, ms, r.lives, clean);
    emit('line', { i: r.i, ok: true, ms: ms, clean: clean, score: r.score, lives: r.lives, tag: r.tag });
    r.timer = setTimeout(function () { if (R === r && !r.over) nextQ(); }, NEXT_MS);
  }
  function revealRest(then) {
    var ms = elapsed();
    var r = R;
    var Q = r.qs[r.i];
    var ss = slots();
    r.lock = true;
    r.streak = 0;
    syncCombo(1, false, false);
    for (var k = r.filled; k < ss.length; k++) {
      ss[k].textContent = Q.answer[k];
      ss[k].className = 'slot miss';
    }
    call(r.onLine, r.i, false, ms, r.lives, false);
    emit('line', { i: r.i, ok: false, ms: ms, clean: false, score: r.score, lives: r.lives, tag: r.tag });
    r.timer = setTimeout(function () { if (R === r && !r.over) then(); }, LOST_MS);
  }
  function lineLost() { revealRest(finish); }
  function skip() { if (R && !R.over && !R.lock && !reviveOpen && !shopOpen) revealRest(nextQ); }
  function finish() {
    var r = R;
    r.over = true;
    clearTimeout(r.timer);
    sfx(r.lives > 0 ? 'win' : 'over');
    var res = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      uid: userId, mode: r.mode, gid: r.g.id, n: r.n || r.qs.length, score: r.score, lives: r.lives, max: r.max || C.LIVES, lines: r.lines,
      answered: Math.min(r.i + 1, r.qs.length), total: r.qs.length,
      ids: r.qs.map(function (q) { return q.id; }), tag: r.tag
    };
    emit('finish', res);
    if (typeof r.onEnd === 'function') call(r.onEnd, res);
    else showEnd(res);
  }

  function showEnd(res) {
    if (!res) return;
    endRes = res;
    lbN = validCount(res.n);
    screen('end');
    $('end').scrollTop = 0;
    $('endQ').value = '';
    if ($('endShop')) $('endShop').hidden = res.mode === 'race';
    if ($('endMenu')) $('endMenu').hidden = res.mode === 'race';
    renderEnd();
    var maxL = res.max || C.LIVES;
    if (!(res.lives <= 0) && res.lines >= res.total && res.lives >= maxL) launchConfetti();
    countUp($('endScore'), res.score || 0);
    renderGrid($('endPk'), '', function (g) { pickSolo(g, roundN); });
    $('end').classList.toggle('noBoard', !!res.noBoard);
    $('saveRow').hidden = !!res.noBoard;
    if (current !== res && !res.noBoard) {
      current = res;
      renderSave();
      submitScore(res, function () { if (res === current) renderSave(); });
    }
    if (!res.noBoard) loadBoard();
    renderEndActs();
    renderModes();
    emit('end', res);
  }
  function renderEnd() {
    var r = endRes;
    if (!r) return;
    var g = groupById(r.gid);
    var out = r.lives <= 0;
    var maxL = r.max || C.LIVES;
    setText($('endHead'), out ? t.out : r.lines >= r.total && r.lives >= maxL ? t.perfect : t.done);
    $('endHead').className = out ? 'out' : '';
    setText($('endName'), g ? g.name : '');
    paintAv($('endAv'), g);
    paintHearts($('endHearts'), r.lives, maxL);
    setText($('endLines'), r.lines + '/' + r.total + ' ' + t.lines);
    renderSave();
  }
  function saveText(st, a) {
    return { saving: t.saving, saved: t.saved, failed: t.failed, guest: t.guest }[st] || '';
  }
  function renderSave() {
    var st = (current && current.saveState) || '';
    setText($('saveText'), saveText(st, current && current.saveInfo));
    $('saveRow').className = 'save ' + st;
    $('retry').hidden = !(st === 'failed' || st === 'guest');
  }
  function countUp(e, to) {
    var seq = ++countSeq;
    if (reduce || to <= 0) { setText(e, String(to)); return; }
    var t0 = clock();
    setText(e, '0');
    (function step() {
      if (seq !== countSeq) return;
      var k = Math.min(1, (clock() - t0) / 800);
      setText(e, String(Math.round(to * (1 - Math.pow(1 - k, 3)))));
      if (k < 1) root.requestAnimationFrame(step);
    })();
  }

  function boardScore(r) {
    return Math.round((r.score || 0) * C.ROUND / Math.max(1, r.total || r.n || C.ROUND));
  }
  function pendingOf(res) {
    return { id: res.id, uid: res.uid, score: res.score, lines: res.lines, gid: res.gid, n: res.n || res.total || C.ROUND, total: res.total || res.n || C.ROUND };
  }
  function writePending(res) {
    return sGet(KEY_PEND).then(function (p) {
      if (p && p.uid === res.uid && p.id !== res.id && typeof p.score === 'number' && boardScore(p) >= boardScore(res)) return;
      return sSet(KEY_PEND, pendingOf(res));
    });
  }
  function clearPendingAfter(res) {
    return sGet(KEY_PEND).then(function (p) {
      if (!p) return;
      if (p.id === res.id || !(boardScore(p) > boardScore(res))) return sSet(KEY_PEND, null);
      flushPending();
    });
  }
  function submit(res) {
    if (!lbApi('submit')) return Promise.reject({ code: 'UNAVAILABLE' });
    return timed(attempt(function () {
      return Usion.leaderboard.submit(boardScore(res), { lines: res.lines, singer: res.gid, n: res.total || res.n || C.ROUND, score: res.score });
    }), 15000).then(function (a) {
      return a && a.success === true ? a : Promise.reject({ code: 'NOT_ACKED' });
    });
  }
  function saveNote(res, s, a) {
    res.saveState = s;
    if (a) res.saveInfo = a;
    call(res.onSave, s, res.saveInfo || null);
  }
  function recordBest(res) {
    if (!res || res.rec || !(res.score > 0) || !userId || /^guest_/.test(userId)) return;
    var score = Math.round(res.score);
    if (!(score > 0 && score <= 100000)) return;
    var cf = cloudFriends(false);
    var cs = cloudShared(true);
    if (!cf || !cs) return;
    var n = validCount(res.n);
    var fKey = 'best:' + n;
    var sKey = 'top:' + n;
    res.rec = true;
    try {
      var fP = timed(attempt(function () { return cf.get(fKey); }), 8000).then(function (v) {
        var prev = v && typeof v === 'object' ? cleanScore(v.s) : 0;
        if (prev >= score) return;
        return timed(attempt(function () { return cf.set(fKey, { s: score }); }), 8000);
      });
      var sP = timed(attempt(function () { return cs.get(sKey); }), 8000).then(function (raw) {
        var list = sanitiseTop(raw, n);
        for (var i = 0; i < list.length; i++) {
          if (list[i].u === userId && list[i].s >= score) return;
        }
        var me = myProfile();
        var next = list.filter(function (x) { return x.u !== userId; });
        next.push({ u: userId, n: me.name, s: score });
        next = sanitiseTop(next, n);
        var inTop = false;
        for (var j = 0; j < next.length; j++) {
          if (next[j].u === userId) { inTop = true; break; }
        }
        if (!inTop) return;
        return timed(attempt(function () { return cs.set(sKey, next); }), 8000);
      });
      Promise.all([fP, sP]).then(function () {
        if (scr === 'end' && boardN() === n) loadBoard();
      }, function () {
        res.rec = false;
      });
    } catch (e) {
      res.rec = false;
    }
  }
  function submitScore(res, onSave) {
    recordBest(res);
    if (!res || !(res.score > 0)) return;
    if (typeof onSave === 'function') res.onSave = onSave;
    if (res.saved || res.busy) { call(res.onSave, res.saveState, res.saveInfo || null); return; }
    if (!res.pend) {
      saveNote(res, lbApi('submit') ? 'saving' : 'failed');
      res.pend = writePending(res);
      emit('score', res);
    }
    res.pend.then(function () { saveRun(res); });
  }
  function saveRun(res) {
    if (!res || res.saved || res.busy) return;
    if (!lbApi('submit')) { saveNote(res, 'failed'); return; }
    res.busy = true;
    saveNote(res, 'saving');
    submit(res).then(function (a) {
      res.busy = false;
      res.saved = true;
      saveNote(res, 'saved', a);
      clearPendingAfter(res);
      if (res === current && scr === 'end') loadBoard();
    }, function (e) {
      res.busy = false;
      saveNote(res, e && e.code === 'AUTH_REQUIRED' ? 'guest' : 'failed');
    });
  }
  function flushPending() {
    if (flushing || !userId || /^guest_/.test(userId) || !lbApi('submit')) return;
    flushing = true;
    var done = function () { flushing = false; };
    sGet(KEY_PEND).then(function (p) {
      if (!p || p.uid !== userId || typeof p.score !== 'number' || (current && p.id === current.id)) return;
      return submit(p).then(function () { return clearPendingAfter(p); });
    }).then(done, done);
  }

  function msgEl(s, retry) {
    var m = el('div', 'msg');
    m.appendChild(el('span', '', s));
    if (retry) {
      var b = el('button', 'btn2', t.retry);
      b.type = 'button';
      b.addEventListener('click', loadBoard);
      m.appendChild(b);
    }
    return m;
  }
  function boardMsg(s, retry) {
    var box = $('lb');
    box.textContent = '';
    box.appendChild(msgEl(s, retry));
  }
  function openProfile(id) {
    var u = usion();
    try { if (id && u && u.user && typeof u.user.openProfile === 'function') Usion.user.openProfile(id); } catch (e) {}
  }
  function boardRow(o) {
    var row = el(o.me ? 'div' : 'button', 'row' + (o.me ? ' me' : ''));
    var name = o.name || '—';
    var av;
    if (typeof o.avatar === 'string' && /^https?:/.test(o.avatar)) {
      av = el('img', 'av');
      av.src = o.avatar;
      av.alt = '';
      av.draggable = false;
      av.onerror = function () { av.style.visibility = 'hidden'; };
    } else {
      av = el('span', 'av', name.charAt(0).toUpperCase());
      av.setAttribute('aria-hidden', 'true');
    }
    row.appendChild(el('span', 'rk', String(o.rank)));
    row.appendChild(av);
    row.appendChild(el('span', 'nm', o.me && !o.name ? t.me : name));
    row.appendChild(el('span', 'sc', String(o.score)));
    var rowUid = o.id || (o.me ? userId : '');
    if (rowUid) row.setAttribute('data-uid', rowUid);
    emit('row', row, rowUid || '');
    if (!o.me) {
      row.type = 'button';
      row.setAttribute('aria-label', o.rank + '. ' + name + ', ' + o.score);
      row.addEventListener('click', function () { openProfile(o.id); });
    }
    return row;
  }
  function loadBoard() {
    var seq = ++boardSeq;
    var which = tab;
    var n = boardN();
    var box = $('lb');
    $('tabF').setAttribute('aria-selected', String(which === 'friends'));
    $('tabG').setAttribute('aria-selected', String(which === 'global'));
    var bs = $('lbCounts').querySelectorAll('button[data-n]');
    for (var i = 0; i < bs.length; i++) {
      bs[i].setAttribute('aria-checked', String(Number(bs[i].getAttribute('data-n')) === n));
    }
    var cf = which === 'friends' ? cloudFriends(true) : null;
    var cs = which === 'global' ? cloudShared(false) : null;
    if (which === 'friends' ? !cf : !cs) { boardMsg(t.error, true); return; }
    boardMsg(t.loading);
    if (which === 'friends') {
      var key = 'best:' + n;
      timed(attempt(function () {
        return Promise.all([cf.list(key), cf.get(key)]);
      }), 10000).then(function (res) {
        if (seq !== boardSeq) return;
        var list = Array.isArray(res && res[0]) ? res[0] : [];
        var mine = res && res[1];
        var rows = [];
        for (var j = 0; j < list.length; j++) {
          var e = list[j];
          if (!e || typeof e !== 'object') continue;
          var id = typeof e.userId === 'string' ? e.userId.trim() : '';
          var sc = e.value && typeof e.value === 'object' ? cleanScore(e.value.s) : 0;
          if (!id || !sc || sc > C.maxScore(n) * 2 || (userId && id === userId)) continue;
          rows.push({ me: false, id: id, name: cleanStr(e.name, 40), avatar: cleanAv(e.avatar), score: sc });
        }
        var myScore = mine && typeof mine === 'object' ? cleanScore(mine.s) : 0;
        if (myScore) {
          var prof = myProfile();
          rows.push({ me: true, id: userId, name: prof.name, avatar: prof.avatar, score: myScore });
        }
        rows.sort(function (a, b) { return b.score - a.score; });
        rows = rows.slice(0, 20);
        if (!rows.length) { boardMsg(t.empty); return; }
        box.textContent = '';
        rows.forEach(function (r, idx) {
          r.rank = idx + 1;
          box.appendChild(boardRow(r));
        });
      }, function () {
        if (seq === boardSeq) boardMsg(t.error, true);
      });
      return;
    }
    timed(attempt(function () {
      return cs.get('top:' + n);
    }), 10000).then(function (raw) {
      if (seq !== boardSeq) return;
      var list = sanitiseTop(raw, n).slice(0, 10);
      if (!list.length) { boardMsg(t.empty); return; }
      box.textContent = '';
      list.forEach(function (e, idx) {
        box.appendChild(boardRow({ me: !!(userId && e.u === userId), id: e.u, name: e.n, avatar: userId && e.u === userId ? myProfile().avatar : '', rank: idx + 1, score: e.s }));
      });
    }, function () {
      if (seq === boardSeq) boardMsg(t.error, true);
    });
  }
  function showTab(w) {
    if (tab === w) return;
    tab = w;
    loadBoard();
  }

  function checkBadge() {
    var s = el('span', 'ck');
    s.setAttribute('aria-hidden', 'true');
    var svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    var path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M3.2 8.4l3.1 3.1 6.5-6.8');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2.6');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    s.appendChild(svg);
    return s;
  }
  function togglePick(g, b) {
    var at = pickerSel.indexOf(g.id);
    if (at >= 0) pickerSel.splice(at, 1);
    else {
      if (pickerSel.length >= 20) return;
      pickerSel.push(g.id);
    }
    var on = at < 0;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    renderPickerFoot();
  }
  function unpick(id) {
    var at = pickerSel.indexOf(id);
    if (at >= 0) pickerSel.splice(at, 1);
    var bs = doc.querySelectorAll('#pkList .sg');
    for (var i = 0; i < bs.length; i++) {
      if (bs[i].getAttribute('data-gid') === id) {
        bs[i].classList.remove('on');
        bs[i].setAttribute('aria-pressed', 'false');
      }
    }
    renderPickerFoot();
  }
  function renderSel() {
    var box = $('pkSel');
    var prev = box.children.length;
    box.textContent = '';
    pickerSel.forEach(function (id) {
      var g = groupById(id);
      if (!g) return;
      var b = el('button', 'selc');
      var av = el('span', 'av');
      var svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      var path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      b.type = 'button';
      b.setAttribute('data-gid', id);
      b.setAttribute('aria-label', g.name + ', ' + t.unpick);
      av.setAttribute('aria-hidden', 'true');
      paintAv(av, g);
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      path.setAttribute('d', 'M6 6l12 12M18 6L6 18');
      path.setAttribute('stroke', 'currentColor');
      path.setAttribute('stroke-width', '2.6');
      path.setAttribute('stroke-linecap', 'round');
      svg.appendChild(path);
      b.appendChild(av);
      b.appendChild(el('span', 'nm', g.name));
      b.appendChild(svg);
      b.addEventListener('click', function () { unpick(id); });
      box.appendChild(b);
    });
    box.hidden = pickerSel.length === 0;
    if (box.children.length > prev) box.scrollLeft = box.scrollWidth;
  }
  function renderGrid(box, q, onPick, curId, opts) {
    var multi = !!(opts && opts.multi);
    var query = String(q || '').trim().toLowerCase();
    var cur = curId !== undefined ? curId : R && R.g ? R.g.id : '';
    var any = false;
    box.textContent = '';
    [[t.packs, 'pack'], [t.intl, 'intl'], [t.singers, 'mn']].forEach(function (sec) {
      var list = SORTED.filter(function (g) {
        var kind = g.pack ? 'pack' : g.intl ? 'intl' : 'mn';
        return kind === sec[1] && (!query || String(g.name).toLowerCase().indexOf(query) >= 0);
      });
      if (!list.length) return;
      any = true;
      var grid = el('div', 'grid');
      box.appendChild(el('h4', '', sec[0]));
      list.forEach(function (g) {
        var on = multi ? pickerSel.indexOf(g.id) >= 0 : g.id === cur;
        var b = el('button', 'sg' + (multi ? (on ? ' on' : '') : (on ? ' cur' : '')));
        var av = el('span', 'av');
        b.type = 'button';
        b.setAttribute('data-gid', g.id);
        if (multi) b.setAttribute('aria-pressed', String(on));
        av.setAttribute('aria-hidden', 'true');
        paintAv(av, g);
        b.appendChild(av);
        if (multi) b.appendChild(checkBadge());
        b.appendChild(el('span', 'nm' + (/[^\s.,()]{11,}/.test(g.name) ? ' sm' : ''), g.name));
        b.addEventListener('click', function () {
          if (multi) togglePick(g, b);
          else onPick(g);
        });
        grid.appendChild(b);
      });
      box.appendChild(grid);
    });
    if (!any) box.appendChild(el('p', 'none', t.none));
  }
  function renderPickerFoot() {
    var bs = $('pkCounts').querySelectorAll('button[data-n]');
    for (var i = 0; i < bs.length; i++) {
      var n = Number(bs[i].getAttribute('data-n'));
      bs[i].setAttribute('aria-checked', String(n === pickerN));
    }
    var k = pickerSel.length;
    var go = $('pkGo');
    go.disabled = k === 0;
    setText(go, k > 0 ? t.start + ' (' + k + ')' : t.start);
    renderSel();
  }
  function pickSolo(g, n) {
    var count = n != null ? validCount(n) : roundN;
    nTouched = true;
    roundN = count;
    sSet(KEY_LAST, g.id);
    sSet(KEY_N, count);
    playSolo(g, count);
  }
  function openPicker(onPick, curId, curN) {
    pickCb = typeof onPick === 'function' ? onPick : pickSolo;
    var initId = curId !== undefined ? curId : (R && R.g ? R.g.id : '');
    var initG = initId ? groupById(initId) : null;
    pickerSel = initG ? sourceGids(initG).slice(0, 20) : [];
    pickerN = validCount(curN !== undefined ? curN : roundN);
    pickerOpen = true;
    $('pkQ').value = '';
    renderGrid($('pkList'), '', null, null, { multi: true });
    renderPickerFoot();
    renderModes();
    $('pkList').scrollTop = 0;
    $('picker').hidden = false;
    syncClock();
    musicStop();
  }
  function closePicker(skipMusic) {
    if (!pickerOpen) return;
    pickerOpen = false;
    $('picker').hidden = true;
    syncClock();
    if (!skipMusic && wantUrl && !muted && shouldPlay()) musicResume();
  }
  function confirmPicker() {
    if (!pickerSel.length) return;
    var g = groupById(pickerSel.join('+'));
    if (!g) return;
    var n = pickerN;
    var cb = pickCb;
    closePicker(true);
    call(cb, g, n);
  }
  function openBoard() {
    if (boardOpen || !boardEl) return;
    boardOpen = true;
    $('boardBody').appendChild(boardEl);
    $('boardDlg').hidden = false;
    syncClock();
    lbN = validCount(R && !R.over ? R.n : endRes ? endRes.n : roundN);
    loadBoard();
  }
  function closeBoard() {
    if (!boardOpen) return;
    boardOpen = false;
    $('boardDlg').hidden = true;
    boardNext.parentNode.insertBefore(boardEl, boardNext);
    syncClock();
  }

  function shopItem(id) {
    for (var i = 0; i < SHOP.length; i++) {
      if (SHOP[i].id === id) return SHOP[i];
    }
    return null;
  }
  function saveShop() {
    shopDirty = true;
    var p = sSet(KEY_SHOP, shop);
    emit('shop', shop.inv);
    return p;
  }
  function addShopItem(spec) {
    if (!spec || !C.shopRegister(spec.id) || shopItem(spec.id)) return false;
    SHOP.push(spec);
    if (shop && shop.inv && !(spec.id in shop.inv)) shop.inv[spec.id] = 0;
    if (shopOpen) renderShop();
    return true;
  }
  function shopCount(id) { return shop && shop.inv ? (shop.inv[id] | 0) : 0; }
  function shopTake(id) {
    var next = C.shopUse(shop, id);
    if (!next) return false;
    shop = next;
    saveShop();
    renderPowers();
    if (shopOpen) renderShop();
    return true;
  }
  function modeBtn(m, inPicker) {
    var b = el('button', 'btn2 mode');
    b.type = 'button';
    b.setAttribute('data-mode', m.id);
    if (m.ic) b.appendChild(svgIcon(m.ic));
    b.appendChild(el('span', '', t[m.labelKey] || m.labelKey));
    b.addEventListener('click', function () {
      var cb = pickCb;
      if (inPicker) closePicker(true);
      call(m.run);
      if (inPicker) {
        addBack(cb);
        root.setTimeout(function () { addBack(cb); }, 350);
      }
    });
    return b;
  }
  function addBack(cb) {
    if (pickerOpen) return;
    var ds = doc.querySelectorAll('[role="dialog"]');
    var d = null;
    for (var i = ds.length - 1; i >= 0; i--) {
      if (ds[i].id !== 'picker' && !ds[i].hidden && ds[i].getClientRects().length) { d = ds[i]; break; }
    }
    var sh = d && d.querySelector('.sh');
    if (!sh || sh.querySelector('.backPk')) return;
    var x = sh.querySelector('.x');
    var b = el('button', 'x backPk');
    b.type = 'button';
    b.setAttribute('aria-label', t.back);
    var svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    var path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', 'M15 5l-7 7 7 7');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2.6');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    b.appendChild(svg);
    b.addEventListener('click', function () {
      if (b.parentNode) b.parentNode.removeChild(b);
      if (x) x.click();
      else d.hidden = true;
      openPicker(cb);
    });
    if (x) x.addEventListener('click', function () { if (b.parentNode) b.parentNode.removeChild(b); }, { once: true });
    sh.insertBefore(b, sh.firstChild);
  }
  function renderModes() {
    [['pkModes', true], ['endModes', false], ['menuModes', false]].forEach(function (x) {
      var box = $(x[0]);
      if (!box) return;
      box.textContent = '';
      modes.forEach(function (m) { box.appendChild(modeBtn(m, x[1])); });
      box.hidden = !modes.length;
    });
  }
  function renderEndActs() {
    var box = $('endActs');
    if (!box) return;
    box.textContent = '';
    var res = endRes;
    endActs.forEach(function (a) {
      if (!res || (typeof a.when === 'function' && !a.when(res))) return;
      var b = el('button', 'btn2 act' + (a.cls ? ' ' + a.cls : ''), t[a.labelKey] || a.labelKey);
      b.type = 'button';
      b.setAttribute('data-act', a.id);
      b.addEventListener('click', function () { call(a.run, res, b); });
      box.appendChild(b);
    });
    box.hidden = !box.children.length;
  }
  function roundFromIds(g, list, seed) {
    if (typeof g === 'string') g = groupById(g);
    if (!g || !Array.isArray(list)) return [];
    var at = {};
    g.songs.forEach(function (song, s) { song.x.forEach(function (x, e) { at[x[0]] = { s: s, e: e, id: x[0] }; }); });
    var refs = list.map(function (id) { return at[id]; }).filter(Boolean);
    return C.round(g, refs, C.rng((seed >>> 0) || 1));
  }
  function removePend(state, tok) {
    var next = C.shopClean(state);
    next.pend = next.pend.filter(function (p) {
      return typeof p === 'string' ? p !== tok : p.tok !== tok;
    });
    return next;
  }
  function walletApi() {
    var u = usion();
    return hostReady && u && u.wallet ? u.wallet : null;
  }
  function renderBalance() {
    var b = $('shopBal');
    if (!b) return;
    b.hidden = balance == null;
    setText(b, balance != null ? balance + ' ' + t.credits : '');
  }
  function wireWallet() {
    var w = walletApi();
    if (!w || walletWired) return;
    if (typeof w.onBalanceChange === 'function') {
      walletWired = true;
      try {
        w.onBalanceChange(function (b) {
          var val = typeof b === 'number' ? b : (b && typeof b.balance === 'number' ? b.balance : null);
          if (typeof val === 'number' && isFinite(val)) {
            balance = val;
            renderBalance();
          } else refreshBalance();
        });
      } catch (e) {}
    }
  }
  function refreshBalance() {
    wireWallet();
    var w = walletApi();
    if (!w || typeof w.getBalance !== 'function') {
      balance = null;
      renderBalance();
      return;
    }
    attempt(function () { return w.getBalance(); }).then(function (b) {
      var val = typeof b === 'number' ? b : (b && typeof b.balance === 'number' ? b.balance : null);
      if (typeof val === 'number' && isFinite(val)) {
        balance = val;
        renderBalance();
      }
    }, noop);
  }
  function postSettle(tok) {
    var ac = typeof AbortController === 'function' ? new AbortController() : null;
    var p = root.fetch(SETTLE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receipt_token: tok }),
      signal: ac ? ac.signal : undefined
    }).then(function (r) {
      if (!r.ok) return Promise.reject({ code: 'HTTP_' + r.status });
      return r.json();
    });
    return timed(p, 15000).catch(function (e) {
      if (ac) try { ac.abort(); } catch (err) {}
      return Promise.reject(e);
    });
  }
  function settleReceipt(tok, item, qty) {
    if (!tok || settling[tok]) return Promise.resolve({ ok: false, busy: true });
    if (shop.done.indexOf(tok) >= 0) {
      shop = removePend(shop, tok);
      saveShop();
      return Promise.resolve({ ok: true, outcome: 'already_settled' });
    }
    settling[tok] = true;
    return postSettle(tok).then(function (res) {
      delete settling[tok];
      var out = res && res.outcome;
      if (out === 'settled' || out === 'already_settled') {
        shop = C.shopGrant(shop, tok, item, qty);
        saveShop();
        renderPowers();
        renderShop();
        renderRevive();
        refreshBalance();
        return { ok: true, outcome: out };
      }
      if (out === 'already_refunded') {
        shop = removePend(shop, tok);
        saveShop();
        renderPowers();
        renderShop();
        renderRevive();
        return { ok: false, outcome: out, msg: t.payRefund };
      }
      return { ok: false, outcome: 'pending', msg: t.payPend };
    }, function () {
      delete settling[tok];
      return { ok: false, outcome: 'pending', msg: t.payPend };
    });
  }
  function retryPendingShop() {
    var list = shop && Array.isArray(shop.pend) ? shop.pend.slice() : [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p && typeof p === 'object' && p.tok && p.item && p.qty) {
        settleReceipt(p.tok, p.item, p.qty);
      }
    }
  }
  function loadShop() {
    var seq = ++shopSeq;
    shopDirty = false;
    var local = lsGet(KEY_SHOP);
    shop = C.shopClean(local);
    renderPowers();
    renderShop();
    renderRevive();
    sGet(KEY_SHOP, FAST_MS).then(function (v) {
      if (seq !== shopSeq) return;
      if (!shopDirty && v != null) {
        shop = C.shopClean(v);
        renderPowers();
        renderShop();
        renderRevive();
      }
      retryPendingShop();
    });
  }
  function setShopNote(msg) {
    var n = $('shopNote');
    if (n) setText(n, msg || '');
  }
  function buy(itemId) {
    var spec = shopItem(itemId);
    if (!spec) return Promise.resolve({ ok: false });
    var gid = spec.grant || spec.id;
    if (perks.freeBuy) {
      shop = C.shopGrant(shop, 'admin-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), gid, spec.qty);
      saveShop();
      renderPowers();
      renderShop();
      renderRevive();
      return Promise.resolve({ ok: true, outcome: 'settled' });
    }
    var w = walletApi();
    if (!w || typeof w.requestPayment !== 'function' || !userId || /^guest_/.test(userId)) {
      setShopNote(t.shopAuth);
      return Promise.resolve({ ok: false, msg: t.shopAuth });
    }
    if (buying[itemId]) return buying[itemId].promise;
    var waiting = shop.pend.filter(function (p) { return p && p.item === gid && p.qty === spec.qty && p.tok; })[0];
    if (waiting) {
      var held = { key: '', promise: null };
      buying[itemId] = held;
      setShopNote('');
      renderShop();
      renderRevive();
      held.promise = settleReceipt(waiting.tok, waiting.item, waiting.qty).then(function (sres) {
        delete buying[itemId];
        if (!sres.ok && sres.msg) setShopNote(sres.msg);
        renderShop();
        renderRevive();
        return sres;
      });
      return held.promise;
    }
    var key = 'ubm-' + userId + '-' + itemId + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var reason = 'Үгээ бүү март: ' + t[spec.nameKey] + (spec.grant ? ' ' + t.pack : '');
    var entry = { key: key, promise: null };
    buying[itemId] = entry;
    setShopNote('');
    renderShop();
    renderRevive();
    entry.promise = attempt(function () {
      return w.requestPayment(spec.price, reason, { idempotencyKey: entry.key });
    }).then(function (res) {
      if (!res || res.success === false || typeof res.receiptToken !== 'string' || !res.receiptToken) {
        delete buying[itemId];
        setShopNote(t.payFail);
        renderShop();
        renderRevive();
        return { ok: false, msg: t.payFail };
      }
      if (typeof res.newBalance === 'number' && isFinite(res.newBalance)) {
        balance = res.newBalance;
        renderBalance();
      }
      var tok = res.receiptToken;
      if (shop.done.indexOf(tok) < 0) {
        var hasP = shop.pend.some(function (p) { return p && p.tok === tok; });
        if (!hasP) {
          shop = C.shopClean(shop);
          shop.pend.push({ tok: tok, item: gid, qty: spec.qty });
          saveShop();
        }
      }
      return settleReceipt(tok, gid, spec.qty).then(function (sres) {
        delete buying[itemId];
        if (!sres.ok && sres.msg) setShopNote(sres.msg);
        renderShop();
        renderRevive();
        return sres;
      });
    }, function () {
      delete buying[itemId];
      setShopNote(t.payFail);
      renderShop();
      renderRevive();
      return { ok: false, msg: t.payFail };
    });
    return entry.promise;
  }
  function svgIcon(id) {
    var s = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    var u = doc.createElementNS('http://www.w3.org/2000/svg', 'use');
    s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }
  function shopCat(spec) {
    return spec.cat || (/^skin_/.test(spec.id) ? 'skin' : /^vip/.test(spec.id) ? 'vip' : 'power');
  }
  function renderShopTabs(cats) {
    var box = $('shopTabs');
    if (!box) return;
    var bs = box.querySelectorAll('button[data-cat]');
    var shown = 0;
    for (var i = 0; i < bs.length; i++) {
      var c = bs[i].getAttribute('data-cat');
      bs[i].hidden = !cats[c];
      if (cats[c]) shown++;
      bs[i].setAttribute('aria-selected', String(c === shopTab));
    }
    box.hidden = shown < 2;
    box.style.gridTemplateColumns = 'repeat(' + Math.max(1, shown) + ',1fr)';
    setText($('shopSub'), t['sub_' + shopTab] || '');
  }
  function renderShop(focusItem) {
    var list = $('shopList');
    if (!list) return;
    renderBalance();
    list.textContent = '';
    var flashEl = null;
    var cats = {};
    SHOP.forEach(function (sp) { if (typeof sp.when !== 'function' || sp.when()) cats[shopCat(sp)] = true; });
    if (focusItem && shopItem(focusItem)) shopTab = shopCat(shopItem(focusItem));
    if (!cats[shopTab]) shopTab = 'power';
    renderShopTabs(cats);
    for (var i = 0; i < SHOP.length; i++) {
      if (typeof SHOP[i].when === 'function' && !SHOP[i].when()) continue;
      (function (spec) {
        var row = el('div', 'item' + (spec.grant ? ' pack' : ''));
        var ic = el('span', 'itIc');
        var tx = el('span', 'itTx');
        var have = spec.grant ? 0 : shop.inv[spec.id] | 0;
        var own = el('span', 'itOwn', '×' + have);
        var btn = el('button', 'buy', String(spec.price));
        row.setAttribute('data-item', spec.id);
        row.setAttribute('data-cat', shopCat(spec));
        row.hidden = shopCat(spec) !== shopTab;
        own.setAttribute('data-l', t.have);
        own.hidden = have <= 0;
        ic.appendChild(svgIcon(spec.ic));
        if (spec.unlock && have > 0) {
          own.textContent = '✓';
          btn.disabled = true;
        }
        tx.appendChild(el('b', '', t[spec.nameKey] + (spec.grant ? ' · ' + t.pack : '')));
        tx.appendChild(el('small', '', t[spec.descKey] + (spec.qty > 1 ? ' · ' + spec.qty + ' ' + t.pcs : '')));
        btn.type = 'button';
        btn.setAttribute('aria-label', t.buy + ' ' + t[spec.nameKey] + ', ' + spec.price);
        if (buying[spec.id]) {
          btn.disabled = true;
          btn.classList.add('busy');
        }
        btn.addEventListener('click', function () { buy(spec.id); });
        row.appendChild(ic);
        row.appendChild(tx);
        row.appendChild(own);
        row.appendChild(btn);
        list.appendChild(row);
        if (focusItem && focusItem === spec.id) flashEl = row;
      })(SHOP[i]);
    }
    if (flashEl) {
      if (typeof flashEl.scrollIntoView === 'function') flashEl.scrollIntoView({ block: 'nearest' });
      replay(flashEl, 'flash');
      clearTimeout(shopFlashTimer);
      shopFlashTimer = setTimeout(function () { flashEl.classList.remove('flash'); }, 1200);
    }
  }
  function openShop(focusItem) {
    if (shopOpen) return;
    if (scr === 'round' && R && R.mode === 'race') return;
    shopOpen = true;
    shopTab = 'power';
    setShopNote('');
    renderShop(focusItem);
    $('shopDlg').hidden = false;
    syncClock();
    refreshBalance();
  }
  function closeShop() {
    if (!shopOpen) return;
    shopOpen = false;
    $('shopDlg').hidden = true;
    syncClock();
  }
  function renderPowers() {
    var bar = $('powers');
    if (!bar) return;
    var show = !!(scr === 'round' && R && R.mode === 'solo' && !R.over && !R.noPowers);
    bar.hidden = !show;
    if (!show) return;
    var bs = bar.querySelectorAll('button.pw');
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      var id = b.getAttribute('data-pw');
      var cnt = shop && shop.inv ? (shop.inv[id] | 0) : 0;
      var cntEl = b.querySelector('.pwN');
      if (cntEl) setText(cntEl, String(cnt));
      b.classList.toggle('empty', cnt <= 0);
      b.classList.toggle('on', (id === 'x2' && !!R.x2) || (id === 'freeze' && cnt > 0));
      var dis = false;
      if (id === 'x2' && R.x2) dis = true;
      else if (id === 'extra' && R.max >= 4) dis = true;
      else if (cnt > 0) {
        if (R.lock || R.over) dis = true;
        else if (id === 'heart') dis = R.lives >= R.max;
        else if (id === 'extra') dis = R.max >= 4;
      }
      b.disabled = dis;
    }
  }
  function usePower(id) {
    if (!R || R.over || R.mode !== 'solo' || reviveOpen || shopOpen) return;
    var cnt = shop && shop.inv ? (shop.inv[id] | 0) : 0;
    if (cnt <= 0) {
      if (id === 'x2' && R.x2) return;
      openShop(id);
      return;
    }
    if (id === 'freeze') {
      showToast(t.descFreeze);
      return;
    }
    if (R.lock) return;
    if (id === 'hint') {
      var Q = R.qs[R.i];
      if (!Q) return;
      var k = -1;
      for (var i = 0; i < Q.tiles.length; i++) {
        if (!R.used[i] && C.tileOk(Q, R.filled, Q.tiles[i])) { k = i; break; }
      }
      if (k < 0) return;
      var next = C.shopUse(shop, 'hint');
      if (!next) return;
      shop = next;
      saveShop();
      var btn = $('tray').querySelector('.tile[data-i="' + k + '"]');
      if (btn) tap(k, btn);
      renderPowers();
      return;
    }
    if (id === 'heart') {
      if (R.lives >= R.max) return;
      var nextH = C.shopUse(shop, 'heart');
      if (!nextH) return;
      shop = nextH;
      saveShop();
      R.lives = R.max;
      sfx('heart');
      showToast(t.toastHeart);
      renderHud();
      return;
    }
    if (id === 'extra') {
      if (R.max >= 4) return;
      var nextE = C.shopUse(shop, 'extra');
      if (!nextE) return;
      shop = nextE;
      saveShop();
      R.max = 4;
      R.lives = Math.min(4, R.lives + 1);
      sfx('heart');
      showToast(t.toastExtra);
      renderHud();
      var gh = $('hearts').children[R.lives - 1];
      if (gh) {
        replay(gh, 'gain');
        setTimeout(function () { gh.classList.remove('gain'); }, 800);
      }
      return;
    }
    if (id === 'x2') {
      if (R.x2) return;
      var nextX = C.shopUse(shop, 'x2');
      if (!nextX) return;
      shop = nextX;
      saveShop();
      R.x2 = true;
      sfx('combo');
      showToast(t.toastX2);
      renderPowers();
    }
  }
  function renderRevive(note) {
    if (!reviveOpen) return;
    setText($('reviveTx'), note || t.reviveTx);
    var go = $('reviveGo');
    var has = shop && shop.inv && shop.inv.heart > 0;
    var spec = shopItem('heart');
    setText(go, has ? t.useHeart.replace('%s', String(shop.inv.heart)) : t.buyHeart.replace('%s', String(spec.price)));
    var busy = !!buying.heart;
    go.disabled = busy;
    go.classList.toggle('busy', busy);
    $('reviveNo').disabled = busy;
  }
  function openRevive() {
    if (reviveOpen || !R || R.over || R.mode !== 'solo') return;
    reviveOpen = true;
    renderRevive();
    $('reviveDlg').hidden = false;
    syncClock();
  }
  function closeRevive() {
    if (!reviveOpen) return;
    reviveOpen = false;
    $('reviveDlg').hidden = true;
    syncClock();
  }
  function reviveSuccess() {
    if (!R || R.over) { closeRevive(); return; }
    R.lives = R.max;
    closeRevive();
    sfx('heart');
    showToast(t.toastHeart);
    renderHud();
  }
  function onReviveGo() {
    if (!reviveOpen || !R || R.over || buying.heart) return;
    if (shop.inv.heart > 0) {
      var next = C.shopUse(shop, 'heart');
      if (!next) return;
      shop = next;
      saveShop();
      reviveSuccess();
      return;
    }
    buy('heart').then(function (res) {
      if (!reviveOpen || !R || R.over) return;
      if (res && res.ok) {
        var next = C.shopUse(shop, 'heart');
        if (next) {
          shop = next;
          saveShop();
        }
        reviveSuccess();
      } else {
        renderRevive((res && res.msg) || t.payFail);
      }
    });
  }
  function onReviveNo() {
    if (!reviveOpen || buying.heart) return;
    closeRevive();
    if (R && !R.over) lineLost();
  }

  function applyHost() {
    var u = usion();
    var lg = '';
    if (hostReady && u) {
      try { lg = String((typeof u.getLanguage === 'function' && Usion.getLanguage()) || ''); } catch (e) {}
    }
    lang = /^en/i.test(lg) ? 'en' : 'mn';
    t = TXT[lang];
    doc.documentElement.lang = lang;
    var i;
    var els = doc.querySelectorAll('[data-t]');
    for (i = 0; i < els.length; i++) els[i].textContent = t[els[i].getAttribute('data-t')];
    els = doc.querySelectorAll('[data-tp]');
    for (i = 0; i < els.length; i++) els[i].setAttribute('placeholder', t[els[i].getAttribute('data-tp')]);
    els = doc.querySelectorAll('[data-ta]');
    for (i = 0; i < els.length; i++) els[i].setAttribute('aria-label', t[els[i].getAttribute('data-ta')]);
    if (R) renderHud();
    if (shopOpen) renderShop();
    if (reviveOpen) renderRevive();
    renderModes();
    if (scr === 'end') renderEndActs();
    if (pickerOpen) {
      renderGrid($('pkList'), $('pkQ').value, null, null, { multi: true });
      renderPickerFoot();
    }
    if (scr === 'end' && endRes) {
      renderEnd();
      renderGrid($('endPk'), $('endQ').value, function (g) { pickSolo(g, roundN); });
      loadBoard();
    }
  }

  function bind() {
    try { reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    $('chip').addEventListener('click', function () { if (R && R.mode !== 'race') openPicker(); });
    $('pkX').addEventListener('click', function () { closePicker(); });
    boardEl = doc.querySelector('.board');
    boardNext = boardEl.nextSibling;
    $('lbBtn').addEventListener('click', openBoard);
    if ($('shopBtn')) $('shopBtn').addEventListener('click', function () { openShop(); });
    if ($('endShop')) $('endShop').addEventListener('click', function () { openShop(); });
    $('endMenu').addEventListener('click', menu);
    $('menuGo').addEventListener('click', function () { solo(); });
    $('menuPick').addEventListener('click', function () { openPicker(); });
    $('menuShop').addEventListener('click', function () { openShop(); });
    $('menuBoard').addEventListener('click', openBoard);
    if ($('shopX')) $('shopX').addEventListener('click', closeShop);
    if ($('shopTabs')) $('shopTabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-cat]');
      if (!b) return;
      shopTab = b.getAttribute('data-cat');
      renderShop();
      $('shopList').scrollTop = 0;
    });
    if ($('shopDlg')) $('shopDlg').addEventListener('click', function (e) { if (e.target === $('shopDlg')) closeShop(); });
    if ($('powers')) $('powers').addEventListener('click', function (e) {
      var b = e.target.closest('button.pw');
      if (b) usePower(b.getAttribute('data-pw'));
    });
    if ($('reviveGo')) $('reviveGo').addEventListener('click', onReviveGo);
    if ($('reviveNo')) $('reviveNo').addEventListener('click', onReviveNo);
    $('skipBtn').addEventListener('click', skip);
    $('boardX').addEventListener('click', closeBoard);
    $('boardDlg').addEventListener('click', function (e) { if (e.target === $('boardDlg')) closeBoard(); });
    $('picker').addEventListener('click', function (e) { if (e.target === $('picker')) closePicker(); });
    $('pkQ').addEventListener('input', function () { renderGrid($('pkList'), $('pkQ').value, null, null, { multi: true }); });
    $('pkCounts').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-n]');
      if (!b) return;
      pickerN = validCount(Number(b.getAttribute('data-n')));
      renderPickerFoot();
    });
    $('pkGo').addEventListener('click', confirmPicker);
    $('endQ').addEventListener('input', function () { renderGrid($('endPk'), $('endQ').value, function (g) { pickSolo(g, roundN); }); });
    $('again').addEventListener('click', function () {
      if (endRes && typeof endRes.again === 'function') { call(endRes.again); return; }
      var g = endRes && groupById(endRes.gid);
      if (g) playSolo(g, roundN);
    });
    $('retry').addEventListener('click', function () { submitScore(current); });
    $('tabF').addEventListener('click', function () { showTab('friends'); });
    $('tabG').addEventListener('click', function () { showTab('global'); });
    $('lbCounts').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-n]');
      if (!b) return;
      lbN = validCount(Number(b.getAttribute('data-n')));
      loadBoard();
    });
    $('muteBtn').addEventListener('click', toggleMute);
    doc.addEventListener('visibilitychange', onVisChange);
    doc.addEventListener('pointerdown', onUnlock, { capture: true, passive: true });
    doc.addEventListener('touchend', onUnlock, { capture: true, passive: true });
    doc.addEventListener('click', onUnlock, { capture: true, passive: true });
    doc.addEventListener('touchstart', noop, { passive: true });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closePicker(); closeBoard(); closeShop(); } });
    doc.addEventListener('contextmenu', function (e) { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });
  }

  function start(cfg) {
    if (started) return;
    started = true;
    bind();
    loadMute();
    loadCount();
    loadShop();
    wireWallet();
    try {
      if (usion() && typeof Usion.onHostNavigate === 'function') Usion.onHostNavigate(function (p) { runRoutes(typeof p === 'string' ? p : (p && p.path) || ''); });
    } catch (e) {}
    applyHost();
    renderHud();
    if (C && GROUPS.length) {
      if (typeof UBM.boot !== 'function') menu();
      else {
        try { UBM.boot(cfg || {}); } catch (e) {
          solo();
          root.setTimeout(function () { throw e; });
        }
      }
    }
    flushPending();
  }
  function launch(cfg) {
    if (cfg && typeof cfg === 'object') bootCfg = cfg;
    if (doc.readyState !== 'loading') { start(bootCfg); return; }
    if (waiting) return;
    waiting = true;
    doc.addEventListener('DOMContentLoaded', function () { start(bootCfg); });
  }
  function onInit(cfg) {
    var u = usion();
    var prevUser = userId;
    hostReady = true;
    try { userId = (u && u.user && typeof u.user.getId === 'function' && Usion.user.getId()) || (cfg && cfg.userId) || null; } catch (e) { userId = null; }
    if (!started) { launch(cfg); return; }
    seenP = {};
    loadMute();
    loadCount();
    if (userId !== prevUser) loadShop();
    else retryPendingShop();
    wireWallet();
    refreshBalance();
    if (current && !current.saved && current.uid !== userId) {
      current = null;
      renderSave();
    }
    applyHost();
    flushPending();
    if (typeof UBM.onInit === 'function') call(UBM.onInit, cfg || {});
  }
  function boot() {
    var u = usion();
    if (!u || typeof u.init !== 'function') { launch(); return; }
    var fallback = setTimeout(launch, 2500);
    try {
      var p = Usion.init(function (cfg) { clearTimeout(fallback); onInit(cfg); });
      if (p && typeof p.catch === 'function') p.catch(noop);
    } catch (e) {
      clearTimeout(fallback);
      launch();
    }
  }

  var UBM = root.UBM = {
    boot: null,
    onInit: null,
    solo: solo,
    menu: menu,
    submitScore: submitScore,
    saveText: function (st, a) { return saveText(st, a); },
    userId: function () { return userId; },
    lang: function () { return lang; },
    addStrings: function (o) {
      Object.keys(TXT).forEach(function (l) {
        var add = o && (o[l] || o.mn);
        if (add) Object.keys(add).forEach(function (k) { TXT[l][k] = add[k]; });
      });
    },
    avatar: function (e, g) { paintAv(e, g); },
    openProfile: openProfile,
    startRound: startRound,
    on: function (evt, fn) { if (typeof fn === 'function') (hooks[evt] = hooks[evt] || []).push(fn); },
    addMode: function (m) { if (m && m.id && typeof m.run === 'function') { modes.push(m); renderModes(); } },
    addEndAction: function (a) { if (a && a.id && typeof a.run === 'function') endActs.push(a); },
    addRoute: function (fn) { if (typeof fn === 'function') routes.push(fn); },
    route: function (path) { return runRoutes(path); },
    addShopItem: function (spec) { return addShopItem(spec); },
    shopCount: function (id) { return shopCount(id); },
    shopUse: function (id) { return shopTake(id); },
    grant: function (id, qty) {
      var q = Math.max(1, qty | 0);
      if (!C.shopRegister(id)) return false;
      shop = C.shopClean(shop);
      shop.inv[id] = Math.min(99, (shop.inv[id] | 0) + q);
      saveShop();
      renderPowers();
      if (shopOpen) renderShop();
      return true;
    },
    setPerk: function (k, v) { perks[k] = v; if (started) renderHud(); },
    perk: function (k) { return perks[k]; },
    renderShop: function () { if (shopOpen) renderShop(); },
    openShop: function (id) { openShop(id); },
    buy: function (id) { return buy(id); },
    toast: function (s) { showToast(s); },
    sfx: function (cue) { sfx(cue); },
    store: { get: function (k, ms) { return sGet(k, ms); }, set: function (k, v) { return sSet(k, v); } },
    seen: function (gid) { return loadSeen(gid).then(function (x) { return x.ids.slice(); }); },
    excerpts: function (g) { return excerpts(g); },
    media: { img: function (gid) { return mediaImg(gid); }, pre: function (gid, song) { return mediaPre(gid, song); } },
    musicStop: function () { musicStop(); },
    endRound: function () { if (R && !R.over) { clearTimeout(R.timer); finish(); } },
    roundFromIds: roundFromIds,
    playSolo: function (g, n) { return playSolo(g, n); },
    closeDialogs: function () { closePicker(true); closeBoard(); closeShop(); },
    showEnd: showEnd,
    openPicker: openPicker,
    closePicker: closePicker,
    t: function (k) { return t[k] != null ? t[k] : TXT.mn[k] != null ? TXT.mn[k] : k; },
    groupById: groupById,
    groups: function () { return SORTED.slice(); },
    screen: screen,
    state: function () {
      return { screen: scr, mode: R ? R.mode : null, tag: R ? R.tag : '', over: !!(R && R.over), lines: R ? R.lines : 0, groupId: R ? R.g.id : null, q: R ? R.i : -1, lives: R ? R.lives : C.LIVES, max: R ? R.max : C.LIVES, score: R ? R.score : 0, total: R ? R.qs.length : 0, n: roundN, x2: !!(R && R.x2) };
    },
    current: function () { return R && R.i >= 0 && R.i < R.qs.length ? R.qs[R.i] : null; },
    music: function () {
      return {
        src: bgm ? (bgm.getAttribute('src') || bgm.src || '') : '',
        playing: !!(bgm && !bgm.paused && !bgm.ended && !muted && !bgm.muted && (bgm.getAttribute('src') || bgm.src)),
        muted: !!muted
      };
    }
  };

  boot();
})(this);
