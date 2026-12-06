(function (root) {
  'use strict';

  var MAX_PERSIST = 30;
  var KEY_REVIEW = 'ubm:review';
  var NS = 'http://www.w3.org/2000/svg';
  var hasOwn = Object.prototype.hasOwnProperty;

  function cleanStr(v) {
    return typeof v === 'string' ? v.trim() : '';
  }

  function cleanWordArr(arr) {
    if (!Array.isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      if (typeof arr[i] === 'string' && arr[i].length > 0) out.push(arr[i]);
    }
    return out;
  }

  function cloneQuestion(q, fallbackGid) {
    if (!q || typeof q !== 'object') return null;
    var id = cleanStr(q.id);
    if (!id) return null;
    return {
      id: id,
      gid: cleanStr(q.gid) || cleanStr(fallbackGid),
      song: typeof q.song === 'string' ? q.song : '',
      prev: typeof q.prev === 'string' ? q.prev : '',
      shown: cleanWordArr(q.shown),
      answer: cleanWordArr(q.answer),
      tiles: cleanWordArr(q.tiles)
    };
  }

  function cleanList(raw, max) {
    var cap = typeof max === 'number' && max > 0 ? Math.floor(max) : MAX_PERSIST;
    var arr = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : []);
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length && out.length < cap; i++) {
      var item = arr[i];
      if (!item || typeof item !== 'object') continue;
      var id = cleanStr(item.id);
      var gid = cleanStr(item.gid);
      if (!id || !gid || hasOwn.call(seen, id)) continue;
      seen[id] = true;
      out.push({ id: id, gid: gid });
    }
    return out;
  }

  function recordMiss(list, entry, max) {
    var cap = typeof max === 'number' && max > 0 ? Math.floor(max) : MAX_PERSIST;
    var id = entry && cleanStr(entry.id);
    var gid = entry && cleanStr(entry.gid);
    var base = cleanList(list, cap);
    if (!id || !gid) return base;
    var out = [{ id: id, gid: gid }];
    for (var i = 0; i < base.length && out.length < cap; i++) {
      if (base[i].id !== id) out.push(base[i]);
    }
    return out;
  }

  function removeSolved(list, id) {
    var target = cleanStr(id);
    var base = cleanList(list, MAX_PERSIST);
    if (!target) return { list: base, removed: false };
    var out = [];
    var removed = false;
    for (var i = 0; i < base.length; i++) {
      if (base[i].id === target) {
        removed = true;
      } else {
        out.push(base[i]);
      }
    }
    return { list: removed ? out : base, removed: removed };
  }

  function uniqueGids(items) {
    if (!Array.isArray(items)) return [];
    var seen = {};
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var gid = items[i] && cleanStr(items[i].gid);
      if (gid && !hasOwn.call(seen, gid)) {
        seen[gid] = true;
        out.push(gid);
      }
    }
    return out;
  }

  function groupHasIds(group, ids) {
    if (!group || !Array.isArray(group.songs) || !Array.isArray(ids) || !ids.length) return false;
    var set = {};
    for (var s = 0; s < group.songs.length; s++) {
      var xs = group.songs[s] && group.songs[s].x;
      if (!Array.isArray(xs)) continue;
      for (var e = 0; e < xs.length; e++) {
        if (xs[e] && xs[e][0]) set[xs[e][0]] = true;
      }
    }
    for (var i = 0; i < ids.length; i++) {
      if (!hasOwn.call(set, ids[i])) return false;
    }
    return true;
  }

  function buildGroupForItems(items, roundGroupId, groupByIdFn, mixFn) {
    if (!Array.isArray(items) || !items.length || typeof groupByIdFn !== 'function') return null;
    var ids = [];
    for (var i = 0; i < items.length; i++) {
      var id = items[i] && cleanStr(items[i].id);
      if (id) ids.push(id);
    }
    if (!ids.length) return null;
    if (roundGroupId) {
      var rg = groupByIdFn(roundGroupId);
      if (rg && groupHasIds(rg, ids)) return rg;
    }
    var gids = uniqueGids(items);
    if (gids.length === 1) return groupByIdFn(gids[0]);
    if (gids.length > 1) {
      if (gids.length <= 20) {
        var joined = groupByIdFn(gids.join('+'));
        if (joined && groupHasIds(joined, ids)) return joined;
      }
      if (typeof mixFn === 'function') {
        var parts = [];
        for (var j = 0; j < gids.length; j++) {
          var part = groupByIdFn(gids[j]);
          if (part) parts.push(part);
        }
        if (parts.length === 1) return parts[0];
        if (parts.length > 1) return mixFn(parts);
      }
    }
    return roundGroupId ? groupByIdFn(roundGroupId) : null;
  }

  var ReviewCore = {
    MAX_PERSIST: MAX_PERSIST,
    cleanList: cleanList,
    cloneQuestion: cloneQuestion,
    recordMiss: recordMiss,
    removeSolved: removeSolved,
    uniqueGids: uniqueGids,
    groupHasIds: groupHasIds,
    buildGroupForItems: buildGroupForItems
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ReviewCore;
    return;
  }

  root.UBMReview = ReviewCore;

  var UBM = root.UBM;
  var C = root.UBMCore;
  if (!UBM || !C) return;

  var doc = root.document;

  UBM.addStrings({
    mn: {
      reviewMode: 'Алдаанууд',
      reviewEndAct: 'Алдаагаа давтах',
      reviewTitleRound: 'Алдаагаа давтах',
      reviewTitleSaved: 'Алдаанууд',
      reviewPractice: 'Эдгээрийг дахин тоглох',
      reviewEmpty: 'Алдаа алга — гайхалтай!',
      reviewPlay: 'Сонсох',
      reviewStop: 'Зогсоох'
    },
    en: {
      reviewMode: 'My mistakes',
      reviewEndAct: 'Review mistakes',
      reviewTitleRound: 'Review mistakes',
      reviewTitleSaved: 'My mistakes',
      reviewPractice: 'Practice these',
      reviewEmpty: 'No mistakes yet — great job!',
      reviewPlay: 'Play preview',
      reviewStop: 'Stop preview'
    }
  });

  var roundMisses = [];
  var roundMissIds = {};
  var roundActive = false;
  var roundGroupId = '';
  var persisted = [];
  var recentDetail = {};
  var loaded = false;
  var loadSeq = 0;
  var lastUser = undefined;
  var pendingOps = [];

  var dlgEl = null;
  var titleEl = null;
  var closeBtn = null;
  var listEl = null;
  var footEl = null;
  var goBtn = null;
  var dlgOpen = false;
  var sheetMode = 'round';
  var audioEl = null;
  var playingIdx = -1;
  var playBtns = [];

  function $(id) { return doc.getElementById(id); }
  function noop() {}
  function t(k) { return UBM.t(k); }

  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function svgEl(tag, attrs) {
    var e = doc.createElementNS(NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    }
    return e;
  }

  function svgUse(id) {
    var s = svgEl('svg', { 'aria-hidden': 'true' });
    s.appendChild(svgEl('use', { href: '#' + id }));
    return s;
  }

  function injectSprite() {
    if (!doc || !doc.body || $('reviewSprite')) return;
    var s = svgEl('svg', { id: 'reviewSprite', width: '0', height: '0', 'aria-hidden': 'true' });
    s.style.position = 'absolute';

    var defs = [
      ['review-ic', 'M12 4a8 8 0 1 0 7.75 10h-2.1A6 6 0 1 1 12 6v3l4.5-4L12 1v3z'],
      ['review-play', 'M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z'],
      ['review-stop', 'M7 7h10v10H7V7z']
    ];
    for (var i = 0; i < defs.length; i++) {
      var sym = svgEl('symbol', { id: defs[i][0], viewBox: '0 0 24 24' });
      sym.appendChild(svgEl('path', { fill: 'currentColor', d: defs[i][1] }));
      s.appendChild(sym);
    }

    var closeSym = svgEl('symbol', { id: 'review-close', viewBox: '0 0 24 24' });
    closeSym.appendChild(svgEl('path', {
      d: 'M6 6l12 12M18 6L6 18',
      stroke: 'currentColor',
      'stroke-width': '2.6',
      'stroke-linecap': 'round'
    }));
    s.appendChild(closeSym);

    doc.body.appendChild(s);
  }

  function ensureLoaded() {
    var uid = UBM.userId();
    if (loaded && uid === lastUser) return Promise.resolve(persisted);
    var seq = ++loadSeq;
    lastUser = uid;
    loaded = false;
    return UBM.store.get(KEY_REVIEW, 1500).then(function (raw) {
      if (seq !== loadSeq) return persisted;
      applyLoaded(raw);
      return persisted;
    }, function () {
      if (seq !== loadSeq) return persisted;
      applyLoaded(null);
      return persisted;
    });
  }

  function applyLoaded(raw) {
    persisted = cleanList(raw, MAX_PERSIST);
    loaded = true;
    if (pendingOps.length) {
      var changed = false;
      for (var i = 0; i < pendingOps.length; i++) {
        var next = pendingOps[i](persisted);
        if (next !== persisted) {
          persisted = next;
          changed = true;
        }
      }
      pendingOps = [];
      if (changed) UBM.store.set(KEY_REVIEW, persisted);
    }
    if (dlgOpen && sheetMode === 'saved') renderDialog();
  }

  function applyPersistOp(fn) {
    if (loaded && UBM.userId() === lastUser) {
      var next = fn(persisted);
      if (next !== persisted) {
        persisted = next;
        UBM.store.set(KEY_REVIEW, persisted);
      }
      return;
    }
    pendingOps.push(fn);
    ensureLoaded();
  }

  function resolveSavedItems() {
    var out = [];
    for (var i = 0; i < persisted.length; i++) {
      var entry = persisted[i];
      if (!entry || !entry.id || !entry.gid) continue;
      if (hasOwn.call(recentDetail, entry.id)) {
        var cached = cloneQuestion(recentDetail[entry.id], entry.gid);
        if (cached) {
          out.push(cached);
          continue;
        }
      }
      var g = UBM.groupById(entry.gid);
      if (!g) continue;
      var built = UBM.roundFromIds(g, [entry.id], C.seedOf(entry.id));
      if (built && built.length) {
        var q = cloneQuestion(built[0], entry.gid);
        if (q) out.push(q);
      }
    }
    return out;
  }

  function activeItems() {
    return sheetMode === 'round' ? roundMisses.slice() : resolveSavedItems();
  }

  function syncPlayButtons() {
    for (var i = 0; i < playBtns.length; i++) {
      var btn = playBtns[i];
      if (!btn) continue;
      var active = i === playingIdx;
      btn.classList.toggle('is-playing', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('aria-label', active ? t('reviewStop') : t('reviewPlay'));
      btn.textContent = '';
      btn.appendChild(svgUse(active ? 'review-stop' : 'review-play'));
    }
  }

  function stopPreview() {
    playingIdx = -1;
    if (audioEl) {
      try { audioEl.pause(); } catch (e) {}
      try { audioEl.currentTime = 0; } catch (e) {}
    }
    syncPlayButtons();
  }

  function ensureAudio() {
    if (audioEl || !doc) return audioEl;
    audioEl = doc.createElement('audio');
    audioEl.preload = 'none';
    audioEl.addEventListener('ended', stopPreview);
    audioEl.addEventListener('error', stopPreview);
    return audioEl;
  }

  function togglePreview(idx, url) {
    if (!url) return;
    if (playingIdx === idx && audioEl && !audioEl.paused) {
      stopPreview();
      return;
    }
    try { UBM.musicStop(); } catch (e) {}
    var a = ensureAudio();
    if (!a) return;
    stopPreview();
    playingIdx = idx;
    syncPlayButtons();
    try {
      if (a.getAttribute('src') !== url) a.src = url;
      try { a.currentTime = 0; } catch (err) {}
      var p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          if (playingIdx === idx) stopPreview();
        });
      }
    } catch (e) {
      stopPreview();
    }
  }

  function closeSheet() {
    stopPreview();
    if (!dlgOpen || !dlgEl) return;
    dlgOpen = false;
    dlgEl.hidden = true;
    var back = dlgEl.querySelector('.sh .backPk');
    if (back && back.parentNode) back.parentNode.removeChild(back);
  }

  function buildSheet() {
    if (dlgEl || !doc || !doc.body) return;
    injectSprite();

    dlgEl = el('div', '');
    dlgEl.id = 'reviewDlg';
    dlgEl.setAttribute('role', 'dialog');
    dlgEl.setAttribute('aria-modal', 'true');
    dlgEl.setAttribute('aria-labelledby', 'reviewT');
    dlgEl.hidden = true;

    var sheet = el('div', 'sheet review-sheet');

    var sh = el('div', 'sh');
    titleEl = el('b', '');
    titleEl.id = 'reviewT';

    closeBtn = el('button', 'x');
    closeBtn.id = 'reviewX';
    closeBtn.type = 'button';
    closeBtn.appendChild(svgUse('review-close'));
    closeBtn.addEventListener('click', closeSheet);

    sh.appendChild(titleEl);
    sh.appendChild(closeBtn);

    listEl = el('div', 'review-list');
    listEl.id = 'reviewList';

    footEl = el('div', 'review-foot');
    goBtn = el('button', 'big gold review-go');
    goBtn.id = 'reviewGo';
    goBtn.type = 'button';
    goBtn.addEventListener('click', startPractice);
    footEl.appendChild(goBtn);

    sheet.appendChild(sh);
    sheet.appendChild(listEl);
    sheet.appendChild(footEl);
    dlgEl.appendChild(sheet);

    dlgEl.addEventListener('click', function (e) {
      if (e.target === dlgEl) closeSheet();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dlgOpen) closeSheet();
    });

    doc.body.appendChild(dlgEl);
  }

  function previewUrl(gid, song) {
    try {
      if (UBM.media && typeof UBM.media.pre === 'function' && gid && song) {
        var u = UBM.media.pre(gid, song);
        return typeof u === 'string' ? u : '';
      }
    } catch (e) {}
    return '';
  }

  function renderCard(item, idx) {
    var card = el('article', 'review-card');
    card.setAttribute('data-id', item.id);

    var top = el('div', 'review-top');
    var meta = el('div', 'review-meta');
    var g = item.gid ? UBM.groupById(item.gid) : null;
    var songEl = el('span', 'review-song', item.song || '');
    var singerEl = el('span', 'review-singer', g ? g.name : '');
    meta.appendChild(songEl);
    if (singerEl.textContent) meta.appendChild(singerEl);
    top.appendChild(meta);

    var url = previewUrl(item.gid, item.song);
    var pBtn = el('button', 'review-play');
    pBtn.type = 'button';
    pBtn.setAttribute('aria-pressed', 'false');
    pBtn.setAttribute('aria-label', t('reviewPlay'));
    pBtn.appendChild(svgUse('review-play'));
    if (!url) {
      pBtn.hidden = true;
    } else {
      pBtn.addEventListener('click', function () {
        togglePreview(idx, url);
      });
    }
    playBtns[idx] = pBtn;
    top.appendChild(pBtn);
    card.appendChild(top);

    if (item.prev) {
      card.appendChild(el('p', 'review-prev', item.prev));
    }

    var lineEl = el('p', 'review-line');
    var shown = Array.isArray(item.shown) ? item.shown : [];
    var answer = Array.isArray(item.answer) ? item.answer : [];
    for (var i = 0; i < shown.length; i++) {
      lineEl.appendChild(el('span', 'review-w', shown[i]));
      if (i < shown.length - 1 || answer.length > 0) {
        lineEl.appendChild(doc.createTextNode(' '));
      }
    }
    for (var k = 0; k < answer.length; k++) {
      lineEl.appendChild(el('span', 'review-ans', answer[k]));
      if (k < answer.length - 1) lineEl.appendChild(doc.createTextNode(' '));
    }
    card.appendChild(lineEl);

    return card;
  }

  function renderDialog() {
    buildSheet();
    if (!dlgEl) return;
    stopPreview();
    playBtns = [];

    titleEl.textContent = sheetMode === 'round' ? t('reviewTitleRound') : t('reviewTitleSaved');
    closeBtn.setAttribute('aria-label', t('close'));
    goBtn.textContent = t('reviewPractice');

    listEl.textContent = '';
    var items = activeItems();
    if (!items.length) {
      listEl.appendChild(el('p', 'review-empty', t('reviewEmpty')));
      footEl.hidden = true;
    } else {
      for (var i = 0; i < items.length; i++) {
        listEl.appendChild(renderCard(items[i], i));
      }
      footEl.hidden = false;
    }
    listEl.scrollTop = 0;
  }

  function openSheet(mode) {
    injectSprite();
    buildSheet();
    if (!dlgEl) return;
    sheetMode = mode;
    dlgOpen = true;
    renderDialog();
    dlgEl.hidden = false;
    if (mode === 'saved') {
      ensureLoaded();
    }
  }

  function openRoundReview() {
    openSheet('round');
  }

  function openSavedReview() {
    openSheet('saved');
  }

  function startPractice() {
    var items = activeItems();
    if (!items.length) return;
    var ids = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].id) ids.push(items[i].id);
    }
    if (!ids.length) return;

    var st = UBM.state();
    var rGid = (st && st.groupId) || roundGroupId || '';
    var group = buildGroupForItems(items, rGid, UBM.groupById, C.mix);
    if (!group) return;

    var seed = ((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0) || 1;
    var qs = UBM.roundFromIds(group, ids, seed);
    if (!qs || !qs.length) return;

    closeSheet();
    UBM.closeDialogs();
    UBM.startRound({
      group: group,
      qs: qs,
      n: qs.length,
      mode: 'solo',
      tag: 'review'
    });
  }

  function syncEndActLabel() {
    if (!doc) return;
    var btn = doc.querySelector('#endActs [data-act="review"]');
    if (!btn) return;
    btn.textContent = t('reviewEndAct') + ' (' + roundMisses.length + ')';
  }

  function onScreen(name) {
    if (dlgOpen) closeSheet();
    if (name === 'round') {
      roundMisses = [];
      roundMissIds = {};
      roundActive = true;
      var st = UBM.state();
      roundGroupId = (st && st.groupId) || '';
    }
    if (!loaded || UBM.userId() !== lastUser) {
      ensureLoaded();
    }
  }

  function onLine(ev) {
    var st = UBM.state();
    if (!st || st.mode !== 'solo') return;
    var q = UBM.current();
    if (!q || !q.id) return;

    if (ev && ev.i === 0 && !roundActive) {
      roundMisses = [];
      roundMissIds = {};
      roundActive = true;
      roundGroupId = st.groupId || '';
    }

    var tag = (ev && ev.tag) || st.tag || '';
    var gid = q.gid || st.groupId || roundGroupId || '';

    if (ev && ev.ok === false) {
      var copy = cloneQuestion(q, gid);
      if (copy && !hasOwn.call(roundMissIds, copy.id)) {
        roundMissIds[copy.id] = true;
        roundMisses.push(copy);
        recentDetail[copy.id] = copy;
      }
      if (tag !== 'review' && gid) {
        applyPersistOp(function (list) {
          return recordMiss(list, { id: q.id, gid: gid }, MAX_PERSIST);
        });
      }
      return;
    }

    if (ev && ev.ok === true && tag === 'review') {
      applyPersistOp(function (list) {
        return removeSolved(list, q.id).list;
      });
    }
  }

  function onFinish(res) {
    roundActive = false;
    if (res && res.tag === 'review') {
      res.noBoard = true;
    }
  }

  function onEnd() {
    syncEndActLabel();
  }

  function init() {
    injectSprite();

    UBM.addEndAction({
      id: 'review',
      labelKey: 'reviewEndAct',
      cls: 'review-end-act',
      when: function (res) {
        return !!(res && res.mode === 'solo' && roundMisses.length > 0);
      },
      run: function () {
        openRoundReview();
      }
    });

    UBM.addMode({
      id: 'review',
      labelKey: 'reviewMode',
      ic: 'review-ic',
      run: openSavedReview
    });

    UBM.on('screen', onScreen);
    UBM.on('line', onLine);
    UBM.on('finish', onFinish);
    UBM.on('end', onEnd);

    var prevOnInit = UBM.onInit;
    UBM.onInit = function (cfg) {
      if (typeof prevOnInit === 'function') prevOnInit.call(this, cfg);
      if (UBM.userId() !== lastUser || !loaded) ensureLoaded();
      if (dlgOpen) renderDialog();
      syncEndActLabel();
    };

    if (doc) {
      doc.addEventListener('visibilitychange', function () {
        if (doc.hidden) stopPreview();
      });
      if (doc.readyState === 'loading') {
        doc.addEventListener('DOMContentLoaded', injectSprite);
      }
    }

    ensureLoaded();
  }

  init();
})(this);
