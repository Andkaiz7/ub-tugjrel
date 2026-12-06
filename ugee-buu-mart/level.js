(function (root) {
  'use strict';

  var MAX_LEVEL = 999;
  var MAX_XP = 100000000;
  var KEY_LEVEL = 'ubm:level';
  var CLOUD_KEY = 'lvl';
  var FRIEND_TTL_MS = 60000;
  var CLOUD_MS = 8000;
  var hasOwn = Object.prototype.hasOwnProperty;

  function cleanXp(v) {
    if (typeof v !== 'number' || !isFinite(v) || v <= 0) return 0;
    return Math.min(MAX_XP, Math.floor(v));
  }

  function cleanLevel(v) {
    if (typeof v !== 'number' || !isFinite(v)) return 0;
    if (Math.floor(v) !== v || v < 1 || v > MAX_LEVEL) return 0;
    return v;
  }

  function xpForLevel(level) {
    var l = typeof level === 'number' && isFinite(level) && level >= 1 ? Math.floor(level) : 1;
    return 100 + (l - 1) * 50;
  }

  function levelInfo(totalXp) {
    var xp = cleanXp(totalXp);
    var level = 1;
    var rem = xp;
    var need = xpForLevel(level);
    while (rem >= need) {
      rem -= need;
      level++;
      need = xpForLevel(level);
    }
    return {
      xp: xp,
      level: level,
      into: rem,
      need: need,
      progress: need > 0 ? Math.max(0, Math.min(1, rem / need)) : 0
    };
  }

  function roundXp(res) {
    if (!res || typeof res !== 'object') return 0;
    var lines = typeof res.lines === 'number' && isFinite(res.lines) && res.lines > 0 ? Math.floor(res.lines) : 0;
    var maxL = typeof res.max === 'number' && isFinite(res.max) && res.max > 0 ? Math.floor(res.max) : 3;
    var lives = typeof res.lives === 'number' && isFinite(res.lives) && res.lives >= 0 ? Math.floor(res.lives) : 0;
    var raw = 10 + lines * 5 + (lives === maxL ? 15 : 0);
    return res.tag === 'review' ? Math.floor(raw / 2) : raw;
  }

  function rewardsForLevel(level) {
    var l = typeof level === 'number' && isFinite(level) && level >= 2 ? Math.floor(level) : 0;
    if (l < 2) return { hint: 0, heart: 0, freeze: 0 };
    var fifth = l % 5 === 0 ? 1 : 0;
    return { hint: 1, heart: fifth, freeze: fifth };
  }

  function rewardsForRange(fromLevel, toLevel) {
    var from = typeof fromLevel === 'number' && isFinite(fromLevel) && fromLevel >= 1 ? Math.floor(fromLevel) : 1;
    var to = typeof toLevel === 'number' && isFinite(toLevel) && toLevel >= 1 ? Math.floor(toLevel) : 1;
    var hint = 0;
    var heart = 0;
    var freeze = 0;
    for (var l = from + 1; l <= to; l++) {
      var r = rewardsForLevel(l);
      hint += r.hint;
      heart += r.heart;
      freeze += r.freeze;
    }
    return { hint: hint, heart: heart, freeze: freeze };
  }

  function nextMilestones(level, count) {
    var cur = typeof level === 'number' && isFinite(level) && level >= 1 ? Math.floor(level) : 1;
    var n = typeof count === 'number' && isFinite(count) && count > 0 ? Math.floor(count) : 5;
    var out = [];
    for (var i = 1; i <= n; i++) {
      var l = cur + i;
      out.push({
        level: l,
        rewards: rewardsForLevel(l),
        major: l % 5 === 0
      });
    }
    return out;
  }

  function cleanState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { xp: 0, rew: 1 };
    }
    var xp = cleanXp(raw.xp);
    var cur = levelInfo(xp).level;
    var rew = typeof raw.rew === 'number' && isFinite(raw.rew) && raw.rew >= 1
      ? Math.floor(raw.rew)
      : Math.max(1, cur);
    return { xp: xp, rew: Math.max(1, rew) };
  }

  function validUid(v) {
    if (typeof v !== 'string') return '';
    var s = v.trim();
    if (!s || s.length > 120 || s === '__proto__' || s === 'constructor' || s === 'prototype') return '';
    return s;
  }

  function cleanFriendLevels(raw) {
    var map = Object.create(null);
    if (!Array.isArray(raw)) return map;
    for (var i = 0; i < raw.length; i++) {
      var e = raw[i];
      if (!e || typeof e !== 'object') continue;
      var uid = validUid(e.userId);
      if (!uid) continue;
      var val = e.value;
      var lvl = val && typeof val === 'object' ? cleanLevel(val.l) : 0;
      if (lvl > 0) map[uid] = lvl;
    }
    return map;
  }

  var LevelCore = {
    MAX_LEVEL: MAX_LEVEL,
    MAX_XP: MAX_XP,
    xpForLevel: xpForLevel,
    levelInfo: levelInfo,
    roundXp: roundXp,
    rewardsForLevel: rewardsForLevel,
    rewardsForRange: rewardsForRange,
    nextMilestones: nextMilestones,
    cleanXp: cleanXp,
    cleanLevel: cleanLevel,
    cleanState: cleanState,
    cleanFriendLevels: cleanFriendLevels
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LevelCore;
    return;
  }

  var UBM = root.UBM;
  var C = root.UBMCore;
  if (!UBM) return;

  var doc = root.document;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var RING_R = 13.5;
  var RING_C = 2 * Math.PI * RING_R;

  UBM.addStrings({
    mn: {
      levelMode: 'Түвшин',
      levelTitle: 'Түвшин',
      levelName: 'Түвшин %l',
      levelProgress: 'Түвшин %l · %x/%n',
      levelXpUnit: '%x/%n XP',
      levelTotalXp: 'Нийт: %s XP',
      levelRulesTitle: 'XP авах дүрэм',
      levelRuleRound: 'Дууссан үе бүрт: +10 XP',
      levelRuleLine: 'Зөв мөр бүрт: +5 XP',
      levelRuleFull: 'Бүтэн амьтай дуусвал: +15 XP',
      levelRuleReview: 'Давтлага горимд (review): хагас XP',
      levelRuleX2: '×2 оноо XP-г үржүүлэхгүй',
      levelMilestonesTitle: 'Дараагийн 5 түвшин',
      levelMilestonesSub: '5 дахь түвшин бүрт нэмэлт шагналтай',
      levelUpHead: 'Түвшин ахилаа!',
      levelRewardPrefix: 'Шагнал: ',
      levelRewHint: '+%s санамж',
      levelRewHeart: '+%s амь',
      levelRewFreeze: '+%s хамгаалалт',
      levelChip: 'Lv %s',
      levelHudAria: 'Түвшин %l (%x/%n XP)'
    },
    en: {
      levelMode: 'Level',
      levelTitle: 'Level',
      levelName: 'Level %l',
      levelProgress: 'Level %l · %x/%n',
      levelXpUnit: '%x/%n XP',
      levelTotalXp: 'Total: %s XP',
      levelRulesTitle: 'How to earn XP',
      levelRuleRound: 'Each finished round: +10 XP',
      levelRuleLine: 'Each correct line: +5 XP',
      levelRuleFull: 'Full lives bonus: +15 XP',
      levelRuleReview: 'Review mode: half XP',
      levelRuleX2: '2× score does not double XP',
      levelMilestonesTitle: 'Next 5 milestones',
      levelMilestonesSub: 'Bonus rewards every 5th level',
      levelUpHead: 'Level Up!',
      levelRewardPrefix: 'Reward: ',
      levelRewHint: '+%s hint',
      levelRewHints: '+%s hints',
      levelRewHeart: '+%s heart',
      levelRewHearts: '+%s hearts',
      levelRewFreeze: '+%s freeze',
      levelRewFreezes: '+%s freezes',
      levelChip: 'Lv %s',
      levelHudAria: 'Level %l (%x/%n XP)'
    }
  });

  var levelState = { xp: 0, rew: 1 };
  var loaded = false;
  var loadSeq = 0;
  var lastUser;
  var firstScreenDone = false;
  var pendingFinishes = [];
  var processedIds = Object.create(null);
  var lastRound = null;
  var pendingLevelUp = null;
  var friendLevels = Object.create(null);
  var lastFriendFetch = 0;
  var friendFetchInFlight = null;
  var friendSeq = 0;
  var publishedLevel = 0;

  var hudBtn = null;
  var hudArc = null;
  var hudNum = null;

  var endBox = null;
  var endCard = null;
  var endLbl = null;
  var endGain = null;
  var endFill = null;
  var upCard = null;
  var upNum = null;
  var upTitle = null;
  var upRew = null;
  var resUpCard = null;
  var endAnimSeq = 0;

  var dlgOpen = false;
  var dlg = null;
  var titleEl = null;
  var closeBtn = null;
  var heroLvEl = null;
  var heroTitleEl = null;
  var heroTotalEl = null;
  var heroBarFill = null;
  var heroXpEl = null;
  var rulesTitleEl = null;
  var ruleEls = [];
  var msTitleEl = null;
  var msSubEl = null;
  var msListEl = null;

  function $(id) { return doc.getElementById(id); }
  function noop() {}

  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function clock() {
    return root.performance && root.performance.now ? root.performance.now() : Date.now();
  }

  function isReducedMotion() {
    try {
      return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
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

  function svgIcon(id) {
    var s = doc.createElementNS(SVG_NS, 'svg');
    var u = doc.createElementNS(SVG_NS, 'use');
    s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }

  function injectSprite() {
    if (!doc.body || $('levelSprite')) return;
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.id = 'levelSprite';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    var sym = doc.createElementNS(SVG_NS, 'symbol');
    sym.setAttribute('id', 'level-star');
    sym.setAttribute('viewBox', '0 0 24 24');
    var path = doc.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', 'M12 2.4l2.7 5.6 6.2.9-4.5 4.4 1.1 6.2L12 16.6l-5.5 2.9 1.1-6.2-4.5-4.4 6.2-.9L12 2.4z');
    sym.appendChild(path);
    svg.appendChild(sym);
    doc.body.appendChild(svg);
  }

  function friendsApi(forList) {
    try {
      var u = root.Usion;
      var f = u && u.cloud && u.cloud.friends;
      if (!f) return null;
      return forList ? (typeof f.list === 'function' ? f : null) : (typeof f.set === 'function' ? f : null);
    } catch (e) {
      return null;
    }
  }

  function isGuest() {
    var uid = UBM.userId();
    return !uid || /^guest_/.test(uid);
  }

  function saveState() {
    UBM.store.set(KEY_LEVEL, { xp: levelState.xp, rew: levelState.rew });
  }

  function formatRewards(r, withPrefix) {
    var parts = [];
    var en = UBM.lang() === 'en';
    if (r.hint > 0) {
      var hk = en && r.hint > 1 ? 'levelRewHints' : 'levelRewHint';
      parts.push(UBM.t(hk).replace('%s', String(r.hint)));
    }
    if (r.heart > 0) {
      var htk = en && r.heart > 1 ? 'levelRewHearts' : 'levelRewHeart';
      parts.push(UBM.t(htk).replace('%s', String(r.heart)));
    }
    if (r.freeze > 0) {
      var fk = en && r.freeze > 1 ? 'levelRewFreezes' : 'levelRewFreeze';
      parts.push(UBM.t(fk).replace('%s', String(r.freeze)));
    }
    var joined = parts.join(', ');
    return withPrefix && joined ? UBM.t('levelRewardPrefix') + joined : joined;
  }

  function publishLevel(lvl) {
    var clean = Math.max(1, Math.min(MAX_LEVEL, lvl | 0));
    if (isGuest()) return;
    var cf = friendsApi(false);
    if (!cf) return;
    publishedLevel = clean;
    timed(attempt(function () {
      return cf.set(CLOUD_KEY, { l: clean });
    }), CLOUD_MS).catch(noop);
  }

  function grantRewards(rewards) {
    if (!rewards) return;
    if (rewards.hint > 0) UBM.grant('hint', rewards.hint);
    if (rewards.heart > 0) UBM.grant('heart', rewards.heart);
    if (rewards.freeze > 0) UBM.grant('freeze', rewards.freeze);
  }

  function applyEarnedXp(resId, xpGain) {
    var prevInfo = levelInfo(levelState.xp);
    var gain = cleanXp(xpGain);
    levelState.xp = cleanXp(levelState.xp + gain);
    var nextInfo = levelInfo(levelState.xp);
    var rewardBase = Math.max(prevInfo.level, levelState.rew);
    var rewards = null;
    if (nextInfo.level > rewardBase) {
      rewards = rewardsForRange(rewardBase, nextInfo.level);
      levelState.rew = nextInfo.level;
    } else if (levelState.rew < nextInfo.level) {
      levelState.rew = nextInfo.level;
    }
    saveState();
    if (rewards && (rewards.hint > 0 || rewards.heart > 0 || rewards.freeze > 0)) {
      grantRewards(rewards);
      pendingLevelUp = {
        resId: resId,
        from: prevInfo.level,
        to: nextInfo.level,
        rewards: rewards
      };
    }
    lastRound = {
      resId: resId,
      gained: gain,
      info: nextInfo,
      levelUp: nextInfo.level > prevInfo.level ? pendingLevelUp : null
    };
    if (nextInfo.level !== prevInfo.level && nextInfo.level !== publishedLevel) {
      publishLevel(nextInfo.level);
    }
    renderHudBadge();
    redecorateBoard();
    if (dlgOpen) renderDialog();
  }

  function ensureHudBadge() {
    var hud = $('hud');
    if (!hud) return null;
    if (hudBtn && hudBtn.parentNode === hud) return hudBtn;
    if (!hudBtn) {
      hudBtn = el('button', 'lvl-hud');
      hudBtn.id = 'levelHud';
      hudBtn.type = 'button';
      hudBtn.setAttribute('aria-haspopup', 'dialog');

      var ring = doc.createElementNS(SVG_NS, 'svg');
      ring.setAttribute('class', 'lvl-hud-svg');
      ring.setAttribute('viewBox', '0 0 32 32');
      ring.setAttribute('aria-hidden', 'true');

      var track = doc.createElementNS(SVG_NS, 'circle');
      track.setAttribute('class', 'lvl-hud-track');
      track.setAttribute('cx', '16');
      track.setAttribute('cy', '16');
      track.setAttribute('r', String(RING_R));

      hudArc = doc.createElementNS(SVG_NS, 'circle');
      hudArc.setAttribute('class', 'lvl-hud-arc');
      hudArc.setAttribute('cx', '16');
      hudArc.setAttribute('cy', '16');
      hudArc.setAttribute('r', String(RING_R));
      hudArc.style.strokeDasharray = RING_C.toFixed(2);
      hudArc.style.strokeDashoffset = RING_C.toFixed(2);

      ring.appendChild(track);
      ring.appendChild(hudArc);
      hudNum = el('span', 'lvl-hud-num', '1');
      hudBtn.appendChild(ring);
      hudBtn.appendChild(hudNum);
      hudBtn.addEventListener('click', openDlg);
    }
    hud.appendChild(hudBtn);
    return hudBtn;
  }

  function renderHudBadge() {
    if (!ensureHudBadge()) return;
    var info = levelInfo(levelState.xp);
    var dispLvl = Math.min(MAX_LEVEL, info.level);
    var offset = RING_C * (1 - info.progress);
    if (hudNum && hudNum.textContent !== String(dispLvl)) {
      hudNum.textContent = String(dispLvl);
    }
    if (hudArc) {
      hudArc.style.strokeDashoffset = offset.toFixed(2);
    }
    hudBtn.classList.toggle('is-big', dispLvl >= 100);
    hudBtn.setAttribute(
      'aria-label',
      UBM.t('levelHudAria')
        .replace('%l', String(info.level))
        .replace('%x', String(info.into))
        .replace('%n', String(info.need))
    );
  }

  function levelForUser(uid) {
    if (!uid || typeof uid !== 'string') return 0;
    if (loaded && uid === UBM.userId()) {
      return Math.max(1, Math.min(MAX_LEVEL, levelInfo(levelState.xp).level));
    }
    if (hasOwn.call(friendLevels, uid)) {
      return cleanLevel(friendLevels[uid]);
    }
    return 0;
  }

  function decorateRow(rowEl, uid) {
    if (!rowEl) return;
    var sc = rowEl.querySelector('.sc');
    if (!sc) return;
    var lvl = levelForUser(uid);
    var prev = rowEl.getAttribute('data-lvl');
    if ((lvl > 0 ? String(lvl) : '') === (prev || '')) return;
    var old = rowEl.querySelector('.lvl-row-chip');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    rowEl.classList.remove('lvl-row');
    if (!lvl) {
      rowEl.removeAttribute('data-lvl');
      return;
    }
    rowEl.setAttribute('data-lvl', String(lvl));
    rowEl.classList.add('lvl-row');
    var chip = el('span', 'lvl-row-chip', UBM.t('levelChip').replace('%s', String(lvl)));
    sc.parentNode.insertBefore(chip, sc);
  }

  function redecorateBoard() {
    var box = $('lb');
    if (!box) return;
    var rows = box.querySelectorAll('[data-uid]');
    for (var i = 0; i < rows.length; i++) {
      decorateRow(rows[i], rows[i].getAttribute('data-uid'));
    }
  }

  function fetchFriendLevels(force) {
    var cf = friendsApi(true);
    if (!cf) return Promise.resolve(friendLevels);
    var now = Date.now();
    if (!force && lastFriendFetch > 0 && now - lastFriendFetch < FRIEND_TTL_MS) {
      return Promise.resolve(friendLevels);
    }
    if (friendFetchInFlight) return friendFetchInFlight;
    var seq = ++friendSeq;
    lastFriendFetch = now;
    friendFetchInFlight = timed(attempt(function () {
      return cf.list(CLOUD_KEY);
    }), CLOUD_MS).then(function (raw) {
      friendFetchInFlight = null;
      if (seq !== friendSeq) return friendLevels;
      friendLevels = cleanFriendLevels(raw);
      redecorateBoard();
      return friendLevels;
    }, function () {
      friendFetchInFlight = null;
      return friendLevels;
    });
    return friendFetchInFlight;
  }

  function ensureEndBlock() {
    var meta = $('endMeta');
    if (!meta || !meta.parentNode) return null;
    if (!endBox) {
      endBox = el('div', 'lvl-end');
      endBox.id = 'levelEnd';

      endCard = el('div', 'lvl-end-card');
      var top = el('div', 'lvl-end-top');
      endLbl = el('span', 'lvl-end-lbl');
      endLbl.id = 'levelEndLbl';
      endGain = el('span', 'lvl-end-gain');
      endGain.id = 'levelEndGain';
      top.appendChild(endLbl);
      top.appendChild(endGain);

      var track = el('div', 'lvl-bar-track');
      endFill = el('div', 'lvl-bar-fill');
      endFill.id = 'levelEndFill';
      track.appendChild(endFill);

      endCard.appendChild(top);
      endCard.appendChild(track);

      upCard = el('div', 'lvl-up-card');
      upCard.id = 'levelUpCard';
      upCard.hidden = true;
      var glow = el('div', 'lvl-up-glow');
      glow.setAttribute('aria-hidden', 'true');
      upNum = el('div', 'lvl-up-num');
      upNum.id = 'levelUpNum';
      var tx = el('div', 'lvl-up-tx');
      upTitle = el('b', 'lvl-up-title');
      upTitle.id = 'levelUpTitle';
      upRew = el('span', 'lvl-up-rew');
      upRew.id = 'levelUpRew';
      tx.appendChild(upTitle);
      tx.appendChild(upRew);
      upCard.appendChild(glow);
      upCard.appendChild(upNum);
      upCard.appendChild(tx);

      endBox.appendChild(endCard);
      endBox.appendChild(upCard);
    }
    if (endBox.parentNode !== meta.parentNode || endBox.nextSibling !== meta) {
      meta.parentNode.insertBefore(endBox, meta);
    }
    return endBox;
  }

  function animateGain(targetEl, toVal) {
    var seq = ++endAnimSeq;
    if (!targetEl) return;
    if (toVal <= 0 || isReducedMotion()) {
      targetEl.textContent = '+' + toVal + ' XP';
      return;
    }
    var t0 = clock();
    targetEl.textContent = '+0 XP';
    (function step() {
      if (seq !== endAnimSeq) return;
      var k = Math.min(1, (clock() - t0) / 700);
      var cur = Math.round(toVal * (1 - Math.pow(1 - k, 3)));
      targetEl.textContent = '+' + cur + ' XP';
      if (k < 1 && root.requestAnimationFrame) root.requestAnimationFrame(step);
      else targetEl.textContent = '+' + toVal + ' XP';
    })();
  }

  function renderEnd(res) {
    if (!ensureEndBlock()) return;
    var info = levelInfo(levelState.xp);
    var gained = 0;
    var lu = null;
    if (lastRound && (!res || lastRound.resId === res.id)) {
      gained = lastRound.gained;
      lu = lastRound.levelUp;
    } else if (res) {
      gained = roundXp(res);
    }

    endLbl.textContent = UBM.t('levelProgress')
      .replace('%l', String(info.level))
      .replace('%x', String(info.into))
      .replace('%n', String(info.need));
    endFill.style.width = Math.round(info.progress * 100) + '%';
    animateGain(endGain, gained);

    if (lu && lu.rewards) {
      upNum.textContent = String(lu.to);
      upTitle.textContent = UBM.t('levelUpHead');
      upRew.textContent = formatRewards(lu.rewards, true);
      upCard.hidden = false;
      if (pendingLevelUp && (!res || pendingLevelUp.resId === res.id)) {
        pendingLevelUp = null;
        UBM.sfx('win');
      }
    } else {
      upCard.hidden = true;
    }
  }

  function showResultsLevelUp() {
    if (!pendingLevelUp) return;
    var list = $('resList');
    if (!list || !list.parentNode) return;
    if (!resUpCard) {
      resUpCard = el('div', 'lvl-up-card');
      resUpCard.id = 'levelResUpCard';
      var glow = el('div', 'lvl-up-glow');
      glow.setAttribute('aria-hidden', 'true');
      resUpCard.appendChild(glow);
      resUpCard.appendChild(el('div', 'lvl-up-num'));
      var tx = el('div', 'lvl-up-tx');
      tx.appendChild(el('b', 'lvl-up-title'));
      tx.appendChild(el('span', 'lvl-up-rew'));
      resUpCard.appendChild(tx);
    }
    resUpCard.querySelector('.lvl-up-num').textContent = String(pendingLevelUp.to);
    resUpCard.querySelector('.lvl-up-title').textContent = UBM.t('levelUpHead');
    resUpCard.querySelector('.lvl-up-rew').textContent = formatRewards(pendingLevelUp.rewards, true);
    resUpCard.hidden = false;
    if (resUpCard.parentNode !== list.parentNode || resUpCard.nextSibling !== list) {
      list.parentNode.insertBefore(resUpCard, list);
    }
    pendingLevelUp = null;
    UBM.sfx('win');
  }

  function renderDialog() {
    if (!dlg) return;
    var info = levelInfo(levelState.xp);
    titleEl.textContent = UBM.t('levelTitle');
    closeBtn.setAttribute('aria-label', UBM.t('close'));
    heroLvEl.textContent = String(info.level);
    heroTitleEl.textContent = UBM.t('levelName').replace('%l', String(info.level));
    heroTotalEl.textContent = UBM.t('levelTotalXp').replace('%s', String(info.xp));
    heroBarFill.style.width = Math.round(info.progress * 100) + '%';
    heroXpEl.textContent = UBM.t('levelXpUnit')
      .replace('%x', String(info.into))
      .replace('%n', String(info.need));

    rulesTitleEl.textContent = UBM.t('levelRulesTitle');
    var ruleKeys = ['levelRuleRound', 'levelRuleLine', 'levelRuleFull', 'levelRuleReview', 'levelRuleX2'];
    for (var i = 0; i < ruleEls.length; i++) {
      ruleEls[i].textContent = UBM.t(ruleKeys[i]);
    }

    msTitleEl.textContent = UBM.t('levelMilestonesTitle');
    msSubEl.textContent = UBM.t('levelMilestonesSub');
    msListEl.textContent = '';
    var ms = nextMilestones(info.level, 5);
    for (var j = 0; j < ms.length; j++) {
      var item = ms[j];
      var row = el('div', 'lvl-ms-row' + (item.major ? ' is-major' : ''));
      var lv = el('span', 'lvl-ms-lv', UBM.t('levelChip').replace('%s', String(item.level)));
      var rw = el('span', 'lvl-ms-rw', formatRewards(item.rewards, false));
      row.appendChild(lv);
      row.appendChild(rw);
      msListEl.appendChild(row);
    }
  }

  function ensureDialog() {
    if (dlg) return;
    dlg = el('div', '');
    dlg.id = 'levelDlg';
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'levelT');
    dlg.hidden = true;

    var sheet = el('div', 'sheet');
    var sh = el('div', 'sh');
    titleEl = el('b', '');
    titleEl.id = 'levelT';

    closeBtn = el('button', 'x');
    closeBtn.id = 'levelX';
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

    sh.appendChild(titleEl);
    sh.appendChild(closeBtn);

    var body = el('div', 'lvl-body');

    var hero = el('div', 'lvl-hero');
    var heroTop = el('div', 'lvl-hero-top');
    heroLvEl = el('span', 'lvl-hero-badge');
    heroLvEl.id = 'levelSheetNum';
    var heroTx = el('div', 'lvl-hero-tx');
    heroTitleEl = el('div', 'lvl-hero-title');
    heroTotalEl = el('div', 'lvl-hero-total');
    heroTx.appendChild(heroTitleEl);
    heroTx.appendChild(heroTotalEl);
    heroTop.appendChild(heroLvEl);
    heroTop.appendChild(heroTx);

    var barTrack = el('div', 'lvl-bar-track');
    heroBarFill = el('div', 'lvl-bar-fill');
    barTrack.appendChild(heroBarFill);
    heroXpEl = el('div', 'lvl-hero-xp');
    heroXpEl.id = 'levelSheetXp';

    hero.appendChild(heroTop);
    hero.appendChild(barTrack);
    hero.appendChild(heroXpEl);

    var rulesCard = el('div', 'lvl-card');
    rulesTitleEl = el('div', 'lvl-card-title');
    var ruleList = el('ul', 'lvl-rules');
    ruleEls = [];
    for (var i = 0; i < 5; i++) {
      var li = el('li', 'lvl-rule');
      ruleList.appendChild(li);
      ruleEls.push(li);
    }
    rulesCard.appendChild(rulesTitleEl);
    rulesCard.appendChild(ruleList);

    var msCard = el('div', 'lvl-card');
    msTitleEl = el('div', 'lvl-card-title');
    msSubEl = el('div', 'lvl-card-sub');
    msListEl = el('div', 'lvl-ms-list');
    msListEl.id = 'levelMilestones';
    msCard.appendChild(msTitleEl);
    msCard.appendChild(msSubEl);
    msCard.appendChild(msListEl);

    body.appendChild(hero);
    body.appendChild(rulesCard);
    body.appendChild(msCard);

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

  function openDlg() {
    injectSprite();
    ensureDialog();
    dlgOpen = true;
    renderDialog();
    dlg.hidden = false;
  }

  function closeDlg() {
    if (!dlgOpen || !dlg) return;
    dlgOpen = false;
    dlg.hidden = true;
  }

  function drainPending(uid) {
    if (!pendingFinishes.length) return;
    var keep = [];
    var matched = [];
    for (var i = 0; i < pendingFinishes.length; i++) {
      var item = pendingFinishes[i];
      if (item.userId === uid) matched.push(item);
      else keep.push(item);
    }
    pendingFinishes = keep;
    for (var j = 0; j < matched.length; j++) {
      applyEarnedXp(matched[j].resId, matched[j].xp);
    }
    if (matched.length && UBM.state().screen === 'end') {
      renderEnd(null);
    }
  }

  function loadUserState() {
    var seq = ++loadSeq;
    var uid = UBM.userId();
    if (uid !== lastUser) {
      friendLevels = Object.create(null);
      lastFriendFetch = 0;
      friendFetchInFlight = null;
      friendSeq++;
      publishedLevel = 0;
    }
    lastUser = uid;
    loaded = false;
    UBM.store.get(KEY_LEVEL, 1500).then(function (raw) {
      if (seq !== loadSeq) return;
      levelState = cleanState(raw);
      loaded = true;
      drainPending(uid);
      renderHudBadge();
      redecorateBoard();
      if (UBM.state().screen === 'end') renderEnd(null);
      if (dlgOpen) renderDialog();
    }, function () {
      if (seq !== loadSeq) return;
      levelState = cleanState(null);
      loaded = true;
      drainPending(uid);
      renderHudBadge();
      redecorateBoard();
      if (UBM.state().screen === 'end') renderEnd(null);
      if (dlgOpen) renderDialog();
    });
  }

  function onFinish(res) {
    if (!res || typeof res !== 'object') return;
    var rid = res.id || ('r-' + Date.now() + '-' + Math.random());
    if (hasOwn.call(processedIds, rid)) return;
    processedIds[rid] = true;

    var xp = roundXp(res);
    var uid = UBM.userId();
    if (uid !== lastUser) {
      pendingFinishes.push({ resId: rid, xp: xp, userId: uid });
      lastRound = { resId: rid, gained: xp, info: levelInfo(levelState.xp), levelUp: null };
      loadUserState();
      return;
    }
    if (!loaded) {
      pendingFinishes.push({ resId: rid, xp: xp, userId: uid });
      lastRound = { resId: rid, gained: xp, info: levelInfo(levelState.xp), levelUp: null };
      return;
    }
    applyEarnedXp(rid, xp);
  }

  function init() {
    injectSprite();

    UBM.addMode({
      id: 'level',
      labelKey: 'levelMode',
      ic: 'level-star',
      run: openDlg
    });

    UBM.on('finish', onFinish);

    UBM.on('end', function (res) {
      renderEnd(res);
      redecorateBoard();
    });

    UBM.on('row', function (rowEl, uid) {
      decorateRow(rowEl, uid);
      fetchFriendLevels(false);
    });

    UBM.on('screen', function (name) {
      if (dlgOpen) closeDlg();
      if (!firstScreenDone || UBM.userId() !== lastUser) {
        firstScreenDone = true;
        loadUserState();
      } else {
        renderHudBadge();
      }
      if (name === 'results') {
        showResultsLevelUp();
      } else if (resUpCard) {
        resUpCard.hidden = true;
      }
    });

    var prevOnInit = UBM.onInit;
    UBM.onInit = function (cfg) {
      if (typeof prevOnInit === 'function') prevOnInit.call(this, cfg);
      if (UBM.userId() !== lastUser || !loaded) loadUserState();
      else {
        renderHudBadge();
        redecorateBoard();
      }
      if (dlgOpen) renderDialog();
      if (UBM.state().screen === 'end') renderEnd(null);
    };

    if (doc.readyState === 'loading') {
      doc.addEventListener('DOMContentLoaded', function () {
        injectSprite();
        renderHudBadge();
      });
    } else {
      renderHudBadge();
    }

    loadUserState();
  }

  init();
})(this);
