(function (root) {
  'use strict';

  var DURATION_MS = 60000;
  var BONUS_MS = 2000;
  var URGENT_SEC = 10;

  function createTimer(nowMs, durationMs) {
    var dur = typeof durationMs === 'number' && isFinite(durationMs) && durationMs > 0 ? durationMs : DURATION_MS;
    return {
      duration: dur,
      startedAt: nowMs,
      bonusMs: 0,
      pausedMs: 0,
      pausedAt: null
    };
  }

  function elapsedTimer(s, nowMs) {
    if (!s) return 0;
    var ref = s.pausedAt != null ? s.pausedAt : nowMs;
    return Math.max(0, ref - s.startedAt - s.pausedMs);
  }

  function remainingTimer(s, nowMs) {
    if (!s) return 0;
    return Math.max(0, s.duration + s.bonusMs - elapsedTimer(s, nowMs));
  }

  function pauseTimer(s, nowMs) {
    if (!s || s.pausedAt != null) return s;
    return {
      duration: s.duration,
      startedAt: s.startedAt,
      bonusMs: s.bonusMs,
      pausedMs: s.pausedMs,
      pausedAt: nowMs
    };
  }

  function resumeTimer(s, nowMs) {
    if (!s || s.pausedAt == null) return s;
    var add = Math.max(0, nowMs - s.pausedAt);
    return {
      duration: s.duration,
      startedAt: s.startedAt,
      bonusMs: s.bonusMs,
      pausedMs: s.pausedMs + add,
      pausedAt: null
    };
  }

  function bonusTimer(s, addMs, nowMs) {
    if (!s || !(addMs > 0)) return s;
    if (remainingTimer(s, nowMs) <= 0) return s;
    return {
      duration: s.duration,
      startedAt: s.startedAt,
      bonusMs: s.bonusMs + addMs,
      pausedMs: s.pausedMs,
      pausedAt: s.pausedAt
    };
  }

  function secondsLeft(remMs) {
    return Math.ceil(Math.max(0, remMs) / 1000);
  }

  function progressOf(remMs, durationMs) {
    var d = typeof durationMs === 'number' && isFinite(durationMs) && durationMs > 0 ? durationMs : DURATION_MS;
    return Math.max(0, Math.min(1, remMs / d));
  }

  function shouldTick(sec, prevSec) {
    return sec > 0 && sec <= URGENT_SEC && (prevSec == null || sec < prevSec);
  }

  var BlitzTimer = {
    DURATION_MS: DURATION_MS,
    BONUS_MS: BONUS_MS,
    URGENT_SEC: URGENT_SEC,
    create: createTimer,
    elapsed: elapsedTimer,
    remaining: remainingTimer,
    pause: pauseTimer,
    resume: resumeTimer,
    bonus: bonusTimer,
    seconds: secondsLeft,
    progress: progressOf,
    shouldTick: shouldTick
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BlitzTimer;
    return;
  }

  var UBM = root.UBM;
  var C = root.UBMCore;
  if (!UBM || !C) return;

  var doc = root.document;
  var KEY_BEST = 'ubm:blitz:best';
  var BLITZ_LINES = 30;
  var CLOUD_KEY = 'blitz';
  var FAST_MS = 1200;
  var CLOUD_MS = 8000;

  var timerState = null;
  var tickHandle = 0;
  var lastSec = null;
  var blitzSeq = 0;
  var endSeq = 0;
  var barEl = null;
  var fillEl = null;
  var numEl = null;
  var unitEl = null;
  var popEl = null;
  var endPanelEl = null;
  var tickCtx = null;

  function $(id) { return doc.getElementById(id); }
  function noop() {}
  function clock() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }

  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function setText(e, s) {
    if (e && e.textContent !== s) e.textContent = s;
  }

  function replay(e, cls) {
    if (!e) return;
    e.classList.remove(cls);
    void e.offsetWidth;
    e.classList.add(cls);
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

  function cleanStr(v, max) {
    return typeof v === 'string' ? v.trim().slice(0, max) : '';
  }

  function cleanAv(v) {
    return typeof v === 'string' && /^https?:\/\//i.test(v) && v.length <= 500 ? v : '';
  }

  function cleanScore(v) {
    return typeof v === 'number' && isFinite(v) && v > 0 && v <= 1000000 ? Math.floor(v) : 0;
  }

  function friendsApi() {
    try {
      var u = root.Usion;
      return u && u.cloud && u.cloud.friends ? u.cloud.friends : null;
    } catch (e) {
      return null;
    }
  }

  function myProfile() {
    var name = '';
    var av = '';
    try {
      var u = root.Usion;
      var usr = u && u.user;
      if (usr && typeof usr.getName === 'function') name = cleanStr(usr.getName(), 40);
      if (usr && typeof usr.getAvatar === 'function') av = cleanAv(usr.getAvatar());
    } catch (e) {}
    return { name: name, avatar: av };
  }

  function injectSprite() {
    var ns = 'http://www.w3.org/2000/svg';
    if ($('blitz-bolt')) return;
    var svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.setAttribute('aria-hidden', 'true');
    var sym = doc.createElementNS(ns, 'symbol');
    sym.setAttribute('id', 'blitz-bolt');
    sym.setAttribute('viewBox', '0 0 24 24');
    var path = doc.createElementNS(ns, 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', 'M13 2L4 14h6l-1 8 9-12h-6l1-8z');
    sym.appendChild(path);
    svg.appendChild(sym);
    var host = doc.body || doc.documentElement;
    if (host) host.appendChild(svg);
  }

  function tickSfx() {
    try {
      if (UBM.music && UBM.music().muted) return;
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      if (!tickCtx) tickCtx = new AC();
      if (!tickCtx || tickCtx.state === 'closed') return;
      if (tickCtx.state !== 'running') attempt(function () { return tickCtx.resume(); }).catch(noop);
      var now = tickCtx.currentTime;
      var osc = tickCtx.createOscillator();
      var gain = tickCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      osc.connect(gain);
      gain.connect(tickCtx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch (e) {}
  }

  function ensureBar() {
    if (barEl) return barEl;
    var ns = 'http://www.w3.org/2000/svg';
    var bar = el('div', 'blitz-bar');
    bar.id = 'blitzBar';
    bar.setAttribute('role', 'timer');
    bar.setAttribute('aria-live', 'off');
    bar.setAttribute('aria-label', UBM.t('blitzTimerLabel'));

    var row = el('div', 'blitz-row');
    var ic = el('span', 'blitz-ic');
    ic.setAttribute('aria-hidden', 'true');
    var svg = doc.createElementNS(ns, 'svg');
    var use = doc.createElementNS(ns, 'use');
    use.setAttribute('href', '#blitz-bolt');
    svg.appendChild(use);
    ic.appendChild(svg);

    var track = el('div', 'blitz-track');
    fillEl = el('div', 'blitz-fill');
    track.appendChild(fillEl);

    var readout = el('div', 'blitz-readout');
    var sec = el('span', 'blitz-sec');
    numEl = el('b', 'blitz-num', '60');
    unitEl = el('small', 'blitz-unit', UBM.t('blitzUnit'));
    sec.appendChild(numEl);
    sec.appendChild(unitEl);

    popEl = el('span', 'blitz-pop', UBM.t('blitzPop'));
    popEl.setAttribute('aria-hidden', 'true');

    readout.appendChild(sec);
    readout.appendChild(popEl);

    row.appendChild(ic);
    row.appendChild(track);
    row.appendChild(readout);
    bar.appendChild(row);
    barEl = bar;
    return bar;
  }

  function mountBar() {
    var roundEl = $('round');
    if (!roundEl) return;
    var bar = ensureBar();
    setText(unitEl, UBM.t('blitzUnit'));
    setText(popEl, UBM.t('blitzPop'));
    bar.setAttribute('aria-label', UBM.t('blitzTimerLabel'));
    var hud = $('hud');
    if (hud && hud.parentNode === roundEl) {
      if (bar.parentNode !== roundEl || bar.previousSibling !== hud) {
        roundEl.insertBefore(bar, hud.nextSibling);
      }
    } else if (bar.parentNode !== roundEl) {
      roundEl.insertBefore(bar, roundEl.firstChild);
    }
  }

  function unmountBar() {
    if (barEl && barEl.parentNode) barEl.parentNode.removeChild(barEl);
    if (popEl) popEl.classList.remove('go');
    if (barEl) barEl.classList.remove('urgent');
  }

  function stopTimer(removeUi) {
    if (tickHandle) {
      clearInterval(tickHandle);
      tickHandle = 0;
    }
    timerState = null;
    lastSec = null;
    if (removeUi) unmountBar();
  }

  function paintTimer(silent) {
    if (!timerState) return;
    var now = clock();
    var rem = BlitzTimer.remaining(timerState, now);
    var sec = BlitzTimer.seconds(rem);
    var pct = BlitzTimer.progress(rem, timerState.duration);
    if (fillEl) fillEl.style.width = (pct * 100).toFixed(2) + '%';
    if (numEl) setText(numEl, String(sec));
    if (barEl) barEl.classList.toggle('urgent', sec > 0 && sec <= BlitzTimer.URGENT_SEC);
    if (!silent && BlitzTimer.shouldTick(sec, lastSec)) tickSfx();
    lastSec = sec;
    if (rem <= 0) {
      stopTimer(true);
      UBM.endRound();
    }
  }

  function startTicker() {
    if (tickHandle) clearInterval(tickHandle);
    tickHandle = setInterval(function () {
      var st = UBM.state();
      if (!timerState || st.screen !== 'round' || st.tag !== 'blitz' || st.over) {
        stopTimer(true);
        return;
      }
      if (doc.hidden) return;
      paintTimer(false);
    }, 100);
  }

  function startTimer() {
    stopTimer(true);
    mountBar();
    var now = clock();
    timerState = BlitzTimer.create(now, BlitzTimer.DURATION_MS);
    if (doc.hidden) timerState = BlitzTimer.pause(timerState, now);
    lastSec = BlitzTimer.seconds(timerState.duration);
    paintTimer(true);
    if (!doc.hidden) startTicker();
  }

  function removeEndPanel() {
    endSeq++;
    if (endPanelEl && endPanelEl.parentNode) endPanelEl.parentNode.removeChild(endPanelEl);
    endPanelEl = null;
  }

  function friendRow(o) {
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
      av = el('span', 'av', name.charAt(0).toUpperCase());
      av.setAttribute('aria-hidden', 'true');
    }
    row.appendChild(el('span', 'rk', String(o.rank)));
    row.appendChild(av);
    row.appendChild(el('span', 'nm', o.me && !o.name ? UBM.t('me') : name));
    row.appendChild(el('span', 'sc', String(o.score)));
    if (!o.me) {
      row.type = 'button';
      row.setAttribute('aria-label', o.rank + '. ' + name + ', ' + o.score);
      row.addEventListener('click', function () { UBM.openProfile(o.id); });
    }
    return row;
  }

  function renderEndPanel(res) {
    removeEndPanel();
    var seq = ++endSeq;
    var meta = $('endMeta');
    if (!meta || !meta.parentNode) return;

    var panel = el('div', 'blitz-end');
    panel.id = 'blitzEnd';

    var bestRow = el('div', 'blitz-best-row');
    var bestBox = el('div', 'blitz-best');
    bestBox.appendChild(el('span', '', UBM.t('blitzBest') + ':'));
    var bestVal = el('b', '', '…');
    bestBox.appendChild(bestVal);
    var badge = el('span', 'blitz-badge', UBM.t('blitzNewBest'));
    badge.hidden = true;
    bestRow.appendChild(bestBox);
    bestRow.appendChild(badge);
    panel.appendChild(bestRow);

    var cf = friendsApi();
    var flist = null;
    if (cf && (typeof cf.list === 'function' || typeof cf.set === 'function')) {
      panel.appendChild(el('div', 'blitz-fhead', UBM.t('blitzFriends')));
      flist = el('div', 'blitz-flist');
      flist.appendChild(el('div', 'blitz-empty', UBM.t('loading')));
      panel.appendChild(flist);
    }

    meta.parentNode.insertBefore(panel, meta.nextSibling);
    endPanelEl = panel;

    var score = cleanScore(res.score);
    UBM.store.get(KEY_BEST, FAST_MS).then(function (raw) {
      if (seq !== endSeq) return;
      var prev = typeof raw === 'number' && isFinite(raw) ? cleanScore(raw) : (raw && typeof raw === 'object' ? cleanScore(raw.s) : 0);
      var beaten = score > 0 && score > prev;
      var best = beaten ? score : prev;
      setText(bestVal, String(best));
      if (beaten) {
        badge.hidden = false;
        UBM.store.set(KEY_BEST, score);
        UBM.sfx('win');
      }
    }, function () {
      if (seq === endSeq) setText(bestVal, String(score));
    });

    if (!cf || !flist) return;

    var uid = UBM.userId();
    var canWrite = score > 0 && uid && !/^guest_/.test(uid) && typeof cf.set === 'function';
    var syncCloud = canWrite
      ? (typeof cf.get === 'function'
        ? timed(attempt(function () { return cf.get(CLOUD_KEY); }), CLOUD_MS).then(function (v) {
          var prevC = typeof v === 'number' ? cleanScore(v) : (v && typeof v === 'object' ? cleanScore(v.s) : 0);
          if (score > prevC) return timed(attempt(function () { return cf.set(CLOUD_KEY, { s: score }); }), CLOUD_MS);
        }, function () {
          return timed(attempt(function () { return cf.set(CLOUD_KEY, { s: score }); }), CLOUD_MS);
        })
        : timed(attempt(function () { return cf.set(CLOUD_KEY, { s: score }); }), CLOUD_MS))
      : Promise.resolve();

    syncCloud.then(noop, noop).then(function () {
      if (seq !== endSeq) return;
      if (typeof cf.list !== 'function') {
        flist.textContent = '';
        flist.appendChild(el('div', 'blitz-empty', UBM.t('empty')));
        return;
      }
      var getMine = typeof cf.get === 'function'
        ? timed(attempt(function () { return cf.get(CLOUD_KEY); }), CLOUD_MS).catch(function () { return null; })
        : Promise.resolve(null);
      timed(Promise.all([
        attempt(function () { return cf.list(CLOUD_KEY); }),
        getMine
      ]), CLOUD_MS).then(function (out) {
        if (seq !== endSeq) return;
        var list = Array.isArray(out && out[0]) ? out[0] : [];
        var mine = out && out[1];
        var rows = [];
        for (var i = 0; i < list.length; i++) {
          var e = list[i];
          if (!e || typeof e !== 'object') continue;
          var id = typeof e.userId === 'string' ? e.userId.trim() : '';
          var sc = typeof e.value === 'number' ? cleanScore(e.value) : (e.value && typeof e.value === 'object' ? cleanScore(e.value.s) : 0);
          if (!id || !sc || (uid && id === uid)) continue;
          rows.push({ me: false, id: id, name: cleanStr(e.name, 40), avatar: cleanAv(e.avatar), score: sc });
        }
        var myCloud = typeof mine === 'number' ? cleanScore(mine) : (mine && typeof mine === 'object' ? cleanScore(mine.s) : 0);
        var myScore = Math.max(myCloud, score);
        if (myScore > 0) {
          var prof = myProfile();
          rows.push({ me: true, id: uid, name: prof.name, avatar: prof.avatar, score: myScore });
        }
        rows.sort(function (a, b) { return b.score - a.score; });
        rows = rows.slice(0, 20);
        flist.textContent = '';
        if (!rows.length) {
          flist.appendChild(el('div', 'blitz-empty', UBM.t('empty')));
          return;
        }
        for (var j = 0; j < rows.length; j++) {
          rows[j].rank = j + 1;
          flist.appendChild(friendRow(rows[j]));
        }
      }, function () {
        if (seq !== endSeq) return;
        flist.textContent = '';
        flist.appendChild(el('div', 'blitz-empty', UBM.t('error')));
      });
    });
  }

  function resolveGroup(groupOverride) {
    if (groupOverride && typeof groupOverride === 'object') return groupOverride;
    var gid = UBM.state().groupId;
    if (gid) {
      var g = UBM.groupById(gid);
      if (g) return g;
    }
    var list = UBM.groups();
    return list && list.length ? list[0] : null;
  }

  function loadGroupSeen(g) {
    if (g && Array.isArray(g.mix) && g.mix.length) {
      return Promise.all(g.mix.map(function (id) { return UBM.seen(id); })).then(function (lists) {
        var all = [];
        var used = {};
        for (var i = 0; i < lists.length; i++) {
          var arr = lists[i] || [];
          for (var j = 0; j < arr.length; j++) {
            if (!used[arr[j]]) {
              used[arr[j]] = true;
              all.push(arr[j]);
            }
          }
        }
        return all;
      });
    }
    return UBM.seen(g.id);
  }

  function onBlitzEnd(res) {
    stopTimer(true);
    if (!res) return;
    res.noBoard = true;
    var g = UBM.groupById(res.gid);
    res.again = function () { startBlitz(g); };
    UBM.showEnd(res);
    renderEndPanel(res);
  }

  function startBlitz(groupOverride) {
    var seq = ++blitzSeq;
    var g = resolveGroup(groupOverride);
    if (!g) return;
    loadGroupSeen(g).then(function (seenIds) {
      if (seq !== blitzSeq) return;
      var rnd = C.rng((Math.random() * 4294967296) >>> 0);
      var refs = C.pickRefs(g, seenIds, BLITZ_LINES, rnd);
      var qs = C.round(g, refs, rnd);
      if (!qs.length) return;
      stopTimer(true);
      UBM.startRound({
        group: g,
        qs: qs,
        n: BLITZ_LINES,
        mode: 'solo',
        tag: 'blitz',
        noPowers: true,
        onEnd: onBlitzEnd
      });
      var st = UBM.state();
      if (st.screen === 'round' && st.tag === 'blitz' && !st.over) startTimer();
    });
  }

  UBM.on('line', function (ev) {
    if (!ev || ev.tag !== 'blitz' || !ev.ok || !timerState) return;
    var now = clock();
    var next = BlitzTimer.bonus(timerState, BlitzTimer.BONUS_MS, now);
    if (next !== timerState) {
      timerState = next;
      paintTimer(true);
      if (popEl) {
        setText(popEl, UBM.t('blitzPop'));
        replay(popEl, 'go');
      }
    }
  });

  UBM.on('finish', function () {
    stopTimer(true);
  });

  UBM.on('screen', function (name) {
    var st = UBM.state();
    if (name !== 'round' || st.tag !== 'blitz') stopTimer(true);
    if (name !== 'end') removeEndPanel();
  });

  UBM.on('end', function (res) {
    if (!res || res.tag !== 'blitz') removeEndPanel();
  });

  doc.addEventListener('visibilitychange', function () {
    if (!timerState) return;
    var now = clock();
    if (doc.hidden) {
      timerState = BlitzTimer.pause(timerState, now);
      if (tickHandle) {
        clearInterval(tickHandle);
        tickHandle = 0;
      }
    } else {
      timerState = BlitzTimer.resume(timerState, now);
      paintTimer(true);
      if (timerState) startTicker();
    }
  });

  injectSprite();

  UBM.addStrings({
    mn: {
      blitzMode: '60 секунд',
      blitzUnit: 'с',
      blitzPop: '+2с',
      blitzBest: 'Дээд амжилт',
      blitzNewBest: 'Шинэ дээд амжилт!',
      blitzFriends: 'Найзууд · 60с',
      blitzTimerLabel: 'Үлдсэн хугацаа'
    },
    en: {
      blitzMode: '60 seconds',
      blitzUnit: 's',
      blitzPop: '+2s',
      blitzBest: 'Personal best',
      blitzNewBest: 'New personal best!',
      blitzFriends: 'Friends · 60s',
      blitzTimerLabel: 'Time left'
    }
  });

  UBM.addMode({
    id: 'blitz',
    labelKey: 'blitzMode',
    ic: 'blitz-bolt',
    run: function () { startBlitz(); }
  });
})(this);
