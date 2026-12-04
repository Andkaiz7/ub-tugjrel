(function (root) {
  'use strict';

  var BADGES = [
    { id: 'bronze', pct: 25, emoji: '🥉', rank: 1 },
    { id: 'silver', pct: 50, emoji: '🥈', rank: 2 },
    { id: 'gold', pct: 90, emoji: '🥇', rank: 3 },
    { id: 'crown', pct: 100, emoji: '👑', rank: 4 }
  ];
  var BADGE_MAP = {};
  var BADGE_NAMES = {
    mn: { bronze: 'Хүрэл', silver: 'Мөнгө', gold: 'Алт', crown: 'Титэм' },
    en: { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', crown: 'Crown' }
  };
  var KEY_BADGES = 'ubm:collection:badges';
  var KEY_STARTED = 'ubm:collection:started';
  var hasOwn = Object.prototype.hasOwnProperty;

  BADGES.forEach(function (b) { BADGE_MAP[b.id] = b; });

  function badgeRank(id) {
    return id && hasOwn.call(BADGE_MAP, id) ? BADGE_MAP[id].rank : 0;
  }

  function badgeInfo(id) {
    return id && hasOwn.call(BADGE_MAP, id) ? BADGE_MAP[id] : null;
  }

  function badgeFor(seen, total) {
    if (!(total > 0) || !(seen > 0)) return null;
    var s = Math.min(total, Math.max(0, seen | 0));
    var out = null;
    for (var i = 0; i < BADGES.length; i++) {
      if (s * 100 >= BADGES[i].pct * total) out = BADGES[i].id;
    }
    return out;
  }

  function calcProgress(seen, total) {
    var tot = total > 0 ? total | 0 : 0;
    if (!tot) return { seen: 0, total: 0, pct: 0, badge: null };
    var s = Math.min(tot, Math.max(0, seen | 0));
    var pct = s >= tot ? 100 : Math.floor((s * 100) / tot);
    return { seen: s, total: tot, pct: pct, badge: badgeFor(s, tot) };
  }

  function newlyCrossed(prevBadge, seen, total) {
    var prevRank = badgeRank(prevBadge);
    var cur = badgeFor(seen, total);
    var curRank = badgeRank(cur);
    if (curRank <= prevRank) return [];
    var out = [];
    for (var i = 0; i < BADGES.length; i++) {
      if (BADGES[i].rank > prevRank && BADGES[i].rank <= curRank) {
        out.push(BADGES[i].id);
      }
    }
    return out;
  }

  function cleanBadges(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (gid) {
      if (typeof gid !== 'string' || !gid) return;
      var v = raw[gid];
      if (typeof v === 'string' && hasOwn.call(BADGE_MAP, v)) {
        out[gid] = v;
        return;
      }
      if (Array.isArray(v)) {
        var best = null;
        for (var i = 0; i < v.length; i++) {
          if (typeof v[i] === 'string' && badgeRank(v[i]) > badgeRank(best)) best = v[i];
        }
        if (best) out[gid] = best;
      }
    });
    return out;
  }

  function cleanStarted(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (gid) {
      if (typeof gid !== 'string' || !gid) return;
      var n = raw[gid] | 0;
      if (n > 0) out[gid] = n;
    });
    return out;
  }

  function summarizeBadges(badgesMap, allowedSet) {
    var counts = { bronze: 0, silver: 0, gold: 0, crown: 0, total: 0 };
    if (!badgesMap || typeof badgesMap !== 'object') return counts;
    Object.keys(badgesMap).forEach(function (gid) {
      if (allowedSet && !hasOwn.call(allowedSet, gid)) return;
      var b = badgesMap[gid];
      if (hasOwn.call(BADGE_MAP, b)) {
        counts[b]++;
        counts.total++;
      }
    });
    return counts;
  }

  function splitGids(gidStr) {
    if (typeof gidStr !== 'string' || !gidStr) return [];
    var parts = gidStr.split('+');
    var seen = {};
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var id = parts[i].trim();
      if (id && !hasOwn.call(seen, id)) {
        seen[id] = true;
        out.push(id);
      }
    }
    return out;
  }

  function badgeToastText(badgeId, name, lang) {
    var info = badgeInfo(badgeId);
    if (!info) return '';
    var lg = lang === 'en' ? 'en' : 'mn';
    var label = BADGE_NAMES[lg][badgeId] || BADGE_NAMES.mn[badgeId];
    return info.emoji + ' ' + label + ': ' + String(name || '');
  }

  function filterSingers(list, tab, query, isStartedFn) {
    var q = String(query || '').trim().toLowerCase();
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (tab === 'mn' && item.intl) continue;
      if (tab === 'intl' && !item.intl) continue;
      if (tab === 'started' && !(typeof isStartedFn === 'function' && isStartedFn(item.id))) continue;
      if (q && item.nameLower.indexOf(q) < 0) continue;
      out.push(item);
    }
    return out;
  }

  var Core = {
    BADGES: BADGES,
    badgeRank: badgeRank,
    badgeInfo: badgeInfo,
    badgeFor: badgeFor,
    calcProgress: calcProgress,
    newlyCrossed: newlyCrossed,
    cleanBadges: cleanBadges,
    cleanStarted: cleanStarted,
    summarizeBadges: summarizeBadges,
    splitGids: splitGids,
    badgeToastText: badgeToastText,
    filterSingers: filterSingers
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.UBMCollection = Core;

  var UBM = root.UBM;
  if (!UBM) return;

  var doc = root.document;
  var NS = 'http://www.w3.org/2000/svg';
  var TABS = [
    { id: 'all', key: 'colAll' },
    { id: 'mn', key: 'colMn' },
    { id: 'intl', key: 'colIntl' },
    { id: 'started', key: 'colStarted' }
  ];

  UBM.addStrings({
    mn: {
      colMode: 'Цуглуулга',
      colTitle: 'Цуглуулга',
      colSearch: 'Дуучин хайх',
      colAll: 'Бүгд',
      colMn: 'Монгол',
      colIntl: 'Гадаад',
      colStarted: 'Эхэлсэн',
      colEmptySearch: 'Олдсонгүй',
      colEmptyStarted: 'Эхлүүлсэн дуучин алга байна',
      colBronze: 'Хүрэл',
      colSilver: 'Мөнгө',
      colGold: 'Алт',
      colCrown: 'Титэм'
    },
    en: {
      colMode: 'Collection',
      colTitle: 'Collection',
      colSearch: 'Search singer',
      colAll: 'All',
      colMn: 'Mongolian',
      colIntl: 'International',
      colStarted: 'Started',
      colEmptySearch: 'No match',
      colEmptyStarted: 'No singers started yet',
      colBronze: 'Bronze',
      colSilver: 'Silver',
      colGold: 'Gold',
      colCrown: 'Crown'
    }
  });

  function injectSprite() {
    if (!doc || !doc.body || doc.getElementById('col-sprite')) return;
    var svg = doc.createElementNS(NS, 'svg');
    svg.id = 'col-sprite';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    var sym = doc.createElementNS(NS, 'symbol');
    sym.id = 'collection-ic';
    sym.setAttribute('viewBox', '0 0 24 24');
    var p = doc.createElementNS(NS, 'path');
    p.setAttribute('fill', 'currentColor');
    p.setAttribute('d', 'M4 5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5zm10 0a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V5zM4 15a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4zm10 2a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2h-4a1 1 0 0 1-1-1zm0-3a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2h-4a1 1 0 0 1-1-1zm0 6a1 1 0 0 1 1-1h4a1 1 0 1 1 0 2h-4a1 1 0 0 1-1-1z');
    sym.appendChild(p);
    svg.appendChild(sym);
    doc.body.appendChild(svg);
  }

  var singers = [];
  var singerById = {};
  var allowedSet = {};
  var seenCache = {};
  var loadingSeen = {};
  var earnedBadges = {};
  var startedMap = {};
  var metaUid = undefined;
  var metaPromise = null;
  var curTab = 'all';
  var curQuery = '';
  var dlgEl = null;
  var titleEl = null;
  var sumEl = null;
  var searchEl = null;
  var tabsEl = null;
  var listEl = null;
  var rowMap = {};
  var io = null;
  var toastTimers = [];

  function initSingers() {
    if (singers.length) return;
    var all = UBM.groups();
    for (var i = 0; i < all.length; i++) {
      var g = all[i];
      if (!g || g.pack) continue;
      var item = {
        id: g.id,
        name: g.name,
        nameLower: String(g.name || '').toLowerCase(),
        intl: !!g.intl,
        total: UBM.excerpts(g),
        g: g
      };
      singers.push(item);
      singerById[item.id] = item;
      allowedSet[item.id] = true;
    }
  }

  function lsSeenLen(gid) {
    try {
      var uid = UBM.userId() || 'anon';
      var raw = root.localStorage && root.localStorage.getItem('ubm:' + uid + ':ubm:seen:' + gid);
      if (!raw) return 0;
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.length : 0;
    } catch (e) {
      return 0;
    }
  }

  function isStarted(gid) {
    if (hasOwn.call(seenCache, gid) && seenCache[gid] > 0) return true;
    if (hasOwn.call(startedMap, gid) && startedMap[gid] > 0) return true;
    if (hasOwn.call(earnedBadges, gid)) return true;
    return lsSeenLen(gid) > 0;
  }

  function saveBadges() {
    return UBM.store.set(KEY_BADGES, earnedBadges);
  }

  function saveStarted() {
    return UBM.store.set(KEY_STARTED, startedMap);
  }

  function ensureMeta() {
    var uid = UBM.userId();
    if (metaPromise && metaUid === uid) return metaPromise;
    metaUid = uid;
    seenCache = {};
    loadingSeen = {};
    earnedBadges = {};
    startedMap = {};
    metaPromise = Promise.all([
      UBM.store.get(KEY_BADGES, 1200).catch(function () { return null; }),
      UBM.store.get(KEY_STARTED, 1200).catch(function () { return null; })
    ]).then(function (res) {
      if (metaUid !== UBM.userId()) return;
      earnedBadges = cleanBadges(res[0]);
      startedMap = cleanStarted(res[1]);
    });
    return metaPromise;
  }

  function makeSvg(viewBox, pathD, opts) {
    var s = doc.createElementNS(NS, 'svg');
    var p = doc.createElementNS(NS, 'path');
    s.setAttribute('viewBox', viewBox);
    s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', pathD);
    if (opts && opts.stroke) {
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', opts.width || '2.4');
      p.setAttribute('stroke-linecap', 'round');
    } else {
      p.setAttribute('fill', 'currentColor');
    }
    s.appendChild(p);
    return s;
  }

  function closeSheet() {
    if (!dlgEl || dlgEl.hidden) return;
    dlgEl.hidden = true;
    if (io) io.disconnect();
  }

  function buildSheet() {
    if (dlgEl) return;
    initSingers();

    dlgEl = doc.createElement('div');
    dlgEl.id = 'colDlg';
    dlgEl.setAttribute('role', 'dialog');
    dlgEl.setAttribute('aria-modal', 'true');
    dlgEl.setAttribute('aria-labelledby', 'colT');
    dlgEl.hidden = true;

    var sheet = doc.createElement('div');
    sheet.className = 'sheet';

    var sh = doc.createElement('div');
    sh.className = 'sh';
    titleEl = doc.createElement('b');
    titleEl.id = 'colT';
    var closeBtn = doc.createElement('button');
    closeBtn.id = 'colX';
    closeBtn.className = 'x';
    closeBtn.type = 'button';
    closeBtn.appendChild(makeSvg('0 0 24 24', 'M6 6l12 12M18 6L6 18', { stroke: true, width: '2.6' }));
    closeBtn.addEventListener('click', closeSheet);
    sh.appendChild(titleEl);
    sh.appendChild(closeBtn);

    sumEl = doc.createElement('div');
    sumEl.id = 'colSum';
    sumEl.className = 'colSum';
    for (var i = 0; i < BADGES.length; i++) {
      var b = BADGES[i];
      var pill = doc.createElement('div');
      pill.className = 'colPill';
      pill.setAttribute('data-badge', b.id);
      var emo = doc.createElement('span');
      emo.setAttribute('aria-hidden', 'true');
      emo.textContent = b.emoji;
      var num = doc.createElement('span');
      num.className = 'colPillN';
      num.textContent = '0';
      pill.appendChild(emo);
      pill.appendChild(num);
      sumEl.appendChild(pill);
    }

    var qw = doc.createElement('div');
    qw.className = 'qw';
    qw.appendChild(makeSvg('0 0 24 24', 'M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zm5.5-2l5 5', { stroke: true, width: '2.4' }));
    searchEl = doc.createElement('input');
    searchEl.id = 'colQ';
    searchEl.className = 'q';
    searchEl.type = 'search';
    searchEl.autocomplete = 'off';
    searchEl.spellcheck = false;
    searchEl.setAttribute('enterkeyhint', 'search');
    searchEl.addEventListener('input', function () {
      curQuery = searchEl.value;
      renderList();
    });
    qw.appendChild(searchEl);

    tabsEl = doc.createElement('div');
    tabsEl.id = 'colTabs';
    tabsEl.className = 'colTabs';
    tabsEl.setAttribute('role', 'tablist');
    TABS.forEach(function (tb) {
      var btn = doc.createElement('button');
      btn.className = 'colTab';
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('data-tab', tb.id);
      btn.setAttribute('aria-selected', String(tb.id === curTab));
      btn.addEventListener('click', function () {
        if (curTab === tb.id) return;
        curTab = tb.id;
        syncTabs();
        renderList();
      });
      tabsEl.appendChild(btn);
    });

    listEl = doc.createElement('div');
    listEl.id = 'colList';

    sheet.appendChild(sh);
    sheet.appendChild(sumEl);
    sheet.appendChild(qw);
    sheet.appendChild(tabsEl);
    sheet.appendChild(listEl);
    dlgEl.appendChild(sheet);

    dlgEl.addEventListener('click', function (e) {
      if (e.target === dlgEl) closeSheet();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dlgEl && !dlgEl.hidden) closeSheet();
    });

    if (typeof root.IntersectionObserver === 'function') {
      io = new root.IntersectionObserver(onIntersect, { root: listEl, rootMargin: '120px 0px' });
    }

    doc.body.appendChild(dlgEl);
  }

  function syncStrings() {
    if (!dlgEl) return;
    titleEl.textContent = UBM.t('colTitle');
    var closeBtn = doc.getElementById('colX');
    if (closeBtn) closeBtn.setAttribute('aria-label', UBM.t('close'));
    searchEl.setAttribute('placeholder', UBM.t('colSearch'));
    searchEl.setAttribute('aria-label', UBM.t('colSearch'));
    var tabBtns = tabsEl.querySelectorAll('.colTab');
    for (var i = 0; i < tabBtns.length; i++) {
      var id = tabBtns[i].getAttribute('data-tab');
      for (var j = 0; j < TABS.length; j++) {
        if (TABS[j].id === id) {
          tabBtns[i].textContent = UBM.t(TABS[j].key);
          break;
        }
      }
    }
    renderSummary();
  }

  function syncTabs() {
    if (!tabsEl) return;
    var tabBtns = tabsEl.querySelectorAll('.colTab');
    for (var i = 0; i < tabBtns.length; i++) {
      tabBtns[i].setAttribute('aria-selected', String(tabBtns[i].getAttribute('data-tab') === curTab));
    }
  }

  function renderSummary() {
    if (!sumEl) return;
    var counts = summarizeBadges(earnedBadges, allowedSet);
    var labelKeys = { bronze: 'colBronze', silver: 'colSilver', gold: 'colGold', crown: 'colCrown' };
    var pills = sumEl.querySelectorAll('.colPill');
    for (var i = 0; i < pills.length; i++) {
      var bId = pills[i].getAttribute('data-badge');
      var nEl = pills[i].querySelector('.colPillN');
      var cnt = counts[bId] || 0;
      if (nEl) nEl.textContent = String(cnt);
      pills[i].setAttribute('aria-label', UBM.t(labelKeys[bId]) + ': ' + cnt);
    }
  }

  function applyRowData(rec, seenVal) {
    var item = rec.item;
    var hasSeen = typeof seenVal === 'number';
    var prog = hasSeen ? calcProgress(seenVal, item.total) : null;
    if (prog) {
      rec.row.setAttribute('data-loaded', '1');
      rec.countEl.textContent = prog.seen + '/' + prog.total;
      rec.pctEl.textContent = prog.pct + '%';
      rec.fillEl.style.width = prog.pct + '%';
      var bId = prog.badge || '';
      if (bId) {
        rec.row.setAttribute('data-badge', bId);
        rec.badgeEl.textContent = badgeInfo(bId).emoji;
      } else {
        rec.row.removeAttribute('data-badge');
        rec.badgeEl.textContent = '—';
      }
      rec.row.setAttribute('aria-label', item.name + ', ' + prog.seen + '/' + prog.total + ', ' + prog.pct + '%');
    } else {
      rec.row.setAttribute('data-loaded', '0');
      rec.countEl.textContent = '—/' + item.total;
      rec.pctEl.textContent = '—';
      rec.fillEl.style.width = '0%';
      var storedB = hasOwn.call(earnedBadges, item.id) ? earnedBadges[item.id] : '';
      if (storedB) {
        rec.row.setAttribute('data-badge', storedB);
        rec.badgeEl.textContent = badgeInfo(storedB).emoji;
      } else {
        rec.row.removeAttribute('data-badge');
        rec.badgeEl.textContent = '—';
      }
      rec.row.setAttribute('aria-label', item.name);
    }
  }

  function getOrCreateRow(item) {
    if (hasOwn.call(rowMap, item.id)) return rowMap[item.id];
    var row = doc.createElement('button');
    row.className = 'colRow';
    row.type = 'button';
    row.setAttribute('data-gid', item.id);

    var av = doc.createElement('span');
    av.className = 'av';
    av.setAttribute('aria-hidden', 'true');
    UBM.avatar(av, item.g);

    var mid = doc.createElement('span');
    mid.className = 'colMid';

    var topRow = doc.createElement('span');
    topRow.className = 'colTopRow';
    var nameEl = doc.createElement('span');
    nameEl.className = 'colName';
    nameEl.textContent = item.name;
    var countEl = doc.createElement('span');
    countEl.className = 'colCount';
    topRow.appendChild(nameEl);
    topRow.appendChild(countEl);

    var barWrap = doc.createElement('span');
    barWrap.className = 'colBarWrap';
    var track = doc.createElement('span');
    track.className = 'colTrack';
    var fillEl = doc.createElement('span');
    fillEl.className = 'colFill';
    track.appendChild(fillEl);
    var pctEl = doc.createElement('span');
    pctEl.className = 'colPct';
    barWrap.appendChild(track);
    barWrap.appendChild(pctEl);

    mid.appendChild(topRow);
    mid.appendChild(barWrap);

    var badgeEl = doc.createElement('span');
    badgeEl.className = 'colBadge';
    badgeEl.setAttribute('aria-hidden', 'true');

    row.appendChild(av);
    row.appendChild(mid);
    row.appendChild(badgeEl);

    row.addEventListener('click', function () {
      closeSheet();
      UBM.playSolo(item.g, 10);
    });

    var rec = { item: item, row: row, countEl: countEl, fillEl: fillEl, pctEl: pctEl, badgeEl: badgeEl };
    rowMap[item.id] = rec;
    return rec;
  }

  function updateRow(gid) {
    if (!hasOwn.call(rowMap, gid)) return;
    var rec = rowMap[gid];
    applyRowData(rec, hasOwn.call(seenCache, gid) ? seenCache[gid] : null);
  }

  function loadSingerSeen(gid) {
    if (hasOwn.call(seenCache, gid) || loadingSeen[gid]) return Promise.resolve();
    var item = singerById[gid];
    if (!item) return Promise.resolve();
    loadingSeen[gid] = true;
    return UBM.seen(gid).then(function (ids) {
      delete loadingSeen[gid];
      var cnt = Array.isArray(ids) ? ids.length : 0;
      seenCache[gid] = Math.min(item.total, Math.max(0, cnt));
      var changedStarted = false;
      var changedBadges = false;
      if (seenCache[gid] > 0 && startedMap[gid] !== seenCache[gid]) {
        startedMap[gid] = seenCache[gid];
        changedStarted = true;
      } else if (seenCache[gid] === 0 && hasOwn.call(startedMap, gid)) {
        delete startedMap[gid];
        changedStarted = true;
      }
      var prog = calcProgress(seenCache[gid], item.total);
      if (prog.badge && badgeRank(prog.badge) > badgeRank(earnedBadges[gid])) {
        earnedBadges[gid] = prog.badge;
        changedBadges = true;
      }
      if (changedStarted) saveStarted();
      if (changedBadges) {
        saveBadges();
        renderSummary();
      }
      updateRow(gid);
    }, function () {
      delete loadingSeen[gid];
    });
  }

  function onIntersect(entries) {
    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (!entry.isIntersecting) continue;
      if (io) io.unobserve(entry.target);
      var gid = entry.target.getAttribute('data-gid');
      if (gid) loadSingerSeen(gid);
    }
  }

  function renderList() {
    if (!listEl) return;
    if (io) io.disconnect();
    var filtered = filterSingers(singers, curTab, curQuery, isStarted);
    listEl.textContent = '';
    if (!filtered.length) {
      var empty = doc.createElement('p');
      empty.className = 'colEmpty';
      empty.textContent = curTab === 'started' && !curQuery.trim() ? UBM.t('colEmptyStarted') : UBM.t('colEmptySearch');
      listEl.appendChild(empty);
      return;
    }
    var frag = doc.createDocumentFragment();
    var toObserve = [];
    for (var i = 0; i < filtered.length; i++) {
      var item = filtered[i];
      var rec = getOrCreateRow(item);
      var cached = hasOwn.call(seenCache, item.id) ? seenCache[item.id] : null;
      applyRowData(rec, cached);
      frag.appendChild(rec.row);
      if (cached === null) toObserve.push(rec.row);
    }
    listEl.appendChild(frag);
    listEl.scrollTop = 0;
    if (io) {
      for (var j = 0; j < toObserve.length; j++) {
        io.observe(toObserve[j]);
      }
    } else {
      for (var k = 0; k < Math.min(20, toObserve.length); k++) {
        loadSingerSeen(toObserve[k].getAttribute('data-gid'));
      }
    }
  }

  function refreshActiveSingers() {
    var st = UBM.state();
    if (!st || st.mode !== 'solo' || !st.groupId) return;
    var gids = splitGids(st.groupId);
    gids.forEach(function (id) {
      delete seenCache[id];
      if (st.screen === 'round') {
        startedMap[id] = startedMap[id] || 1;
      }
    });
  }

  function openSheet() {
    initSingers();
    buildSheet();
    UBM.closeDialogs();
    ensureMeta().then(function () {
      refreshActiveSingers();
      syncStrings();
      syncTabs();
      dlgEl.hidden = false;
      renderList();
    });
  }

  function clearToastTimers() {
    for (var i = 0; i < toastTimers.length; i++) clearTimeout(toastTimers[i]);
    toastTimers = [];
  }

  function playAwards(awards) {
    if (!awards.length) return;
    clearToastTimers();
    UBM.sfx('combo');
    UBM.toast(badgeToastText(awards[0].badge, awards[0].name, UBM.lang()));
    for (var i = 1; i < awards.length; i++) {
      (function (award, delay) {
        var id = setTimeout(function () {
          UBM.sfx('combo');
          UBM.toast(badgeToastText(award.badge, award.name, UBM.lang()));
        }, delay);
        toastTimers.push(id);
      })(awards[i], i * 1750);
    }
  }

  UBM.on('line', function () {
    var st = UBM.state();
    var cur = UBM.current();
    var gid = (cur && cur.gid) || (st && st.groupId);
    if (!gid || !st || st.mode !== 'solo') return;
    ensureMeta().then(function () {
      var changed = false;
      splitGids(gid).forEach(function (id) {
        delete seenCache[id];
        if (!startedMap[id]) {
          startedMap[id] = 1;
          changed = true;
        }
      });
      if (changed) saveStarted();
    });
  });

  UBM.on('finish', function (res) {
    if (!res || res.mode !== 'solo' || !res.gid) return;
    var gids = splitGids(res.gid);
    if (!gids.length) return;
    ensureMeta().then(function () {
      var tasks = gids.map(function (gid) {
        var g = UBM.groupById(gid);
        if (!g || g.pack) return Promise.resolve(null);
        var total = UBM.excerpts(g);
        return UBM.seen(gid).then(function (ids) {
          var seen = Array.isArray(ids) ? ids.length : 0;
          seenCache[gid] = Math.min(total, Math.max(0, seen));
          if (seenCache[gid] > 0) startedMap[gid] = seenCache[gid];
          var prev = earnedBadges[gid] || null;
          var crossed = newlyCrossed(prev, seenCache[gid], total);
          if (!crossed.length) return null;
          var best = crossed[crossed.length - 1];
          earnedBadges[gid] = best;
          return { gid: gid, name: g.name, badge: best };
        });
      });
      Promise.all(tasks).then(function (awards) {
        var valid = awards.filter(Boolean);
        saveStarted();
        if (!valid.length) return;
        saveBadges();
        if (dlgEl && !dlgEl.hidden) {
          renderSummary();
          valid.forEach(function (a) { updateRow(a.gid); });
        }
        playAwards(valid);
      });
    });
  });

  UBM.on('screen', function () {
    closeSheet();
  });

  if (doc.readyState !== 'loading') injectSprite();
  else doc.addEventListener('DOMContentLoaded', injectSprite);

  UBM.addMode({
    id: 'collection',
    labelKey: 'colMode',
    ic: 'collection-ic',
    run: openSheet
  });
})(this);
