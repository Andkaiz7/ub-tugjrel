(function (root) {
  'use strict';

  var UTC8_MS = 8 * 3600000;
  var DAY_MS = 86400000;
  var KEY_LAST = 'ubm:daily:last';
  var KEY_STREAK = 'ubm:daily:streak';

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

  function addDays(key, delta) {
    var p = parseDay(key);
    if (!p) return '';
    var dt = new Date(Date.UTC(p.y, p.m - 1, p.d + (delta | 0)));
    return dt.getUTCFullYear() + pad2(dt.getUTCMonth() + 1) + pad2(dt.getUTCDate());
  }

  function dayDiff(fromKey, toKey) {
    var a = parseDay(fromKey);
    var b = parseDay(toKey);
    if (!a || !b) return null;
    return Math.round((b.ms - a.ms) / DAY_MS);
  }

  function cleanInt(v) {
    return typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0;
  }

  function cleanStreak(raw) {
    if (!raw || typeof raw !== 'object') return { last: '', n: 0, best: 0 };
    var last = parseDay(raw.last) ? raw.last : '';
    var n = cleanInt(raw.n);
    var best = Math.max(n, cleanInt(raw.best));
    if (!last) n = 0;
    return { last: last, n: n, best: best };
  }

  function advanceStreak(raw, today, hasFreeze) {
    var prev = cleanStreak(raw);
    if (!parseDay(today)) return { streak: prev, usedFreeze: false, isSameDay: false };
    var diff = prev.last ? dayDiff(prev.last, today) : null;
    if (diff === 0) {
      var keepN = prev.n > 0 ? prev.n : 1;
      return {
        streak: { last: today, n: keepN, best: Math.max(prev.best, keepN) },
        usedFreeze: false,
        isSameDay: true
      };
    }
    if (diff === 1 && prev.n > 0) {
      var nextN = prev.n + 1;
      return {
        streak: { last: today, n: nextN, best: Math.max(prev.best, nextN) },
        usedFreeze: false,
        isSameDay: false
      };
    }
    if (diff === 2 && prev.n > 0 && !!hasFreeze) {
      var savedN = prev.n + 1;
      return {
        streak: { last: today, n: savedN, best: Math.max(prev.best, savedN) },
        usedFreeze: true,
        isSameDay: false
      };
    }
    return {
      streak: { last: today, n: 1, best: Math.max(prev.best, 1) },
      usedFreeze: false,
      isSameDay: false
    };
  }

  function effectiveStreak(raw, today, hasFreeze) {
    var prev = cleanStreak(raw);
    if (!prev.last || prev.n <= 0 || !parseDay(today)) return 0;
    var diff = dayDiff(prev.last, today);
    if (diff === 0 || diff === 1) return prev.n;
    if (diff === 2 && hasFreeze) return prev.n;
    return 0;
  }

  function isPlayedToday(lastRec, today) {
    return !!(lastRec && typeof lastRec === 'object' && typeof lastRec.day === 'string' && lastRec.day === today);
  }

  function pickDaily(groups, day, core) {
    var list = Array.isArray(groups) ? groups : [];
    var pool = list.filter(function (g) { return g && !g.intl && !g.pack; }).slice(0, 30);
    if (!pool.length) pool = list.slice(0, 30);
    if (!pool.length || !core) return null;
    var rnd = core.rng(core.seedOf('ubm-daily-' + day));
    var idx = Math.floor(rnd() * pool.length);
    var group = pool[idx];
    var refs = core.pickRefs(group, [], 10, rnd);
    var qs = core.round(group, refs, rnd);
    return { day: day, group: group, qs: qs };
  }

  function cleanValScore(v, cap) {
    if (typeof v !== 'number' || !isFinite(v)) return -1;
    var s = Math.floor(v);
    if (s < 0 || s > cap) return -1;
    return s;
  }

  function cleanLines(v) {
    if (typeof v !== 'number' || !isFinite(v)) return null;
    var n = Math.floor(v);
    return n >= 0 && n <= 10 ? n : null;
  }

  function cleanStr(v, max) {
    return typeof v === 'string' ? v.trim().slice(0, max) : '';
  }

  function cleanAv(v) {
    return typeof v === 'string' && /^https?:\/\//i.test(v) && v.length <= 500 ? v : '';
  }

  function sortRanking(friendsList, myEntry, myUid, maxCap) {
    var cap = typeof maxCap === 'number' && maxCap > 0 ? maxCap : 5000;
    var list = Array.isArray(friendsList) ? friendsList : [];
    var rows = [];
    var seen = {};
    var friendCount = 0;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || typeof e !== 'object') continue;
      var id = cleanStr(e.userId, 120);
      if (!id || (myUid && id === myUid) || seen[id]) continue;
      var val = e.value && typeof e.value === 'object' ? e.value : null;
      var sc = val ? cleanValScore(val.s, cap) : -1;
      if (sc < 0) continue;
      seen[id] = true;
      friendCount++;
      rows.push({
        me: false,
        id: id,
        name: cleanStr(e.name, 40),
        avatar: cleanAv(e.avatar),
        score: sc,
        lines: val ? cleanLines(val.n) : null
      });
    }
    if (myEntry && typeof myEntry === 'object') {
      var ms = cleanValScore(myEntry.score, cap);
      if (ms >= 0) {
        rows.push({
          me: true,
          id: myUid || '',
          name: cleanStr(myEntry.name, 40),
          avatar: cleanAv(myEntry.avatar),
          score: ms,
          lines: cleanLines(myEntry.lines)
        });
      }
    }
    rows.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      var la = a.lines != null ? a.lines : -1;
      var lb = b.lines != null ? b.lines : -1;
      if (lb !== la) return lb - la;
      if (a.me !== b.me) return a.me ? -1 : 1;
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    });
    rows = rows.slice(0, 30);
    for (var j = 0; j < rows.length; j++) rows[j].rank = j + 1;
    return { rows: rows, friendCount: friendCount };
  }

  var DailyCore = {
    dayKey: dayKey,
    parseDay: parseDay,
    addDays: addDays,
    dayDiff: dayDiff,
    cleanStreak: cleanStreak,
    advanceStreak: advanceStreak,
    effectiveStreak: effectiveStreak,
    isPlayedToday: isPlayedToday,
    pickDaily: pickDaily,
    sortRanking: sortRanking
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DailyCore;

  var UBM = root.UBM;
  var C = root.UBMCore;
  if (!UBM || !C) return;

  var doc = root.document;
  var state = { last: null, streak: { last: '', n: 0, best: 0 }, loaded: false, uid: null };
  var loadSeq = 0;
  var loadPromise = null;
  var endSeq = 0;
  var activeEnd = null;
  var panelEl = null;

  UBM.addStrings({
    mn: {
      dailyMode: 'Өдрийн сорил',
      dailyNew: 'Шинэ',
      dailyPractice: 'Дадлага',
      dailyPracticeNote: 'Дадлага горим · Өнөөдрийн оноо: %s',
      dailyStreakLine: '🔥 %s өдөр дараалан',
      dailyBest: 'Дээд: %s',
      dailyFriends: 'Өнөөдрийн найзууд',
      dailyEmpty: 'Өнөөдөр найзууд хараахан тоглоогүй байна',
      dailyFreezeUsed: 'Streak хадгалагдлаа',
      dailyFreezeName: 'Өдрийн streak хадгалагч',
      dailyFreezeDesc: '1 өдөр алгасахад streak хадгална',
      dailyNudge: 'Өнөөдрийн сорил хүлээж байна'
    },
    en: {
      dailyMode: 'Daily',
      dailyNew: 'New',
      dailyPractice: 'Practice',
      dailyPracticeNote: 'Practice run · Today\'s score: %s',
      dailyStreakLine: '🔥 %s day streak',
      dailyBest: 'Best: %s',
      dailyFriends: 'Today\'s friends',
      dailyEmpty: 'No friends have played today yet',
      dailyFreezeUsed: 'Streak saved',
      dailyFreezeName: 'Daily Streak Freeze',
      dailyFreezeDesc: 'Keeps your daily streak if you miss one day',
      dailyNudge: 'Today\'s daily challenge is waiting'
    }
  });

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
    var e = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    }
    return e;
  }

  function injectSprite() {
    if ($('daily-sprite')) return;
    var svg = svgEl('svg', { id: 'daily-sprite', width: '0', height: '0', 'aria-hidden': 'true' });
    svg.style.position = 'absolute';

    var cal = svgEl('symbol', { id: 'daily-ic-cal', viewBox: '0 0 24 24' });
    cal.appendChild(svgEl('path', {
      fill: 'currentColor',
      d: 'M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.5A2.5 2.5 0 0 1 22 6.5v13A2.5 2.5 0 0 1 19.5 22h-15A2.5 2.5 0 0 1 2 19.5v-13A2.5 2.5 0 0 1 4.5 4H6V3a1 1 0 0 1 1-1zm12.5 7h-15v10.5c0 .28.22.5.5.5h14a.5.5 0 0 0 .5-.5V9zm-7.5 1.8l1.15 2.33 2.57.37-1.86 1.82.44 2.56L12 16.67l-2.3 1.21.44-2.56-1.86-1.82 2.57-.37L12 10.8z'
    }));

    var frz = svgEl('symbol', { id: 'daily-ic-freeze', viewBox: '0 0 24 24' });
    frz.appendChild(svgEl('path', {
      fill: 'currentColor',
      d: 'M12 2l7 3v6.2c0 4.6-3 8.7-7 10.3-4-1.6-7-5.7-7-10.3V5l7-3zm0 4.2l-.9.4v2.1l-1.5-1.5-1.1 1.1 1.5 1.5H7.9l-.4.9.4.9H10l-1.5 1.5 1.1 1.1 1.5-1.5v2.1l.9.4.9-.4v-2.1l1.5 1.5 1.1-1.1-1.5-1.5h2.1l.4-.9-.4-.9H14l1.5-1.5-1.1-1.1-1.5 1.5V6.6l-.9-.4z'
    }));

    svg.appendChild(cal);
    svg.appendChild(frz);
    if (doc.body) doc.body.insertBefore(svg, doc.body.firstChild);
    else doc.addEventListener('DOMContentLoaded', function () {
      if (doc.body && !$('daily-sprite')) doc.body.insertBefore(svg, doc.body.firstChild);
    });
  }

  function attempt(f) {
    try { return Promise.resolve(f()); } catch (e) { return Promise.reject(e); }
  }

  function timed(p, ms) {
    return new Promise(function (ok, no) {
      var id = setTimeout(function () { no({ code: 'TIMEOUT' }); }, ms);
      p.then(function (v) { clearTimeout(id); ok(v); }, function (e) { clearTimeout(id); no(e); });
    });
  }

  function cloudFriends(forList) {
    var u = root.Usion;
    var f = u && u.cloud && u.cloud.friends;
    if (!f) return null;
    if (forList) return typeof f.list === 'function' ? f : null;
    return typeof f.set === 'function' ? f : null;
  }

  function myProfile() {
    var u = root.Usion;
    var usr = u && u.user;
    var name = '';
    var av = '';
    try { if (usr && typeof usr.getName === 'function') name = cleanStr(usr.getName(), 40); } catch (e) {}
    try { if (usr && typeof usr.getAvatar === 'function') av = cleanAv(usr.getAvatar()); } catch (e) {}
    return { name: name, avatar: av };
  }

  function syncModeButtons() {
    var btns = doc.querySelectorAll('[data-mode="daily"]');
    var today = dayKey();
    var played = isPlayedToday(state.last, today);
    var hasFreeze = UBM.shopCount('dfreeze') > 0;
    var streakN = effectiveStreak(state.streak, today, hasFreeze);
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.classList.toggle('daily-new', !played);
      var badges = b.querySelector('.daily-badges');
      if (!badges) {
        badges = el('span', 'daily-badges');
        b.appendChild(badges);
      }
      badges.textContent = '';
      if (streakN > 0) badges.appendChild(el('span', 'daily-mstreak', '🔥' + streakN));
      if (!played) badges.appendChild(el('span', 'daily-mpill', t('dailyNew')));
      badges.hidden = !badges.children.length;
    }
  }

  function ensureState(force) {
    var uid = UBM.userId() || '';
    if (!force && state.loaded && state.uid === uid && loadPromise) return loadPromise;
    var seq = ++loadSeq;
    state.uid = uid;
    loadPromise = Promise.all([
      UBM.store.get(KEY_LAST, 2500),
      UBM.store.get(KEY_STREAK, 2500)
    ]).then(function (vals) {
      if (seq !== loadSeq) return state;
      state.last = vals[0] && typeof vals[0] === 'object' ? vals[0] : null;
      state.streak = cleanStreak(vals[1]);
      state.loaded = true;
      syncModeButtons();
      return state;
    }, function () {
      state.loaded = true;
      syncModeButtons();
      return state;
    });
    return loadPromise;
  }

  function removePanel() {
    if (panelEl && panelEl.parentNode) panelEl.parentNode.removeChild(panelEl);
    panelEl = null;
  }

  function formatDay(day) {
    if (!parseDay(day)) return '';
    return day.slice(0, 4) + '.' + day.slice(4, 6) + '.' + day.slice(6, 8);
  }

  function renderRow(o) {
    var row = el(o.me ? 'div' : 'button', 'row' + (o.me ? ' me' : ''));
    var name = o.name || '—';
    var av;
    if (o.avatar) {
      av = el('img', 'av');
      av.src = o.avatar;
      av.alt = '';
      av.draggable = false;
      av.onerror = function () { av.style.visibility = 'hidden'; };
    } else {
      av = el('span', 'av', name.charAt(0).toUpperCase() || '?');
      av.setAttribute('aria-hidden', 'true');
    }
    var sc = el('span', 'sc daily-sc');
    sc.appendChild(el('span', 'daily-pts', String(o.score)));
    if (o.lines != null) sc.appendChild(el('span', 'daily-lns', o.lines + '/10'));
    row.appendChild(el('span', 'rk', String(o.rank)));
    row.appendChild(av);
    row.appendChild(el('span', 'nm', o.me && !o.name ? UBM.t('me') : name));
    row.appendChild(sc);
    if (!o.me) {
      row.type = 'button';
      row.setAttribute('aria-label', o.rank + '. ' + name + ', ' + o.score);
      row.addEventListener('click', function () { UBM.openProfile(o.id); });
    }
    return row;
  }

  function renderListMsg(box, text, retryFn) {
    box.textContent = '';
    var m = el('div', 'msg');
    m.appendChild(el('span', '', text));
    if (typeof retryFn === 'function') {
      var b = el('button', 'btn2', UBM.t('retry'));
      b.type = 'button';
      b.addEventListener('click', retryFn);
      m.appendChild(b);
    }
    box.appendChild(m);
  }

  function buildPanelSkeleton(day) {
    removePanel();
    var endIn = doc.querySelector('#end .endIn');
    var endMeta = $('endMeta');
    if (!endIn || !endMeta) return null;
    var wrap = el('div', 'daily-panel');
    wrap.id = 'dailyPanel';

    var head = el('div', 'daily-head');
    var titleWrap = el('div', 'daily-title-wrap');
    titleWrap.appendChild(el('span', 'daily-title', t('dailyMode')));
    var dStr = formatDay(day);
    if (dStr) titleWrap.appendChild(el('span', 'daily-date', dStr));
    var pracBadge = el('span', 'daily-practice-badge', t('dailyPractice'));
    pracBadge.hidden = true;
    titleWrap.appendChild(pracBadge);

    var streakEl = el('div', 'daily-streak-line');
    head.appendChild(titleWrap);
    head.appendChild(streakEl);
    wrap.appendChild(head);

    var pracNote = el('p', 'daily-practice-note');
    pracNote.hidden = true;
    wrap.appendChild(pracNote);

    var boardHead = el('div', 'daily-board-head');
    boardHead.appendChild(el('span', 'daily-board-title', t('dailyFriends')));
    var bestEl = el('span', 'daily-best');
    bestEl.hidden = true;
    boardHead.appendChild(bestEl);
    wrap.appendChild(boardHead);

    var listBox = el('div', 'daily-list');
    listBox.id = 'dailyList';
    renderListMsg(listBox, UBM.t('loading'));
    wrap.appendChild(listBox);

    endIn.insertBefore(wrap, endMeta.nextSibling);
    panelEl = wrap;
    return wrap;
  }

  function updatePanelMeta(panel, ctx) {
    if (!panel || panel !== panelEl) return;
    var streakEl = panel.querySelector('.daily-streak-line');
    var pracBadge = panel.querySelector('.daily-practice-badge');
    var pracNote = panel.querySelector('.daily-practice-note');
    var bestEl = panel.querySelector('.daily-best');
    var n = ctx.streak ? ctx.streak.n : 0;
    var best = ctx.streak ? ctx.streak.best : 0;
    if (streakEl) streakEl.textContent = t('dailyStreakLine').replace('%s', String(n));
    if (pracBadge) pracBadge.hidden = !ctx.isPractice;
    if (pracNote) {
      pracNote.hidden = !ctx.isPractice;
      if (ctx.isPractice) {
        var scoredTxt = ctx.scored ? String(ctx.scored.score) : '0';
        pracNote.textContent = t('dailyPracticeNote').replace('%s', scoredTxt);
      }
    }
    if (bestEl) {
      bestEl.hidden = !(best > n && best > 1);
      if (!bestEl.hidden) bestEl.textContent = t('dailyBest').replace('%s', String(best));
    }
  }

  function loadFriendsRanking(panel, day, scored, seq) {
    if (!panel || panel !== panelEl || seq !== endSeq) return;
    var listBox = panel.querySelector('#dailyList');
    if (!listBox) return;
    var cf = cloudFriends(true);
    if (!cf) {
      renderListMsg(listBox, UBM.t('error'), function () {
        loadFriendsRanking(panel, day, scored, seq);
      });
      return;
    }
    renderListMsg(listBox, UBM.t('loading'));
    timed(attempt(function () { return cf.list('daily-' + day); }), 10000).then(function (raw) {
      if (seq !== endSeq || panel !== panelEl) return;
      var uid = UBM.userId() || '';
      var prof = myProfile();
      var myEntry = scored ? { score: scored.score, lines: scored.lines, name: prof.name, avatar: prof.avatar } : null;
      var ranked = sortRanking(raw, myEntry, uid, C.maxScore(10));
      listBox.textContent = '';
      if (!ranked.rows.length) {
        renderListMsg(listBox, t('dailyEmpty'));
        return;
      }
      for (var i = 0; i < ranked.rows.length; i++) {
        listBox.appendChild(renderRow(ranked.rows[i]));
      }
      if (ranked.friendCount === 0) {
        listBox.appendChild(el('div', 'daily-empty', t('dailyEmpty')));
      }
    }, function () {
      if (seq !== endSeq || panel !== panelEl) return;
      renderListMsg(listBox, UBM.t('error'), function () {
        loadFriendsRanking(panel, day, scored, seq);
      });
    });
  }

  function handleDailyEnd(res, runDay) {
    var seq = ++endSeq;
    activeEnd = { id: res.id, day: runDay };
    res.noBoard = true;
    res.again = function () { startDaily(); };
    UBM.showEnd(res);

    var panel = buildPanelSkeleton(runDay);
    Promise.all([
      UBM.store.get(KEY_LAST, 2500),
      UBM.store.get(KEY_STREAK, 2500)
    ]).then(function (vals) {
      if (seq !== endSeq) return;
      var prevLast = vals[0] && typeof vals[0] === 'object' ? vals[0] : null;
      var prevStreak = cleanStreak(vals[1]);
      var practice = isPlayedToday(prevLast, runDay);
      var scored = practice ? prevLast : { day: runDay, score: res.score, lines: res.lines };
      var nextStreak = prevStreak;
      var usedFreeze = false;

      if (!practice) {
        var hasFreeze = UBM.shopCount('dfreeze') > 0;
        var adv = advanceStreak(prevStreak, runDay, hasFreeze);
        if (adv.usedFreeze) {
          if (UBM.shopUse('dfreeze')) {
            usedFreeze = true;
            UBM.toast(t('dailyFreezeUsed'));
          } else {
            adv = advanceStreak(prevStreak, runDay, false);
          }
        }
        nextStreak = adv.streak;
        state.last = scored;
        state.streak = nextStreak;
        state.loaded = true;
        UBM.store.set(KEY_LAST, scored);
        UBM.store.set(KEY_STREAK, nextStreak);
      } else {
        state.last = prevLast;
        state.streak = prevStreak;
        state.loaded = true;
      }

      syncModeButtons();
      updatePanelMeta(panel, {
        day: runDay,
        isPractice: practice,
        scored: scored,
        streak: nextStreak,
        usedFreeze: usedFreeze
      });

      var cfSet = !practice ? cloudFriends(false) : null;
      var uid = UBM.userId() || '';
      var pubP = Promise.resolve();
      if (cfSet && uid && !/^guest_/.test(uid)) {
        pubP = timed(attempt(function () {
          return cfSet.set('daily-' + runDay, { s: scored.score, n: scored.lines });
        }), 8000).catch(noop);
      }
      pubP.then(function () {
        loadFriendsRanking(panel, runDay, scored, seq);
      });
    }, function () {
      if (seq !== endSeq) return;
      updatePanelMeta(panel, {
        day: runDay,
        isPractice: false,
        scored: { day: runDay, score: res.score, lines: res.lines },
        streak: state.streak,
        usedFreeze: false
      });
      loadFriendsRanking(panel, runDay, { day: runDay, score: res.score, lines: res.lines }, seq);
    });
  }

  function startDaily() {
    var day = dayKey();
    var picked = pickDaily(UBM.groups(), day, C);
    if (!picked || !picked.qs || !picked.qs.length) return;
    ensureState(false).then(function (st) {
      if (isPlayedToday(st.last, day)) {
        UBM.toast(t('dailyPracticeNote').replace('%s', String(st.last.score || 0)));
      }
    });
    UBM.closeDialogs();
    UBM.startRound({
      group: picked.group,
      qs: picked.qs,
      n: 10,
      mode: 'solo',
      tag: 'daily',
      noPowers: true,
      onEnd: function (res) {
        handleDailyEnd(res, day);
      }
    });
  }

  function observeModes() {
    if (typeof root.MutationObserver !== 'function') return;
    ['pkModes', 'endModes'].forEach(function (id) {
      var box = $(id);
      if (!box) return;
      var mo = new root.MutationObserver(function () { syncModeButtons(); });
      mo.observe(box, { childList: true });
    });
  }

  injectSprite();

  UBM.addShopItem({
    id: 'dfreeze',
    qty: 1,
    price: 100,
    ic: 'daily-ic-freeze',
    nameKey: 'dailyFreezeName',
    descKey: 'dailyFreezeDesc',
    unlock: false
  });

  UBM.addMode({
    id: 'daily',
    labelKey: 'dailyMode',
    ic: 'daily-ic-cal',
    run: startDaily
  });

  UBM.addRoute(function (path) {
    var p = String(path || '').trim().toLowerCase();
    if (p === 'daily' || p === '/daily' || p.indexOf('daily/') === 0 || p.indexOf('/daily/') === 0) {
      startDaily();
      return true;
    }
    return false;
  });

  UBM.on('screen', function () {
    ensureState(false);
    syncModeButtons();
  });

  UBM.on('shop', function () {
    syncModeButtons();
  });

  UBM.on('end', function (res) {
    if (!res || res.tag !== 'daily') {
      endSeq++;
      activeEnd = null;
      removePanel();
      if (res && res.mode === 'solo' && !res.tag) {
        var today = dayKey();
        ensureState(false).then(function (st) {
          var cur = UBM.state();
          if (cur.screen === 'end' && !isPlayedToday(st.last, today)) {
            UBM.toast(t('dailyNudge'));
          }
        });
      }
      return;
    }
    if (!activeEnd || activeEnd.id !== res.id) {
      var day = dayKey();
      var p = buildPanelSkeleton(day);
      updatePanelMeta(p, {
        day: day,
        isPractice: isPlayedToday(state.last, day),
        scored: state.last,
        streak: state.streak,
        usedFreeze: false
      });
    }
    syncModeButtons();
  });

  if (doc.readyState !== 'loading') observeModes();
  else doc.addEventListener('DOMContentLoaded', observeModes);

  syncModeButtons();
})(this);
