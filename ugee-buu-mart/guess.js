(function (root) {
  'use strict';

  var UBM = root.UBM;
  var C = root.UBMCore;
  if (!UBM) return;

  var TOTAL = 10;
  var LIVES = C && C.LIVES ? C.LIVES : 3;
  var CLIP_SEC = 8;
  var SPEED_MS = C && C.SPEED_MS ? C.SPEED_MS : 15000;
  var KEY_BEST = 'ubm:guess:best';
  var CLOUD_KEY = 'guess';
  var REVEAL_OK_MS = 750;
  var REVEAL_BAD_MS = 1150;
  var MAX_FAIL_STREAK = 3;
  var TOP_POPULAR = 20;
  var LABELS = ['A', 'B', 'C', 'D'];

  UBM.addStrings({
    mn: {
      guessMode: 'Дуу таах',
      guessIntroHint: '8 секундийн хэсгийг сонсоод дууны нэрийг таагаарай',
      guessSongsCount: '%s дуу',
      guessStart: 'Эхлэх',
      guessReplay: 'Дахин сонсох',
      guessListening: 'Сонсож байна…',
      guessClipDone: 'Хэсэг дууслаа',
      guessSkipToast: 'Дуу ачаалсангүй, алгаслаа',
      guessErrTitle: 'Аудио тоглуулж чадсангүй',
      guessErrDesc: 'Дууны хэсгийг ачаалахад алдаа гарлаа',
      guessNoPre: 'Энэ горимд тохирох дуу олдсонгүй',
      guessRetry: 'Дахин оролдох',
      guessBack: 'Буцах',
      guessAgain: 'Дахин',
      guessBest: 'Шилдэг: %s',
      guessNewBest: 'Шинэ дээд оноо!',
      guessCorrectCount: '%s/%s зөв',
      guessFriends: 'Найзууд',
      guessEmpty: 'Одоохондоо хоосон',
      guessClose: 'Хаах',
      guessMe: 'Би'
    },
    en: {
      guessMode: 'Guess the song',
      guessIntroHint: 'Listen to an 8s clip and guess the song title',
      guessSongsCount: '%s songs',
      guessStart: 'Start',
      guessReplay: 'Replay clip',
      guessListening: 'Listening…',
      guessClipDone: 'Clip finished',
      guessSkipToast: 'Audio failed, skipping',
      guessErrTitle: 'Could not play audio',
      guessErrDesc: 'There was a problem loading the song previews',
      guessNoPre: 'No song previews available',
      guessRetry: 'Try again',
      guessBack: 'Back',
      guessAgain: 'Again',
      guessBest: 'Best: %s',
      guessNewBest: 'New best!',
      guessCorrectCount: '%s/%s correct',
      guessFriends: 'Friends',
      guessEmpty: 'No records yet',
      guessClose: 'Close',
      guessMe: 'Me'
    }
  });

  var doc = root.document;
  var NS = 'http://www.w3.org/2000/svg';
  var overlay = null;
  var audio = null;
  var curUrl = '';
  var phase = 'closed';
  var singer = null;
  var pool = [];
  var questions = [];
  var qIdx = 0;
  var score = 0;
  var correctCount = 0;
  var lives = LIVES;
  var bestScore = 0;
  var newBest = false;
  var locked = false;
  var qSeq = 0;
  var failStreak = 0;
  var errGuard = false;
  var clipStart = null;
  var clipLen = CLIP_SEC;
  var clipActive = false;
  var clipPlayed = false;
  var qT0 = 0;
  var qPausedAt = 0;
  var revealTimer = 0;
  var clipTimer = 0;
  var friendsSeq = 0;
  var ui = {};

  function t(k) { return UBM.t(k); }
  function clock() { return root.performance && root.performance.now ? root.performance.now() : Date.now(); }
  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function setText(e, s) { if (e && e.textContent !== s) e.textContent = s; }
  function replay(e, cls) {
    if (!e) return;
    e.classList.remove(cls);
    void e.offsetWidth;
    e.classList.add(cls);
  }
  function svgEl(id) {
    var s = doc.createElementNS(NS, 'svg');
    var u = doc.createElementNS(NS, 'use');
    s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }
  function closeBtn(id) {
    var b = el('button', 'x');
    if (id) b.id = id;
    b.type = 'button';
    b.setAttribute('aria-label', t('guessClose'));
    var s = doc.createElementNS(NS, 'svg');
    var p = doc.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', 'M6 6l12 12M18 6L6 18');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2.6');
    p.setAttribute('stroke-linecap', 'round');
    s.appendChild(p);
    b.appendChild(s);
    b.addEventListener('click', closeGuess);
    return b;
  }
  function makeHearts() {
    var box = el('span', 'hearts');
    box.setAttribute('role', 'img');
    for (var i = 0; i < LIVES; i++) {
      var ic = el('i');
      ic.appendChild(svgEl('hrt'));
      box.appendChild(ic);
    }
    return box;
  }
  function paintHearts(box, curLives) {
    if (!box) return;
    var hs = box.children;
    for (var i = 0; i < hs.length; i++) {
      hs[i].classList.toggle('off', i >= curLives);
    }
    box.setAttribute('aria-label', t('lives') + ': ' + curLives);
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }
  function songPool(group) {
    if (!group || !Array.isArray(group.songs)) return [];
    var seen = {};
    var out = [];
    for (var i = 0; i < group.songs.length; i++) {
      var s = group.songs[i];
      if (!s || !s.t || seen[s.t]) continue;
      var gid = s.gid || group.id;
      var url = UBM.media.pre(gid, s.t);
      if (url) {
        seen[s.t] = true;
        out.push({ gid: gid, song: s.t, url: url });
      }
    }
    return out;
  }
  function fallbackDecoys(used, need) {
    var groups = UBM.groups();
    var all = [];
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (!g || g.pack) continue;
      var p = songPool(g);
      for (var j = 0; j < p.length; j++) {
        if (!used[p[j].song]) {
          used[p[j].song] = true;
          all.push(p[j].song);
        }
      }
    }
    return shuffle(all).slice(0, need);
  }
  function buildQuestions(list, count) {
    var total = count || TOTAL;
    if (!list || !list.length) return [];
    var targets = [];
    while (targets.length < total) {
      var pass = shuffle(list);
      if (targets.length && pass.length > 1 && pass[0].song === targets[targets.length - 1].song) {
        var tmp = pass[0];
        pass[0] = pass[1];
        pass[1] = tmp;
      }
      for (var i = 0; i < pass.length && targets.length < total; i++) {
        targets.push(pass[i]);
      }
    }
    var out = [];
    for (var q = 0; q < targets.length; q++) {
      var item = targets[q];
      var others = [];
      var used = {};
      used[item.song] = true;
      for (var j = 0; j < list.length; j++) {
        if (!used[list[j].song]) {
          used[list[j].song] = true;
          others.push(list[j].song);
        }
      }
      var decoys = shuffle(others).slice(0, 3);
      if (decoys.length < 3) {
        var extra = fallbackDecoys(used, 3 - decoys.length);
        for (var k = 0; k < extra.length; k++) decoys.push(extra[k]);
      }
      out.push({
        gid: item.gid,
        song: item.song,
        url: item.url,
        options: shuffle([item.song].concat(decoys)),
        answer: item.song
      });
    }
    return out;
  }
  function pickSinger() {
    var st = UBM.state();
    var cur = st && st.groupId ? UBM.groupById(st.groupId) : null;
    if (cur) {
      var curPool = songPool(cur);
      if (curPool.length >= 4) return { group: cur, pool: curPool };
    }
    var groups = UBM.groups();
    var best8 = [];
    var best4 = [];
    var best1 = [];
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (!g || g.pack) continue;
      var p = songPool(g);
      if (p.length >= 8) best8.push({ group: g, pool: p });
      else if (p.length >= 4) best4.push({ group: g, pool: p });
      else if (p.length >= 1) best1.push({ group: g, pool: p });
    }
    if (best8.length) {
      var cap = Math.min(TOP_POPULAR, best8.length);
      return best8[Math.floor(Math.random() * cap)];
    }
    if (best4.length) return best4[Math.floor(Math.random() * best4.length)];
    if (best1.length) return best1[Math.floor(Math.random() * best1.length)];
    return cur ? { group: cur, pool: [] } : null;
  }
  function scoreFor(ms) {
    var d = ms < 0 ? 0 : ms;
    return 100 + Math.round(100 * Math.max(0, 1 - d / SPEED_MS));
  }
  function parseScore(v) {
    if (typeof v === 'number' && isFinite(v) && v > 0) return Math.floor(v);
    if (v && typeof v === 'object' && typeof v.s === 'number' && isFinite(v.s) && v.s > 0) return Math.floor(v.s);
    return 0;
  }
  function cleanStr(v, max) {
    return typeof v === 'string' ? v.trim().slice(0, max) : '';
  }
  function cleanAv(v) {
    return typeof v === 'string' && /^https?:\/\//i.test(v) && v.length <= 500 ? v : '';
  }
  function cloudFriends(needList) {
    try {
      var u = root.Usion;
      var f = u && u.cloud && u.cloud.friends;
      if (!f) return null;
      if (needList) return typeof f.list === 'function' ? f : null;
      return typeof f.set === 'function' ? f : null;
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
    if (doc.getElementById('guess-sprite')) return;
    var s = doc.createElementNS(NS, 'svg');
    s.id = 'guess-sprite';
    s.setAttribute('width', '0');
    s.setAttribute('height', '0');
    s.style.position = 'absolute';
    s.setAttribute('aria-hidden', 'true');
    var syms = [
      ['guess-ic', 'M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z'],
      ['guess-replay', 'M12 5V2L7 6.5 12 11V7.5a5.5 5.5 0 1 1-5.3 7H4.6A7.5 7.5 0 1 0 12 5z'],
      ['guess-err', 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z']
    ];
    for (var i = 0; i < syms.length; i++) {
      var sym = doc.createElementNS(NS, 'symbol');
      sym.id = syms[i][0];
      sym.setAttribute('viewBox', '0 0 24 24');
      var path = doc.createElementNS(NS, 'path');
      path.setAttribute('fill', 'currentColor');
      path.setAttribute('d', syms[i][1]);
      sym.appendChild(path);
      s.appendChild(sym);
    }
    doc.body.appendChild(s);
  }

  function ensureAudio() {
    if (audio) return audio;
    audio = doc.createElement('audio');
    audio.preload = 'auto';
    audio.addEventListener('loadedmetadata', function () {
      if (phase !== 'play' || clipStart !== null) return;
      var dur = audio.duration;
      clipLen = isFinite(dur) && dur > 0 && dur < CLIP_SEC ? dur : CLIP_SEC;
      var maxStart = isFinite(dur) && dur > CLIP_SEC ? dur - CLIP_SEC : 0;
      clipStart = maxStart > 0 ? Math.random() * maxStart : 0;
      if (clipStart > 0.05) {
        try { audio.currentTime = clipStart; } catch (e) {}
      }
    });
    audio.addEventListener('playing', function () {
      if (phase !== 'play') return;
      failStreak = 0;
      setEqPlaying(true);
      setText(ui.status, t('guessListening'));
      startClipTick();
    });
    audio.addEventListener('pause', function () {
      setEqPlaying(false);
    });
    audio.addEventListener('ended', function () {
      if (phase === 'play') finishClip();
    });
    audio.addEventListener('error', function () {
      if (phase === 'play' && !locked) onAudioFail(qSeq);
    });
    return audio;
  }

  function setEqPlaying(on) {
    if (ui.eq) ui.eq.classList.toggle('on', !!on);
  }
  function stopClipTick() {
    clearInterval(clipTimer);
    clipTimer = 0;
  }
  function stopAudioOnly() {
    stopClipTick();
    setEqPlaying(false);
    clipActive = false;
    if (!audio) return;
    try { audio.pause(); } catch (e) {}
  }
  function unloadAudio() {
    stopAudioOnly();
    curUrl = '';
    if (!audio) return;
    try {
      audio.removeAttribute('src');
    } catch (e) {}
  }
  function finishClip() {
    stopAudioOnly();
    clipPlayed = true;
    if (ui.fill) ui.fill.style.width = '100%';
    if (ui.status) setText(ui.status, t('guessClipDone'));
  }
  function startClipTick() {
    stopClipTick();
    clipTimer = setInterval(function () {
      if (phase !== 'play' || !clipActive || !audio || audio.paused) return;
      if (clipStart === null) return;
      var pos = Math.max(0, audio.currentTime - clipStart);
      var pct = Math.min(1, pos / Math.max(0.1, clipLen));
      if (ui.fill) ui.fill.style.width = (pct * 100).toFixed(1) + '%';
      if (pos >= clipLen) finishClip();
    }, 60);
  }
  function attemptPlay(seq) {
    if (!audio) return;
    try {
      var p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function (err) {
          if (seq !== qSeq || phase !== 'play' || locked) return;
          if (err && err.name === 'AbortError') return;
          onAudioFail(seq);
        });
      }
    } catch (e) {
      if (seq === qSeq && phase === 'play' && !locked) onAudioFail(seq);
    }
  }
  function silenceBgm() {
    UBM.musicStop();
    var bgm = doc.getElementById('bgm');
    if (bgm && !bgm.paused) {
      try { bgm.pause(); } catch (e) {}
    }
  }
  function playClip(isReplay) {
    silenceBgm();
    var a = ensureAudio();
    var q = questions[qIdx];
    if (!q || !q.url) {
      onAudioFail(qSeq);
      return;
    }
    var seq = qSeq;
    clipActive = true;
    clipPlayed = false;
    if (ui.fill) ui.fill.style.width = '0%';
    setText(ui.status, t('guessListening'));
    if (isReplay && clipStart !== null && curUrl === q.url && a.readyState >= 1) {
      try { a.currentTime = clipStart; } catch (e) {}
      attemptPlay(seq);
      return;
    }
    if (!isReplay && curUrl === q.url && a.readyState >= 1 && isFinite(a.duration) && a.duration > 0) {
      var dur = a.duration;
      clipLen = dur < CLIP_SEC ? dur : CLIP_SEC;
      var maxStart = dur > CLIP_SEC ? dur - CLIP_SEC : 0;
      clipStart = maxStart > 0 ? Math.random() * maxStart : 0;
      try { a.currentTime = clipStart; } catch (e) {}
      attemptPlay(seq);
      return;
    }
    clipStart = null;
    curUrl = q.url;
    try { a.pause(); } catch (e) {}
    a.src = q.url;
    attemptPlay(seq);
  }

  function buildDom() {
    if (overlay) return;
    injectSprite();

    overlay = el('div');
    overlay.id = 'guess';
    overlay.hidden = true;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'guessTitle');
    overlay.appendChild(el('div', 'guess-glow'));

    var wrap = el('div', 'guess-wrap');
    overlay.appendChild(wrap);

    var introView = el('div', 'guess-view');
    var introTop = el('div', 'guess-top guess-top-intro');
    var badge = el('span', 'guess-badge');
    badge.id = 'guessTitle';
    badge.appendChild(svgEl('guess-ic'));
    var badgeLbl = el('span', '', t('guessMode'));
    badge.appendChild(badgeLbl);
    introTop.appendChild(badge);
    var introX = closeBtn('guessIntroX');
    introTop.appendChild(introX);
    introView.appendChild(introTop);

    var introCard = el('div', 'guess-card');
    var introAv = el('span', 'av guess-intro-av');
    introAv.setAttribute('aria-hidden', 'true');
    var introName = el('h2', 'guess-intro-nm');
    var introPills = el('div', 'guess-pills');
    var introCount = el('span', 'guess-pill');
    var introBest = el('span', 'guess-pill gold');
    introBest.hidden = true;
    introPills.appendChild(introCount);
    introPills.appendChild(introBest);
    var introHint = el('p', 'guess-hint');
    var startBtn = el('button', 'big gold');
    startBtn.id = 'guessStart';
    startBtn.type = 'button';
    startBtn.addEventListener('click', startGame);
    introCard.appendChild(introAv);
    introCard.appendChild(introName);
    introCard.appendChild(introPills);
    introCard.appendChild(introHint);
    introCard.appendChild(startBtn);
    introView.appendChild(introCard);

    var playView = el('div', 'guess-view guess-view-play');
    playView.hidden = true;
    var playTop = el('div', 'guess-top');
    var hud = el('div', 'guess-hud');
    var chip = el('div', 'guess-chip');
    var chipAv = el('span', 'av');
    chipAv.setAttribute('aria-hidden', 'true');
    var chipName = el('span', 'guess-chip-nm');
    chip.appendChild(chipAv);
    chip.appendChild(chipName);
    var prog = el('span', 'guess-prog');
    prog.id = 'guessProg';
    var hearts = makeHearts();
    hearts.id = 'guessHearts';
    var scoreEl = el('span', 'guess-score', '0');
    scoreEl.id = 'guessScore';
    hud.appendChild(chip);
    hud.appendChild(prog);
    hud.appendChild(hearts);
    hud.appendChild(scoreEl);
    playTop.appendChild(hud);
    var playX = closeBtn('guessPlayX');
    playTop.appendChild(playX);
    playView.appendChild(playTop);

    var playerCard = el('div', 'guess-card guess-player');
    var pop = el('div', 'guess-pop');
    pop.setAttribute('aria-hidden', 'true');
    var eq = el('div', 'guess-eq');
    eq.setAttribute('aria-hidden', 'true');
    for (var b = 0; b < 5; b++) eq.appendChild(el('span'));
    var bar = el('div', 'guess-bar');
    var fill = el('div', 'guess-fill');
    bar.appendChild(fill);
    var status = el('div', 'guess-status');
    var replayBtn = el('button', 'guess-replay');
    replayBtn.id = 'guessReplay';
    replayBtn.type = 'button';
    replayBtn.appendChild(svgEl('guess-replay'));
    var replayLbl = el('span');
    replayBtn.appendChild(replayLbl);
    replayBtn.addEventListener('click', function () {
      if (phase === 'play' && !locked) playClip(true);
    });
    playerCard.appendChild(pop);
    playerCard.appendChild(eq);
    playerCard.appendChild(bar);
    playerCard.appendChild(status);
    playerCard.appendChild(replayBtn);
    playView.appendChild(playerCard);

    var optsBox = el('div', 'guess-opts');
    optsBox.id = 'guessOpts';
    playView.appendChild(optsBox);

    var resView = el('div', 'guess-view guess-view-res');
    resView.hidden = true;
    var resTop = el('div', 'guess-top guess-top-intro');
    var resBadge = el('span', 'guess-badge');
    resBadge.appendChild(svgEl('guess-ic'));
    var resBadgeLbl = el('span');
    resBadge.appendChild(resBadgeLbl);
    resTop.appendChild(resBadge);
    var resX = closeBtn('guessResX');
    resTop.appendChild(resX);
    resView.appendChild(resTop);

    var resHead = el('h2', 'guess-res-head');
    resHead.id = 'guessResHead';
    var resWho = el('div', 'guess-res-who');
    var resAv = el('span', 'av');
    resAv.setAttribute('aria-hidden', 'true');
    var resNm = el('span', 'guess-res-nm');
    resWho.appendChild(resAv);
    resWho.appendChild(resNm);
    var resScore = el('div', 'guess-res-score', '0');
    resScore.id = 'guessResScore';
    var resMeta = el('div', 'guess-res-meta');
    var resHearts = makeHearts();
    var resCorrect = el('span');
    resCorrect.id = 'guessResCorrect';
    resMeta.appendChild(resHearts);
    resMeta.appendChild(resCorrect);
    var resPills = el('div', 'guess-pills');
    var resBest = el('span', 'guess-pill gold');
    resBest.id = 'guessResBest';
    var resNew = el('span', 'guess-pill gold');
    resNew.hidden = true;
    resPills.appendChild(resBest);
    resPills.appendChild(resNew);

    var resActs = el('div', 'guess-res-acts');
    var againBtn = el('button', 'big gold');
    againBtn.id = 'guessAgain';
    againBtn.type = 'button';
    againBtn.addEventListener('click', restartGame);
    var backBtn = el('button', 'btn2');
    backBtn.id = 'guessBack';
    backBtn.type = 'button';
    backBtn.addEventListener('click', closeGuess);
    resActs.appendChild(againBtn);
    resActs.appendChild(backBtn);

    var friendsBoard = el('div', 'board');
    friendsBoard.id = 'guessFriends';
    friendsBoard.hidden = true;
    var friendsTitle = el('h3', 'guess-board-title');
    var friendsList = el('div', 'guess-flist');
    friendsBoard.appendChild(friendsTitle);
    friendsBoard.appendChild(friendsList);

    resView.appendChild(resHead);
    resView.appendChild(resWho);
    resView.appendChild(resScore);
    resView.appendChild(resMeta);
    resView.appendChild(resPills);
    resView.appendChild(resActs);
    resView.appendChild(friendsBoard);

    var errView = el('div', 'guess-view');
    errView.id = 'guessErr';
    errView.hidden = true;
    var errTop = el('div', 'guess-top guess-top-intro');
    var errBadge = el('span', 'guess-badge');
    errBadge.appendChild(svgEl('guess-ic'));
    var errBadgeLbl = el('span');
    errBadge.appendChild(errBadgeLbl);
    errTop.appendChild(errBadge);
    var errX = closeBtn('guessErrX');
    errTop.appendChild(errX);
    errView.appendChild(errTop);

    var errCard = el('div', 'guess-card');
    var errIc = el('span', 'guess-err-ic');
    errIc.setAttribute('aria-hidden', 'true');
    errIc.appendChild(svgEl('guess-err'));
    var errTitle = el('h2', 'guess-err-title');
    var errDesc = el('p', 'guess-hint');
    var errRetry = el('button', 'big gold');
    errRetry.id = 'guessRetry';
    errRetry.type = 'button';
    errRetry.addEventListener('click', function () {
      if (!pool.length) {
        var picked = pickSinger();
        if (!picked || !picked.pool.length) return;
        singer = picked.group;
        pool = picked.pool;
      }
      startGame();
    });
    var errBack = el('button', 'btn2');
    errBack.id = 'guessErrBack';
    errBack.type = 'button';
    errBack.addEventListener('click', closeGuess);
    errCard.appendChild(errIc);
    errCard.appendChild(errTitle);
    errCard.appendChild(errDesc);
    errCard.appendChild(errRetry);
    errCard.appendChild(errBack);
    errView.appendChild(errCard);

    wrap.appendChild(introView);
    wrap.appendChild(playView);
    wrap.appendChild(resView);
    wrap.appendChild(errView);
    overlay.appendChild(wrap);
    ['pointerdown', 'touchend', 'click'].forEach(function (ev) {
      overlay.addEventListener(ev, function () {
        if (!overlay.hidden) silenceBgm();
      });
    });
    doc.body.appendChild(overlay);

    ui = {
      introView: introView,
      closeBtns: [introX, playX, resX, errX],
      badgeLbl: badgeLbl,
      introAv: introAv,
      introName: introName,
      introCount: introCount,
      introBest: introBest,
      introHint: introHint,
      startBtn: startBtn,
      playView: playView,
      chipAv: chipAv,
      chipName: chipName,
      prog: prog,
      hearts: hearts,
      scoreEl: scoreEl,
      pop: pop,
      eq: eq,
      fill: fill,
      status: status,
      replayLbl: replayLbl,
      optsBox: optsBox,
      resView: resView,
      resBadgeLbl: resBadgeLbl,
      resHead: resHead,
      resAv: resAv,
      resNm: resNm,
      resScore: resScore,
      resHearts: resHearts,
      resCorrect: resCorrect,
      resBest: resBest,
      resNew: resNew,
      againBtn: againBtn,
      backBtn: backBtn,
      friendsBoard: friendsBoard,
      friendsTitle: friendsTitle,
      friendsList: friendsList,
      errView: errView,
      errBadgeLbl: errBadgeLbl,
      errTitle: errTitle,
      errDesc: errDesc,
      errRetry: errRetry,
      errBack: errBack
    };
  }

  function setView(name) {
    phase = name;
    if (!ui.introView) return;
    ui.introView.hidden = name !== 'intro';
    ui.playView.hidden = name !== 'play';
    ui.resView.hidden = name !== 'result';
    ui.errView.hidden = name !== 'error';
    if (overlay) overlay.scrollTop = 0;
  }

  function applyTexts() {
    if (!ui.introView) return;
    setText(ui.badgeLbl, t('guessMode'));
    setText(ui.resBadgeLbl, t('guessMode'));
    setText(ui.errBadgeLbl, t('guessMode'));
    setText(ui.introHint, t('guessIntroHint'));
    setText(ui.startBtn, t('guessStart'));
    setText(ui.replayLbl, t('guessReplay'));
    setText(ui.againBtn, t('guessAgain'));
    setText(ui.backBtn, t('guessBack'));
    setText(ui.friendsTitle, t('guessFriends'));
    setText(ui.errRetry, t('guessRetry'));
    setText(ui.errBack, t('guessBack'));
    setText(ui.resNew, t('guessNewBest'));
    if (ui.closeBtns) {
      var cl = t('guessClose');
      for (var i = 0; i < ui.closeBtns.length; i++) ui.closeBtns[i].setAttribute('aria-label', cl);
    }
  }

  function openGuess() {
    buildDom();
    applyTexts();
    UBM.closeDialogs();
    silenceBgm();
    clearTimeout(revealTimer);
    revealTimer = 0;
    unloadAudio();
    qSeq++;
    locked = false;
    failStreak = 0;
    questions = [];
    qIdx = 0;
    score = 0;
    correctCount = 0;
    lives = LIVES;

    var picked = pickSinger();
    singer = picked ? picked.group : null;
    pool = picked ? picked.pool : [];
    overlay.hidden = false;

    if (!singer || !pool.length) {
      showError('empty');
      return;
    }

    UBM.avatar(ui.introAv, singer);
    setText(ui.introName, singer.name);
    setText(ui.introCount, t('guessSongsCount').replace('%s', String(pool.length)));
    ui.introBest.hidden = !(bestScore > 0);
    if (bestScore > 0) setText(ui.introBest, t('guessBest').replace('%s', String(bestScore)));
    setView('intro');

    UBM.store.get(KEY_BEST, 1500).then(function (v) {
      bestScore = parseScore(v);
      if (phase === 'intro' && ui.introBest) {
        if (bestScore > 0) {
          setText(ui.introBest, t('guessBest').replace('%s', String(bestScore)));
          ui.introBest.hidden = false;
        } else {
          ui.introBest.hidden = true;
        }
      }
    }, function () {});
  }

  function closeGuess() {
    if (!overlay || overlay.hidden) return;
    clearTimeout(revealTimer);
    revealTimer = 0;
    qSeq++;
    unloadAudio();
    locked = false;
    phase = 'closed';
    overlay.hidden = true;
    var st = UBM.state();
    var roundActive = st && st.screen === 'round' && !st.over && st.total > 0;
    if (!roundActive && st.screen !== 'hall' && st.screen !== 'results' && st.screen !== 'menu') UBM.solo();
  }

  function showError(kind) {
    clearTimeout(revealTimer);
    revealTimer = 0;
    unloadAudio();
    setView('error');
    if (kind === 'empty') {
      setText(ui.errTitle, t('guessNoPre'));
      setText(ui.errDesc, t('guessErrDesc'));
      ui.errRetry.hidden = true;
    } else {
      setText(ui.errTitle, t('guessErrTitle'));
      setText(ui.errDesc, t('guessErrDesc'));
      ui.errRetry.hidden = false;
    }
  }

  function startGame() {
    if (!singer || !pool.length) {
      showError('empty');
      return;
    }
    clearTimeout(revealTimer);
    revealTimer = 0;
    questions = buildQuestions(pool, TOTAL);
    qIdx = 0;
    score = 0;
    correctCount = 0;
    lives = LIVES;
    failStreak = 0;
    locked = false;
    UBM.avatar(ui.chipAv, singer);
    setText(ui.chipName, singer.name);
    setView('play');
    renderQuestion();
  }

  function restartGame() {
    startGame();
  }

  function renderHud() {
    setText(ui.prog, (qIdx + 1) + '/' + questions.length);
    paintHearts(ui.hearts, lives);
    setText(ui.scoreEl, String(score));
  }

  function renderQuestion() {
    if (qIdx >= questions.length) {
      showResult();
      return;
    }
    qSeq++;
    errGuard = false;
    locked = false;
    qT0 = clock();
    qPausedAt = doc.hidden ? qT0 : 0;
    ui.pop.classList.remove('go');
    renderHud();

    var q = questions[qIdx];
    ui.optsBox.textContent = '';
    for (var i = 0; i < q.options.length; i++) {
      (function (opt, idx) {
        var btn = el('button', 'guess-opt');
        btn.type = 'button';
        btn.setAttribute('data-idx', String(idx));
        btn.appendChild(el('span', 'guess-opt-k', LABELS[idx] || String(idx + 1)));
        btn.appendChild(el('span', 'guess-opt-t', opt));
        btn.addEventListener('click', function () { pickOption(btn, opt); });
        ui.optsBox.appendChild(btn);
      })(q.options[i], i);
    }

    playClip(false);
  }

  function onAudioFail(seq) {
    if (seq !== qSeq || errGuard || phase !== 'play' || locked) return;
    errGuard = true;
    curUrl = '';
    stopAudioOnly();
    failStreak++;
    if (failStreak >= MAX_FAIL_STREAK) {
      showError('audio');
      return;
    }
    UBM.toast(t('guessSkipToast'));
    qIdx++;
    if (qIdx >= questions.length) showResult();
    else renderQuestion();
  }

  function elapsedMs() {
    if (!qT0) return 0;
    return Math.max(0, Math.round((qPausedAt || clock()) - qT0));
  }

  function pickOption(btn, chosen) {
    if (phase !== 'play' || locked) return;
    locked = true;
    var seq = qSeq;
    var q = questions[qIdx];
    var ok = chosen === q.answer;
    var ms = elapsedMs();
    stopAudioOnly();

    var btns = ui.optsBox.children;
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.disabled = true;
      var txt = q.options[i];
      if (txt === q.answer) b.classList.add('ok');
      else if (b === btn && !ok) b.classList.add('bad');
    }

    if (ok) {
      var pts = scoreFor(ms);
      score += pts;
      correctCount++;
      UBM.sfx('line');
      setText(ui.pop, '+' + pts);
      replay(ui.pop, 'go');
      renderHud();
      replay(ui.scoreEl, 'bump');
      revealTimer = setTimeout(function () {
        if (seq !== qSeq || phase !== 'play') return;
        qIdx++;
        if (qIdx >= questions.length) showResult();
        else renderQuestion();
      }, REVEAL_OK_MS);
    } else {
      lives = Math.max(0, lives - 1);
      UBM.sfx('bad');
      renderHud();
      var lostHeart = ui.hearts.children[lives];
      if (lostHeart) {
        replay(lostHeart, 'lose');
        setTimeout(function () { lostHeart.classList.remove('lose'); }, 600);
      }
      revealTimer = setTimeout(function () {
        if (seq !== qSeq || phase !== 'play') return;
        if (lives <= 0) {
          showResult();
        } else {
          qIdx++;
          if (qIdx >= questions.length) showResult();
          else renderQuestion();
        }
      }, REVEAL_BAD_MS);
    }
  }

  function renderFriendRow(r) {
    var row = el(r.me ? 'div' : 'button', 'row' + (r.me ? ' me' : ''));
    var name = r.name || '—';
    var av;
    if (r.avatar) {
      av = el('img', 'av');
      av.src = r.avatar;
      av.alt = '';
      av.draggable = false;
      av.onerror = function () { av.style.visibility = 'hidden'; };
    } else {
      av = el('span', 'av', name.charAt(0).toUpperCase());
      av.setAttribute('aria-hidden', 'true');
    }
    row.appendChild(el('span', 'rk', String(r.rank)));
    row.appendChild(av);
    row.appendChild(el('span', 'nm', r.me && !r.name ? t('guessMe') : name));
    row.appendChild(el('span', 'sc', String(r.score)));
    if (!r.me) {
      row.type = 'button';
      row.setAttribute('aria-label', r.rank + '. ' + name + ', ' + r.score);
      row.addEventListener('click', function () { UBM.openProfile(r.id); });
    }
    return row;
  }

  function syncBestAndFriends(finalScore) {
    newBest = finalScore > 0 && finalScore > bestScore;
    if (newBest) {
      bestScore = finalScore;
      UBM.store.set(KEY_BEST, bestScore);
    }
    setText(ui.resBest, t('guessBest').replace('%s', String(bestScore)));
    ui.resNew.hidden = !newBest;

    UBM.store.get(KEY_BEST, 1500).then(function (v) {
      if (phase !== 'result') return;
      var stored = parseScore(v);
      if (stored > bestScore) {
        bestScore = stored;
        newBest = false;
        setText(ui.resBest, t('guessBest').replace('%s', String(bestScore)));
        ui.resNew.hidden = true;
      } else if (finalScore > stored) {
        UBM.store.set(KEY_BEST, finalScore);
      }
    }, function () {});

    var seq = ++friendsSeq;
    var cfWrite = cloudFriends(false);
    var cfList = cloudFriends(true);
    var uid = UBM.userId();
    var signedIn = !!(uid && !/^guest_/.test(uid));

    if (!cfList && !cfWrite) {
      ui.friendsBoard.hidden = true;
      return;
    }

    var writeP = Promise.resolve();
    if (cfWrite && signedIn && finalScore > 0) {
      writeP = new Promise(function (resolve) {
        var checkP = typeof cfWrite.get === 'function' ? Promise.resolve().then(function () { return cfWrite.get(CLOUD_KEY); }) : Promise.resolve(null);
        checkP.then(function (prevVal) {
          var prev = parseScore(prevVal);
          if (finalScore > prev) {
            return Promise.resolve(cfWrite.set(CLOUD_KEY, { s: finalScore }));
          }
        }).then(resolve, resolve);
      });
    }

    if (!cfList) {
      ui.friendsBoard.hidden = true;
      return;
    }

    ui.friendsBoard.hidden = false;
    ui.friendsList.textContent = '';
    ui.friendsList.appendChild(el('div', 'msg', t('loading')));

    writeP.then(function () {
      return Promise.all([
        cfList.list(CLOUD_KEY),
        typeof cfList.get === 'function' ? cfList.get(CLOUD_KEY) : Promise.resolve(null)
      ]);
    }).then(function (res) {
      if (seq !== friendsSeq || phase !== 'result') return;
      var list = Array.isArray(res && res[0]) ? res[0] : [];
      var mine = res && res[1];
      var rows = [];
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e || typeof e !== 'object') continue;
        var id = typeof e.userId === 'string' ? e.userId.trim() : '';
        var sc = parseScore(e.value);
        if (!id || !sc || (uid && id === uid)) continue;
        rows.push({ me: false, id: id, name: cleanStr(e.name, 40), avatar: cleanAv(e.avatar), score: sc });
      }
      var myScore = Math.max(parseScore(mine), signedIn ? finalScore : 0);
      if (myScore > 0) {
        var prof = myProfile();
        rows.push({ me: true, id: uid || 'me', name: prof.name, avatar: prof.avatar, score: myScore });
      }
      rows.sort(function (a, b) { return b.score - a.score; });
      rows = rows.slice(0, 10);
      ui.friendsList.textContent = '';
      if (!rows.length) {
        ui.friendsList.appendChild(el('div', 'msg', t('guessEmpty')));
        return;
      }
      for (var j = 0; j < rows.length; j++) {
        rows[j].rank = j + 1;
        ui.friendsList.appendChild(renderFriendRow(rows[j]));
      }
    }, function () {
      if (seq !== friendsSeq || phase !== 'result') return;
      ui.friendsBoard.hidden = true;
    });
  }

  function showResult() {
    clearTimeout(revealTimer);
    revealTimer = 0;
    unloadAudio();
    locked = false;
    setView('result');

    var out = lives <= 0;
    var perf = !out && correctCount >= questions.length && lives >= LIVES;
    UBM.sfx(out ? 'over' : 'win');
    setText(ui.resHead, out ? t('out') : perf ? t('perfect') : t('done'));
    ui.resHead.className = 'guess-res-head' + (out ? ' out' : '');
    UBM.avatar(ui.resAv, singer);
    setText(ui.resNm, singer ? singer.name : '');
    setText(ui.resScore, String(score));
    paintHearts(ui.resHearts, lives);
    setText(ui.resCorrect, t('guessCorrectCount').replace('%s', String(correctCount)).replace('%s', String(questions.length || TOTAL)));
    syncBestAndFriends(score);
  }

  function onVisChange() {
    if (phase !== 'play') return;
    if (doc.hidden) {
      if (!locked && !qPausedAt) qPausedAt = clock();
      stopAudioOnly();
    } else {
      if (!locked && qPausedAt) {
        qT0 += clock() - qPausedAt;
        qPausedAt = 0;
      }
      if (!locked && clipActive && !clipPlayed && audio) {
        startClipTick();
        attemptPlay(qSeq);
      } else if (!locked && !clipActive && !clipPlayed && questions[qIdx]) {
        clipActive = true;
        startClipTick();
        attemptPlay(qSeq);
      }
    }
  }

  doc.addEventListener('visibilitychange', onVisChange);
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay && !overlay.hidden) closeGuess();
  });

  UBM.addMode({
    id: 'guess',
    labelKey: 'guessMode',
    ic: 'guess-ic',
    run: openGuess
  });

  root.UBMGuess = {
    state: function () {
      var cur = phase === 'play' && qIdx >= 0 && qIdx < questions.length ? questions[qIdx] : null;
      return {
        q: qIdx,
        total: questions.length || TOTAL,
        answer: cur ? cur.answer : '',
        score: score,
        lives: lives
      };
    }
  };
})(this);
