(function (root) {
  'use strict';

  var C = root.HelheeCore;
  var WORDS = root.HELHEE_WORDS || {};
  var doc = root.document;

  var TXT = {
    mn: {
      title: 'Үгийн хэлхээ', how: 'Нэр үг, тэмдэг нэр · үндсэн хэлбэрээр', play: 'Тоглох', duel: '1v1 Найзтай', shop: 'Дэлгүүр', board: 'Жагсаалт',
      best: 'Шилдэг оноо', longest: 'Хамгийн урт үг', score: 'Оноо', chain: 'Гинж', yourWords: 'Таны үг', back: 'Буцах', info: 'Заавар',
      close: 'Хаах', mute: 'Дуу', yourTurn: 'Таны ээлж', botTurn: 'Бот бодож байна', submit: 'Илгээх', del: 'Арилгах',
      rDict: 'Толинд алга', rUsed: 'Аль хэдийн хэлсэн', rLetter: '«%s» үсгээр эхлэх ёстой', rShort: 'Хэт богино', timeUp: 'Хугацаа дууслаа',
      botGave: 'Бот бууж өглөө! +50', noHint: 'Санамж олдсонгүй', heartsFull: 'Амь дүүрэн байна', livesBack: 'Амь дүүрлээ',
      over: 'Тоглоом дууслаа', out: 'Амь дууслаа', again: 'Дахин тоглох', menu: 'Цэс', hallBack: 'Танхим руу',
      saving: 'Хадгалж байна…', saved: 'Хадгалагдлаа', failed: 'Хадгалагдаагүй', guest: 'Нэвтэрч байж хадгална', retry: 'Дахин илгээх',
      friends: 'Найзууд', global: 'Дэлхий', loading: 'Ачаалж байна…', empty: 'Одоохондоо хоосон', error: 'Ачаалж чадсангүй', me: 'Би',
      hint: 'Санамж', heart: 'Амь', itHint: 'Үг нөхөх санамж', itHeart: 'Амь', dsHint: 'Зөв үгийг нөхөж илгээнэ', dsHeart: 'Амийг 3 болгож дүүргэнэ',
      pcs: 'ширхэг', credits: 'кредит', buy: 'Авах', shopAuth: 'Usion-д нэвтэрч байж худалдан авна', payFail: 'Төлбөр хийгдсэнгүй',
      payPend: 'Төлбөр баталгаажаагүй, дараа дахин шалгана', payRefund: 'Төлбөр буцаагдлаа', bought: 'Авлаа!',
      reviveTx: 'Амиа сэргээгээд үргэлжлүүлэх үү?', useHeart: 'Амь ашиглах (×%s)', buyHeart: 'Амь авах · %s', giveUp: 'Дуусгах',
      gift: '3 санамж бэлэглэлээ!', dictBy: 'Толь: mn_MN © Б. Доржготов, zuv.bichig.dev', topBy: 'Түгээмэл үгс: Wiktionary (CC BY-SA)',
      rules: [
        'Өмнөх үгийн сүүлийн үсгээр эхэлсэн үг бич: тагтаа → агаар → радио.',
        'Нэр үг, тэмдэг нэр · үндсэн хэлбэрээр. Ь, ъ, ы, щ, й-гээр төгсвөл өмнөх үсгийг ав: цай → а.',
        'Ээлж бүр 15 секунд. Хугацаа дуусвал 1 амь хасагдана, буруу үгэнд хасагдахгүй.',
        '1v1-д дэлгүүр, санамж, амь авах боломжгүй. 40 үгийн дараа ээлж 10 секунд.'
      ]
    },
    en: {
      title: 'Үгийн хэлхээ', how: 'Nouns and adjectives · base form', play: 'Play', duel: '1v1 with a friend', shop: 'Shop', board: 'Leaderboard',
      best: 'Best score', longest: 'Longest word', score: 'Score', chain: 'Chain', yourWords: 'Your words', back: 'Back', info: 'How to play',
      close: 'Close', mute: 'Sound', yourTurn: 'Your turn', botTurn: 'Bot is thinking', submit: 'Send', del: 'Delete',
      rDict: 'Not in the dictionary', rUsed: 'Already used', rLetter: 'Must start with «%s»', rShort: 'Too short', timeUp: 'Time is up',
      botGave: 'The bot gave up! +50', noHint: 'No hint found', heartsFull: 'Lives are full', livesBack: 'Lives refilled',
      over: 'Game over', out: 'Out of lives', again: 'Play again', menu: 'Menu', hallBack: 'Back to lobby',
      saving: 'Saving…', saved: 'Saved', failed: 'Not saved', guest: 'Sign in to save', retry: 'Retry',
      friends: 'Friends', global: 'Global', loading: 'Loading…', empty: 'No records yet', error: 'Could not load', me: 'Me',
      hint: 'Hint', heart: 'Life', itHint: 'Word hint', itHeart: 'Life', dsHint: 'Fills in a valid word', dsHeart: 'Refills lives to 3',
      pcs: 'pcs', credits: 'credits', buy: 'Buy', shopAuth: 'Sign in to Usion to purchase', payFail: 'Payment cancelled',
      payPend: 'Payment unconfirmed, will check again later', payRefund: 'Payment refunded', bought: 'Bought!',
      reviveTx: 'Refill your lives and keep going?', useHeart: 'Use a life (×%s)', buyHeart: 'Buy a life · %s', giveUp: 'Finish',
      gift: 'You got 3 free hints!', dictBy: 'Dictionary: mn_MN © B. Dorjgotov, zuv.bichig.dev', topBy: 'Common words: Wiktionary (CC BY-SA)',
      rules: [
        'Type a word that starts with the last letter of the previous one: тагтаа → агаар → радио.',
        'Nouns and adjectives in base form. If a word ends in ь, ъ, ы, щ or й, use the letter before it: цай → а.',
        '15 seconds per turn. A timeout costs a life; a wrong word does not.',
        '1v1 has no shop, hints or extra lives. After 40 words a turn is 10 seconds.'
      ]
    }
  };
  var KEY_SHOP = 'helhee:shop';
  var KEY_GIFT = 'helhee:gift';
  var KEY_BEST = 'helhee:best';
  var KEY_PEND = 'helhee:pend';
  var KEY_MUTE = 'helhee:mute';
  var SETTLE_URL = 'https://mobile.mongolai.mn/wallet/receipt/settle';
  var SHOP = [
    { id: 'hint', qty: 3, price: 100, ic: 'ic-hint', cls: 'l', nameKey: 'itHint', descKey: 'dsHint' },
    { id: 'heart', qty: 1, price: 150, ic: 'ic-heartp', cls: 'h', nameKey: 'itHeart', descKey: 'dsHeart' }
  ];
  var KB = ['фцужэнгшүзкъ', 'йыбөахролдпе', 'ячёсмитьвющ'];
  var GIVEUP_PTS = 50;
  var MAX_LEN = 24;
  var RING = 289.03;
  var FAST_MS = 1500;
  var AV = [['#7ab8ff', '#2556d8'], ['#ff8fb3', '#d6246e'], ['#ffc46b', '#e07a00'], ['#63e6a8', '#0e8f68'], ['#c79bff', '#7a2fd0'], ['#5fd4f4', '#1767c9']];
  var SFX = {
    ok: { type: 'triangle', vol: 0.2, notes: [[784, 0, 0.12], [1175, 0.08, 0.2]] },
    bad: { type: 'square', vol: 0.07, notes: [[220, 0, 0.14], [165, 0.11, 0.22]] },
    tick: { type: 'sine', vol: 0.06, notes: [[1320, 0, 0.05]] },
    bot: { type: 'sine', vol: 0.1, notes: [[523, 0, 0.1], [659, 0.07, 0.14]] },
    lose: { type: 'triangle', vol: 0.15, notes: [[392, 0, 0.16], [311, 0.13, 0.28]] },
    heart: { type: 'sine', vol: 0.14, notes: [[523, 0, 0.14], [784, 0.1, 0.24]] },
    win: { type: 'triangle', vol: 0.16, notes: [[523, 0, 0.12], [659, 0.09, 0.12], [784, 0.18, 0.14], [1047, 0.28, 0.3]] },
    over: { type: 'triangle', vol: 0.14, notes: [[392, 0, 0.16], [349, 0.14, 0.16], [262, 0.28, 0.32]] }
  };

  var lang = 'mn';
  var t = TXT.mn;
  var userId = null;
  var hostReady = false;
  var started = false;
  var waiting = false;
  var bootCfg = null;
  var scr = '';
  var reduceMotion = false;
  var FULL = null;
  var BOT = null;
  var TOP = null;
  var LETTERS = '';
  var R = null;
  var V = { mode: '', mine: false, letter: '', deadline: 0, total: 0, pausedAt: 0, label: '', wait: false, inp: [], busy: false, onSubmit: null, lastSec: -1 };
  var chainN = 0;
  var lastTick = 0;
  var reasonTimer = 0;
  var toastTimer = 0;
  var toastQ = [];
  var shop = null;
  var shopSeq = 0;
  var shopDirty = false;
  var shopOpen = false;
  var reviveOpen = false;
  var boardOpen = false;
  var infoOpen = false;
  var buying = {};
  var settling = {};
  var balance = null;
  var walletWired = false;
  var endRes = null;
  var best = { score: 0, longest: '' };
  var muted = false;
  var actx = null;
  var hooks = {};
  var hasOwn = Object.prototype.hasOwnProperty;

  function $(id) { return doc.getElementById(id); }
  function noop() {}
  function now() { return Date.now(); }
  function setText(e, s) { if (e && e.textContent !== s) e.textContent = s; }
  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function replay(e, cls) {
    e.classList.remove(cls);
    void e.offsetWidth;
    e.classList.add(cls);
  }
  function call(f) {
    if (typeof f !== 'function') return;
    try { f.apply(null, Array.prototype.slice.call(arguments, 1)); } catch (e) { root.setTimeout(function () { throw e; }); }
  }
  function emit(evt) {
    var args = Array.prototype.slice.call(arguments, 1);
    (hooks[evt] || []).slice().forEach(function (fn) { call.apply(null, [fn].concat(args)); });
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
  function tr(k) { return t[k] != null ? t[k] : TXT.mn[k] != null ? TXT.mn[k] : k; }
  function up(s) { return String(s || '').toUpperCase(); }
  function guest() { return !userId || /^guest_/.test(userId); }

  function remote() {
    var u = usion();
    var st = hostReady && u && u.storage;
    return st && typeof st.get === 'function' && typeof st.set === 'function' ? st : null;
  }
  function lsKey(k) { return 'helhee:' + (userId || 'anon') + ':' + k; }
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
  function sGet(k, ms) {
    var local = lsGet(k);
    if (!remote()) return Promise.resolve(local);
    return rGet(k, ms).then(function (v) { return v == null ? local : v; }, function () { return local; });
  }
  function sSet(k, v) {
    lsSet(k, v);
    var st = remote();
    if (!st) return Promise.resolve();
    return attempt(function () {
      return v == null && typeof st.remove === 'function' ? Usion.storage.remove(k) : Usion.storage.set(k, v);
    }).catch(noop);
  }

  function buildDicts() {
    if (FULL || !C) return;
    FULL = C.indexWords(WORDS.all || '');
    BOT = C.indexWords(WORDS.bot || '');
    TOP = C.indexWords(WORDS.top || WORDS.bot || '');
    LETTERS = Array.isArray(C.LETTERS) ? C.LETTERS.join('') : String(C.LETTERS || '');
  }
  function linkIdx(w) {
    var i = w.length - 1;
    while (i > 0 && C.SKIP.indexOf(w.charAt(i)) >= 0) i--;
    return i;
  }

  function avatarEl(id, name, url, cls) {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      var img = el('img', 'av' + (cls ? ' ' + cls : ''));
      img.src = url;
      img.alt = '';
      img.draggable = false;
      img.onerror = function () { img.style.visibility = 'hidden'; };
      return img;
    }
    var s = el('span', 'av' + (cls ? ' ' + cls : ''), up(String(name || '?').trim().charAt(0) || '?'));
    var c = AV[C ? C.seedOf(String(id || name || '')) % AV.length : 0];
    s.style.background = 'linear-gradient(135deg,' + c[0] + ',' + c[1] + ')';
    s.setAttribute('aria-hidden', 'true');
    return s;
  }
  function paintHearts(box, lives, max) {
    var hs = box.children;
    for (var k = 0; k < hs.length; k++) {
      hs[k].hidden = k >= max;
      hs[k].classList.toggle('off', k >= lives);
    }
    box.setAttribute('aria-label', tr('heart') + ': ' + lives);
  }
  function heartsEl(lives, max) {
    var box = el('span', 'hearts');
    for (var i = 0; i < max; i++) {
      var h = el('i');
      h.appendChild(svgUse('ic-heart'));
      box.appendChild(h);
    }
    paintHearts(box, lives, max);
    box.setAttribute('role', 'img');
    return box;
  }
  function tilesEl(word, size, cls) {
    var box = el('div', cls || 'tiles');
    String(word || '').split('').forEach(function (ch) {
      var s = el('span', 'tile', up(ch));
      if (size) s.style.setProperty('--ts', size + 'px');
      box.appendChild(s);
    });
    return box;
  }

  function showToast(text) {
    var box = $('toast');
    if (!box || !text) return;
    if (toastTimer) {
      if (toastQ.length < 3 && toastQ.indexOf(text) < 0 && box.textContent !== text) toastQ.push(text);
      return;
    }
    setText(box, text);
    box.hidden = false;
    replay(box, 'show');
    toastTimer = setTimeout(function () {
      toastTimer = 0;
      box.hidden = true;
      var next = toastQ.shift();
      if (next) showToast(next);
    }, 1700);
  }

  function sfx(cue) {
    if (muted) return;
    var cfg = SFX[cue];
    if (!cfg) return;
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!actx && AC) {
        try { actx = new AC(); } catch (e) { actx = null; }
      }
      if (!actx || actx.state === 'closed') return;
      if (actx.state !== 'running') attempt(function () { return actx.resume(); }).catch(noop);
      var t0 = actx.currentTime;
      cfg.notes.forEach(function (n) {
        try {
          var o = actx.createOscillator();
          var g = actx.createGain();
          var at = t0 + n[1];
          o.type = cfg.type;
          o.frequency.setValueAtTime(n[0], at);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(cfg.vol, at + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, at + n[2]);
          o.connect(g);
          g.connect(actx.destination);
          o.start(at);
          o.stop(at + n[2] + 0.02);
        } catch (e) {}
      });
    } catch (e) {}
  }
  function applyMute(on) {
    muted = !!on;
    var b = $('muteBtn');
    b.setAttribute('aria-pressed', String(muted));
    b.querySelector('.on').hidden = muted;
    b.querySelector('.off').hidden = !muted;
  }

  function anyDialog() { return shopOpen || reviveOpen || boardOpen || infoOpen || !$('chat').hidden; }
  function screen(name) {
    closeShop();
    closeBoard();
    closeInfo();
    closeRevive();
    if (name !== 'game') stopSolo();
    scr = name;
    var els = doc.querySelectorAll('[data-screen]');
    for (var i = 0; i < els.length; i++) els[i].hidden = els[i].getAttribute('data-screen') !== name;
    claimBack();
    emit('screen', name);
    return scr;
  }
  function claimBack() {
    var u = usion();
    if (!hostReady || !u) return;
    var back = scr === 'end' ? menu : scr === 'game' && V.mode === 'solo' ? onBack : null;
    try {
      if (back && typeof u.claimBackButton === 'function') {
        Usion.claimBackButton(function () {
          if (anyDialog()) { closeShop(); closeBoard(); closeInfo(); $('chat').hidden = true; claimBack(); return; }
          back();
        });
      } else if (!back && typeof u.releaseBackButton === 'function') Usion.releaseBackButton();
    } catch (e) {}
  }

  function menu() {
    screen('menu');
    renderBest();
  }
  function renderBest() {
    setText($('bestScore'), String(best.score || 0));
    var w = $('bestWord');
    w.hidden = !best.longest;
    setText(w, best.longest ? up(best.longest) : '');
  }
  function loadBest() {
    sGet(KEY_BEST, FAST_MS).then(function (v) {
      if (v && typeof v === 'object') {
        var s = typeof v.score === 'number' && isFinite(v.score) ? Math.max(0, Math.floor(v.score)) : 0;
        var l = typeof v.longest === 'string' && /^[а-яөүё]{2,30}$/.test(v.longest) ? v.longest : '';
        if (s > best.score) best.score = s;
        if (l.length > best.longest.length) best.longest = l;
      }
      renderBest();
    });
  }

  function viewStart(mode) {
    stopSolo();
    closeShop();
    closeBoard();
    closeInfo();
    closeRevive();
    V.mode = mode;
    V.mine = false;
    V.letter = '';
    V.deadline = 0;
    V.pausedAt = 0;
    V.inp = [];
    V.busy = false;
    V.label = '';
    V.wait = false;
    V.onSubmit = null;
    V.lastSec = -1;
    chainN = 0;
    $('chIn').textContent = '';
    $('hudSolo').hidden = mode !== 'solo';
    $('hudDuel').hidden = mode !== 'duel';
    $('banner').hidden = true;
    setText($('reason'), '');
    screen('game');
    renderTurn();
  }
  function chainWidth() {
    var w = $('chain').clientWidth || Math.min(root.innerWidth || 390, 520);
    return Math.max(200, w - 28);
  }
  function viewChain(list) {
    var box = $('chIn');
    if (!Array.isArray(list)) list = [];
    if (list.length < chainN) {
      box.textContent = '';
      chainN = 0;
    }
    var avail = chainWidth();
    var prev = box.querySelector('.tile.y');
    for (var i = chainN; i < list.length; i++) {
      var it = list[i];
      var w = String(it.w || '');
      if (it.fresh && i > 0) box.appendChild(el('div', 'sep'));
      var size = Math.max(14, Math.min(26, Math.floor((avail * 0.88) / Math.max(1, w.length)) - 2));
      var row = tilesEl(w, 0, 'cw ' + (it.side || 'them') + (chainN > 0 || i > 0 ? ' in' : ''));
      row.style.setProperty('--ts', size + 'px');
      row.setAttribute('data-w', w);
      row.setAttribute('aria-label', w);
      box.appendChild(row);
    }
    if (list.length !== chainN) {
      if (prev) prev.classList.remove('y');
      var last = box.lastElementChild;
      if (last && last.classList.contains('cw')) {
        var lw = last.getAttribute('data-w');
        var tl = last.children[linkIdx(lw)];
        if (tl) tl.classList.add('y');
      }
      chainN = list.length;
      var ch = $('chain');
      ch.scrollTop = ch.scrollHeight;
    }
  }
  function viewTurn(o) {
    o = o || {};
    var mineBefore = V.mine;
    var letterBefore = V.letter;
    var deadlineBefore = V.deadline;
    V.mine = !!o.mine;
    V.letter = o.letter || '';
    V.deadline = o.deadline || 0;
    V.total = o.total || (C ? C.TURN_MS : 15000);
    V.pausedAt = o.pausedAt || 0;
    V.label = o.label || '';
    V.wait = !!o.wait;
    V.busy = false;
    if (V.mine !== mineBefore || V.letter !== letterBefore || V.deadline !== deadlineBefore) {
      V.inp = V.mine && V.letter ? [V.letter] : [];
      V.lastSec = -1;
    }
    renderTurn();
  }
  function renderTurn() {
    var lbl = $('turnLbl');
    setText(lbl, V.label);
    lbl.classList.toggle('wait', V.wait);
    setText($('heroL'), up(V.letter || '·'));
    $('kb').classList.toggle('off', !canType());
    renderInput();
    renderTimer(now());
  }
  function renderInput() {
    var box = $('inp');
    var on = canType() || (V.mine && V.busy);
    box.classList.toggle('off', !on);
    box.textContent = '';
    var list = V.inp.length ? V.inp : (V.letter ? [V.letter] : []);
    var n = list.length + (on ? 1 : 0);
    var avail = Math.min(root.innerWidth || 390, 520) - 24;
    var size = Math.max(18, Math.min(42, Math.floor(avail / Math.max(1, n)) - 4));
    list.forEach(function (ch, i) {
      var s = el('span', 'tile' + (i === 0 && V.letter && ch === V.letter ? ' y' : ''), up(ch));
      s.style.setProperty('--ts', size + 'px');
      box.appendChild(s);
    });
    if (on) {
      var c = el('span', 'tile caret');
      c.style.setProperty('--ts', size + 'px');
      box.appendChild(c);
    }
    box.setAttribute('aria-label', V.inp.join(''));
  }
  function timeLeft(n) {
    if (!V.deadline) return 0;
    return V.deadline - (V.pausedAt || n);
  }
  function renderTimer(n) {
    if (scr !== 'game') return;
    var hero = $('hero');
    var left = timeLeft(n);
    var on = !!V.deadline;
    var frac = on ? Math.max(0, Math.min(1, left / (V.total || 1))) : 1;
    hero.classList.toggle('idle', !on);
    $('ringP').style.strokeDashoffset = String(RING * (1 - frac));
    var sec = on ? Math.max(0, Math.ceil(left / 1000)) : -1;
    var urgent = on && left > 0 && left <= 5000;
    hero.classList.toggle('urgent', urgent);
    $('secs').hidden = !on;
    setText($('secs'), on ? String(sec) : '');
    if (urgent && V.mine && !V.pausedAt && sec !== V.lastSec && sec > 0) sfx('tick');
    V.lastSec = sec;
  }
  function canType() {
    return scr === 'game' && V.mine && !V.busy && !V.pausedAt && !anyDialog() && !!V.letter;
  }
  function typeKey(k) {
    if (k === 'ok') { submitInput(); return; }
    if (!canType()) return;
    if (k === 'del') {
      if (V.inp.length > 1) V.inp.pop();
    } else if (V.inp.length < MAX_LEN && LETTERS.indexOf(k) >= 0) {
      if (!V.inp.length && V.letter) V.inp.push(V.letter);
      V.inp.push(k);
    }
    renderInput();
  }
  function submitInput() {
    if (!canType()) return;
    var w = V.inp.join('');
    if (typeof V.onSubmit === 'function') call(V.onSubmit, w);
  }
  function reasonFor(code, letter) {
    if (code === 'dict') return t.rDict;
    if (code === 'used') return t.rUsed;
    if (code === 'letter') return t.rLetter.replace('%s', up(letter));
    if (code === 'short') return t.rShort;
    return '';
  }
  function showReason(text, ok) {
    var r = $('reason');
    setText(r, text || '');
    r.classList.toggle('ok', !!ok);
    clearTimeout(reasonTimer);
    if (text) reasonTimer = setTimeout(function () { setText(r, ''); }, 2200);
  }
  function bad(code) {
    showReason(reasonFor(code, V.letter));
    replay($('inp'), reduceMotion ? 'flash' : 'shake');
    sfx('bad');
  }
  function buildKeyboard() {
    var kb = $('kb');
    kb.textContent = '';
    KB.forEach(function (row, r) {
      var rEl = el('div', 'kr r' + (r + 1));
      row.split('').forEach(function (ch) {
        var b = el('button', 'k', up(ch));
        b.type = 'button';
        b.setAttribute('data-k', ch);
        b.setAttribute('aria-label', ch);
        rEl.appendChild(b);
      });
      kb.appendChild(rEl);
    });
    var r4 = el('div', 'kr r4');
    var del = el('button', 'k del');
    del.type = 'button';
    del.setAttribute('data-k', 'del');
    del.setAttribute('data-ta', 'del');
    del.appendChild(svgUse('ic-del'));
    var ok = el('button', 'k ok');
    ok.type = 'button';
    ok.setAttribute('data-k', 'ok');
    ok.setAttribute('data-t', 'submit');
    r4.appendChild(del);
    r4.appendChild(ok);
    kb.appendChild(r4);
    var handle = function (b) {
      replay(b, 'dn');
      setTimeout(function () { b.classList.remove('dn'); }, 120);
      typeKey(b.getAttribute('data-k'));
    };
    kb.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('button[data-k]');
      if (!b) return;
      e.preventDefault();
      b._pd = now();
      handle(b);
    });
    kb.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-k]');
      if (!b) return;
      if (b._pd && now() - b._pd < 800) { b._pd = 0; return; }
      handle(b);
    });
    doc.addEventListener('keydown', function (e) {
      if (scr !== 'game' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      var k = e.key;
      if (k === 'Backspace') { e.preventDefault(); typeKey('del'); return; }
      if (k === 'Enter') { e.preventDefault(); typeKey('ok'); return; }
      if (typeof k === 'string' && k.length === 1) {
        var l = k.toLowerCase();
        if (LETTERS.indexOf(l) >= 0) { e.preventDefault(); typeKey(l); }
      }
    });
  }
  function popPts(n) {
    var p = $('pop');
    setText(p, '+' + n);
    replay(p, 'show');
    var s = $('score');
    replay(s, 'bump');
  }

  function newRun() {
    var seed = (Math.random() * 4294967296) >>> 0;
    var rnd = C.rng(seed);
    return { id: 'run-' + now().toString(36) + '-' + seed.toString(36), uid: userId, rnd: rnd, chain: [], used: {}, letter: '', phase: 'bot', deadline: 0, lives: C.LIVES, score: 0, words: 0, longest: '', revived: false, over: false, timer: 0, pauseAt: 0 };
  }
  function soloAlive(r) { return R === r && !r.over; }
  function botWord(r, l) {
    return C.pick(TOP, r.used, l, r.rnd) || C.pick(BOT, r.used, l, r.rnd) || C.pick(FULL, r.used, l, r.rnd);
  }
  function openWord(r) {
    for (var i = 0; i < 8; i++) {
      var w = botWord(r, C.openLetter(TOP, r.rnd));
      if (w) return w;
    }
    return null;
  }
  function soloChain() {
    return R.chain.map(function (c) { return { w: c.w, side: c.by === 'me' ? 'me' : 'them', fresh: c.fresh }; });
  }
  function pushWord(w, by, fresh) {
    R.chain.push({ w: w, by: by, fresh: !!fresh });
    R.used[w] = 1;
    R.letter = C.reqLetter(w);
    viewChain(soloChain());
  }
  function startSolo() {
    buildDicts();
    if (!FULL) return;
    viewStart('solo');
    R = newRun();
    V.onSubmit = soloSubmit;
    renderSoloHud();
    var w = openWord(R);
    if (!w) { gameOver(); return; }
    pushWord(w, 'bot', false);
    myTurn();
    emit('solo', R);
  }
  function stopSolo() {
    if (!R) return;
    clearTimeout(R.timer);
    R.over = true;
  }
  function soloPaused() { return !!R && (shopOpen || reviveOpen || boardOpen || infoOpen || doc.hidden); }
  function syncPause() {
    if (!R || R.over) return;
    var p = soloPaused();
    if (p && !R.pauseAt) R.pauseAt = now();
    else if (!p && R.pauseAt) {
      if (R.phase === 'me') R.deadline += now() - R.pauseAt;
      R.pauseAt = 0;
    }
    if (R.phase === 'me') viewTurn({ mine: true, letter: R.letter, deadline: R.deadline, total: C.TURN_MS, pausedAt: R.pauseAt, label: t.yourTurn });
    else renderTurn();
  }
  function myTurn() {
    if (!soloAlive(R)) return;
    R.phase = 'me';
    R.deadline = now() + C.TURN_MS;
    if (R.pauseAt) R.pauseAt = now();
    viewTurn({ mine: true, letter: R.letter, deadline: R.deadline, total: C.TURN_MS, pausedAt: R.pauseAt, label: t.yourTurn });
    renderSoloHud();
  }
  function botTurn() {
    var r = R;
    r.phase = 'bot';
    viewTurn({ mine: false, letter: r.letter, deadline: 0, label: t.botTurn, wait: true });
    r.timer = setTimeout(function () {
      if (!soloAlive(r)) return;
      var w = botWord(r, r.letter);
      if (w) {
        pushWord(w, 'bot', false);
        sfx('bot');
        myTurn();
        return;
      }
      r.score += GIVEUP_PTS;
      popPts(GIVEUP_PTS);
      showToast(t.botGave);
      sfx('win');
      var o = openWord(r);
      if (!o) { gameOver(); return; }
      pushWord(o, 'bot', true);
      myTurn();
    }, 800 + Math.floor(r.rnd() * 1200));
  }
  function accept(w, hinted) {
    var pts = C.points(Math.max(0, R.deadline - (R.pauseAt || now())), !!hinted);
    R.score += pts;
    R.words++;
    if (w.length > R.longest.length) R.longest = w;
    pushWord(w, 'me', false);
    popPts(pts);
    showReason('');
    sfx('ok');
    renderSoloHud();
    botTurn();
  }
  function soloSubmit(raw) {
    if (!soloAlive(R) || R.phase !== 'me' || soloPaused()) return;
    var w = C.norm(raw);
    var code = C.check(FULL, R.used, R.letter, w);
    if (code !== 'ok') { bad(code); return; }
    accept(w, false);
  }
  function timeUp() {
    var r = R;
    r.phase = 'wait';
    r.lives = Math.max(0, r.lives - 1);
    viewTurn({ mine: false, letter: r.letter, deadline: 0, label: '' });
    showReason(t.timeUp);
    sfx('lose');
    renderSoloHud();
    var hs = $('hearts').children;
    if (hs[r.lives]) replay(hs[r.lives], 'lose');
    if (r.lives > 0) {
      r.timer = setTimeout(function () { freshAfterLoss(r); }, 900);
      return;
    }
    if (!r.revived) {
      r.revived = true;
      r.timer = setTimeout(function () { if (soloAlive(r)) openRevive(); }, 500);
      return;
    }
    r.timer = setTimeout(function () { if (soloAlive(r)) gameOver(); }, 700);
  }
  function freshAfterLoss(r) {
    if (!soloAlive(r)) return;
    var o = openWord(r);
    if (!o) { gameOver(); return; }
    pushWord(o, 'bot', true);
    sfx('bot');
    myTurn();
  }
  function soloTick(n) {
    if (!soloAlive(R)) return;
    if (lastTick && n - lastTick > 3000 && R.phase === 'me' && !R.pauseAt) {
      R.deadline += n - lastTick - 100;
      V.deadline = R.deadline;
    }
    if (R.phase === 'me' && !R.pauseAt && !soloPaused() && n >= R.deadline) timeUp();
  }
  function renderSoloHud() {
    if (!R) return;
    paintHearts($('hearts'), R.lives, C.LIVES);
    setText($('score').querySelector('b'), String(R.score));
    setText($('chainN').querySelector('b'), String(R.chain.length));
    var h = shopCount('hint');
    var hp = shopCount('heart');
    setText($('hintN'), String(h));
    setText($('heartN'), String(hp));
    $('hintBtn').classList.toggle('zero', h <= 0);
    $('heartBtn').classList.toggle('zero', hp <= 0);
    $('hintBtn').setAttribute('aria-label', t.hint + ' ' + h);
    $('heartBtn').setAttribute('aria-label', t.heart + ' ' + hp);
    $('heartBtn').disabled = hp > 0 && R.lives >= C.LIVES;
  }
  function onHint() {
    if (!soloAlive(R) || V.mode !== 'solo') return;
    if (shopCount('hint') <= 0) { openShop('hint'); return; }
    if (R.phase !== 'me' || soloPaused()) return;
    var w = botWord(R, R.letter);
    if (!w) { showToast(t.noHint); return; }
    var next = C.shopUse(shop, 'hint');
    if (!next) return;
    shop = next;
    saveShop();
    V.inp = w.split('');
    renderInput();
    accept(w, true);
  }
  function onHeart() {
    if (!soloAlive(R) || V.mode !== 'solo') return;
    if (shopCount('heart') <= 0) { openShop('heart'); return; }
    if (R.lives >= C.LIVES) { showToast(t.heartsFull); return; }
    var next = C.shopUse(shop, 'heart');
    if (!next) return;
    shop = next;
    saveShop();
    R.lives = C.LIVES;
    sfx('heart');
    showToast(t.livesBack);
    renderSoloHud();
  }
  function onBack() {
    if (!R || R.over || V.mode !== 'solo') { menu(); return; }
    if (R.score > 0) gameOver();
    else menu();
  }
  function gameOver() {
    var r = R;
    if (!r || r.over) return;
    clearTimeout(r.timer);
    r.over = true;
    r.phase = 'over';
    closeRevive();
    var res = { id: r.id, uid: r.uid || userId, score: r.score, chain: r.chain.length, words: r.words, longest: r.longest, out: r.lives <= 0, save: '' };
    var newBest = false;
    if (res.score > best.score) { best.score = res.score; newBest = true; }
    if (res.longest.length > best.longest.length) { best.longest = res.longest; newBest = true; }
    if (newBest) sSet(KEY_BEST, { score: best.score, longest: best.longest });
    sfx(res.out ? 'over' : 'win');
    showEnd(res);
  }
  function showEnd(res) {
    endRes = res;
    screen('end');
    $('end').scrollTop = 0;
    setText($('endHead'), res.out ? t.out : t.over);
    countUp($('endScore'), res.score);
    setText($('endChain'), String(res.chain));
    setText($('endWords'), String(res.words));
    var lw = $('endLong');
    lw.textContent = '';
    if (res.longest) {
      var size = Math.max(16, Math.min(30, Math.floor((Math.min(root.innerWidth || 390, 460) - 90) / res.longest.length) - 3));
      lw.appendChild(tilesEl(res.longest, size, 'tiles'));
    } else lw.appendChild(el('span', '', '—'));
    renderSave();
    submitScore(res);
    loadBoard($('endBoard'));
    emit('end', res);
  }
  function countUp(e, to) {
    if (reduceMotion || to <= 0) { setText(e, String(to)); return; }
    var t0 = now();
    var seq = (e._seq = (e._seq || 0) + 1);
    setText(e, '0');
    (function step() {
      if (seq !== e._seq) return;
      var k = Math.min(1, (now() - t0) / 800);
      setText(e, String(Math.round(to * (1 - Math.pow(1 - k, 3)))));
      if (k < 1) root.requestAnimationFrame(step);
    })();
  }

  function lbApi(m) {
    var u = usion();
    var l = hostReady && u && u.leaderboard;
    return l && typeof l[m] === 'function' ? l : null;
  }
  function saveText(st) { return { saving: t.saving, saved: t.saved, failed: t.failed, guest: t.guest }[st] || ''; }
  function renderSave() {
    var st = (endRes && endRes.save) || '';
    setText($('saveText'), saveText(st));
    $('saveRow').className = 'save ' + st;
    $('retry').hidden = !(st === 'failed' || st === 'guest');
  }
  function lbSubmit(p) {
    if (!lbApi('submit')) return Promise.reject({ code: 'UNAVAILABLE' });
    return timed(attempt(function () {
      return Usion.leaderboard.submit(p.score, { chain: p.chain, longest: p.longest });
    }), 15000).then(function (a) {
      return a && a.success === true ? a : Promise.reject({ code: 'NOT_ACKED' });
    });
  }
  function pendOf(res) { return { id: res.id, uid: res.uid, score: res.score, chain: res.chain, longest: res.longest }; }
  function clearPend(id) {
    return sGet(KEY_PEND).then(function (p) { if (p && p.id === id) return sSet(KEY_PEND, null); });
  }
  function submitScore(res) {
    if (!res || !(res.score > 0) || res.saved || res.busy) return;
    res.busy = true;
    res.save = 'saving';
    renderSave();
    sGet(KEY_PEND).then(function (p) {
      if (!(p && p.uid === res.uid && p.id !== res.id && p.score > res.score)) return sSet(KEY_PEND, pendOf(res));
    }).then(function () {
      return lbSubmit(res);
    }).then(function () {
      res.busy = false;
      res.saved = true;
      res.save = 'saved';
      if (res === endRes) { renderSave(); if (scr === 'end') loadBoard($('endBoard')); }
      clearPend(res.id).then(flushPending, noop);
    }, function (e) {
      res.busy = false;
      res.save = e && e.code === 'AUTH_REQUIRED' ? 'guest' : 'failed';
      if (res === endRes) renderSave();
    });
  }
  function flushPending() {
    if (guest() || !lbApi('submit')) return;
    sGet(KEY_PEND).then(function (p) {
      if (!p || p.uid !== userId || typeof p.score !== 'number' || (endRes && endRes.id === p.id && !endRes.saved)) return;
      return lbSubmit(p).then(function () { return clearPend(p.id); });
    }).catch(noop);
  }
  function openProfile(id) {
    var u = usion();
    try { if (id && u && u.user && typeof u.user.openProfile === 'function') Usion.user.openProfile(id); } catch (e) {}
  }
  function boardMsg(list, s, retryBox) {
    list.textContent = '';
    var m = el('div', 'msg');
    m.appendChild(el('span', '', s));
    if (retryBox) {
      var b = el('button', 'btn2 sm', t.retry);
      b.type = 'button';
      b.addEventListener('click', function () { loadBoard(retryBox); });
      m.appendChild(b);
    }
    list.appendChild(m);
  }
  function boardRow(e) {
    var me = e.is_me === true || (!!userId && e.user_id === userId);
    var name = typeof e.name === 'string' && e.name.trim() ? e.name.trim().slice(0, 40) : (me ? t.me : '—');
    var row = el(me ? 'div' : 'button', 'row' + (me ? ' me' : ''));
    row.appendChild(el('span', 'rk', String(e.rank)));
    row.appendChild(avatarEl(e.user_id, name, e.avatar));
    row.appendChild(el('span', 'nm', name));
    row.appendChild(el('span', 'sc', String(e.score)));
    if (!me) {
      row.type = 'button';
      row.setAttribute('aria-label', e.rank + '. ' + name + ', ' + e.score);
      row.addEventListener('click', function () { openProfile(e.user_id); });
    }
    return row;
  }
  function loadBoard(box) {
    if (!box) return;
    var which = box.getAttribute('data-tab') || 'friends';
    var bs = box.querySelectorAll('.tabs button[data-tab]');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-selected', String(bs[i].getAttribute('data-tab') === which));
    var list = box.querySelector('.lbList');
    var seq = (box._seq = (box._seq || 0) + 1);
    var m = which === 'friends' ? 'friends' : 'top';
    if (!lbApi(m)) { boardMsg(list, t.error, box); return; }
    boardMsg(list, t.loading);
    timed(attempt(function () {
      return which === 'friends' ? Usion.leaderboard.friends({ limit: 20 }) : Usion.leaderboard.top({ limit: 10 });
    }), 10000).then(function (raw) {
      if (seq !== box._seq) return;
      var arr = Array.isArray(raw) ? raw : raw && Array.isArray(raw.entries) ? raw.entries : [];
      var rows = arr.filter(function (e) {
        return e && typeof e === 'object' && typeof e.score === 'number' && isFinite(e.score);
      }).slice(0, which === 'friends' ? 20 : 10);
      if (!rows.length) { boardMsg(list, t.empty); return; }
      list.textContent = '';
      rows.forEach(function (e, idx) {
        list.appendChild(boardRow({ user_id: e.user_id, name: e.name, avatar: e.avatar, score: Math.round(e.score), rank: typeof e.rank === 'number' ? e.rank : idx + 1, is_me: e.is_me }));
      });
    }, function () {
      if (seq === box._seq) boardMsg(list, t.error, box);
    });
  }
  function openBoard() {
    if (boardOpen) return;
    boardOpen = true;
    $('boardDlg').hidden = false;
    loadBoard($('sheetBoard'));
    syncPause();
  }
  function closeBoard() {
    if (!boardOpen) return;
    boardOpen = false;
    $('boardDlg').hidden = true;
    syncPause();
  }
  function openInfo() {
    if (infoOpen) return;
    infoOpen = true;
    $('infoDlg').hidden = false;
    syncPause();
  }
  function closeInfo() {
    if (!infoOpen) return;
    infoOpen = false;
    $('infoDlg').hidden = true;
    syncPause();
  }

  function shopItem(id) {
    for (var i = 0; i < SHOP.length; i++) if (SHOP[i].id === id) return SHOP[i];
    return null;
  }
  function shopCount(id) { return shop && shop.inv ? (shop.inv[id] | 0) : 0; }
  function saveShop() {
    shopDirty = true;
    renderSoloHud();
    if (shopOpen) renderShop();
    return sSet(KEY_SHOP, shop);
  }
  function removePend(state, tok) {
    var next = C.shopClean(state);
    next.pend = next.pend.filter(function (p) { return typeof p === 'string' ? p !== tok : p.tok !== tok; });
    return next;
  }
  function walletApi() {
    var u = usion();
    return hostReady && u && u.wallet ? u.wallet : null;
  }
  function numBal(b) {
    var v = typeof b === 'number' ? b : (b && typeof b.balance === 'number' ? b.balance : null);
    return typeof v === 'number' && isFinite(v) ? v : null;
  }
  function renderBalance() {
    var b = $('shopBal');
    b.hidden = balance == null;
    setText(b, balance != null ? balance + ' ' + t.credits : '');
  }
  function wireWallet() {
    var w = walletApi();
    if (!w || walletWired || typeof w.onBalanceChange !== 'function') return;
    walletWired = true;
    try {
      w.onBalanceChange(function (b) {
        var v = numBal(b);
        if (v != null) { balance = v; renderBalance(); } else refreshBalance();
      });
    } catch (e) {}
  }
  function refreshBalance() {
    wireWallet();
    var w = walletApi();
    if (!w || typeof w.getBalance !== 'function') { balance = null; renderBalance(); return; }
    attempt(function () { return w.getBalance(); }).then(function (b) {
      var v = numBal(b);
      if (v != null) { balance = v; renderBalance(); }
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
        renderRevive();
        refreshBalance();
        return { ok: true, outcome: out };
      }
      if (out === 'already_refunded') {
        shop = removePend(shop, tok);
        saveShop();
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
    list.forEach(function (p) {
      if (p && typeof p === 'object' && p.tok && p.item && p.qty) settleReceipt(p.tok, p.item, p.qty);
    });
  }
  function giveGift() {
    var st = remote();
    var grant = function () {
      lsSet(KEY_GIFT, true);
      if (st) attempt(function () { return Usion.storage.set(KEY_GIFT, true); }).catch(noop);
      shop = C.shopGrant(shop, 'gift-' + (userId || 'anon'), 'hint', C.HINT_GIFT);
      saveShop();
      showToast(t.gift);
    };
    if (!st) {
      if (!lsGet(KEY_GIFT)) grant();
      return;
    }
    rGet(KEY_GIFT, 4000).then(function (v) { if (!v) grant(); }, noop);
  }
  function loadShop() {
    var seq = ++shopSeq;
    shopDirty = false;
    shop = C.shopClean(lsGet(KEY_SHOP));
    renderSoloHud();
    if (shopOpen) renderShop();
    var st = remote();
    var done = function (v, sure) {
      if (seq !== shopSeq) return;
      if (!shopDirty && v != null) shop = C.shopClean(v);
      renderSoloHud();
      if (shopOpen) renderShop();
      renderRevive();
      retryPendingShop();
      if (sure) giveGift();
    };
    if (!st) { done(null, true); return; }
    rGet(KEY_SHOP, 4000).then(function (v) { done(v, true); }, function () { done(null, false); });
  }
  function setShopNote(msg) { setText($('shopNote'), msg || ''); }
  function buy(itemId) {
    var spec = shopItem(itemId);
    if (!spec) return Promise.resolve({ ok: false });
    var w = walletApi();
    if (!w || typeof w.requestPayment !== 'function' || guest()) {
      setShopNote(t.shopAuth);
      return Promise.resolve({ ok: false, msg: t.shopAuth });
    }
    if (buying[itemId]) return buying[itemId];
    var after = function (sres) {
      delete buying[itemId];
      if (!sres.ok && sres.msg) setShopNote(sres.msg);
      if (sres.ok) setShopNote(t.bought);
      if (shopOpen) renderShop();
      renderRevive();
      return sres;
    };
    var waitingP = shop.pend.filter(function (p) { return p && p.item === spec.id && p.qty === spec.qty && p.tok; })[0];
    setShopNote('');
    if (waitingP) {
      buying[itemId] = settleReceipt(waitingP.tok, waitingP.item, waitingP.qty).then(after);
      if (shopOpen) renderShop();
      renderRevive();
      return buying[itemId];
    }
    var key = 'helhee-' + userId + '-' + itemId + '-' + now().toString(36) + Math.random().toString(36).slice(2, 6);
    var reason = 'Үгийн хэлхээ: ' + TXT.mn[spec.nameKey] + ' ×' + spec.qty;
    buying[itemId] = attempt(function () {
      return w.requestPayment(spec.price, reason, { idempotencyKey: key });
    }).then(function (res) {
      if (!res || res.success === false || typeof res.receiptToken !== 'string' || !res.receiptToken) return after({ ok: false, msg: t.payFail });
      var nb = numBal(res.newBalance);
      if (nb != null) { balance = nb; renderBalance(); }
      var tok = res.receiptToken;
      if (shop.done.indexOf(tok) < 0 && !shop.pend.some(function (p) { return p && p.tok === tok; })) {
        shop = C.shopClean(shop);
        shop.pend.push({ tok: tok, item: spec.id, qty: spec.qty });
        saveShop();
      }
      return settleReceipt(tok, spec.id, spec.qty).then(after);
    }, function () {
      return after({ ok: false, msg: t.payFail });
    });
    if (shopOpen) renderShop();
    renderRevive();
    return buying[itemId];
  }
  function svgUse(id) {
    var s = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    var u = doc.createElementNS('http://www.w3.org/2000/svg', 'use');
    s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }
  function renderShop(focus) {
    var list = $('shopList');
    renderBalance();
    list.textContent = '';
    SHOP.forEach(function (spec) {
      var row = el('div', 'item');
      var ic = el('span', 'itIc ' + spec.cls);
      var tx = el('span', 'itTx');
      var have = shopCount(spec.id);
      var own = el('span', 'itOwn', '×' + have);
      var btn = el('button', 'buy', String(spec.price));
      row.setAttribute('data-item', spec.id);
      ic.appendChild(svgUse(spec.ic));
      tx.appendChild(el('b', '', t[spec.nameKey] + (spec.qty > 1 ? ' ×' + spec.qty : '')));
      tx.appendChild(el('small', '', t[spec.descKey]));
      own.hidden = have <= 0;
      btn.type = 'button';
      btn.setAttribute('aria-label', t.buy + ' ' + t[spec.nameKey] + ', ' + spec.price + ' ' + t.credits);
      if (buying[spec.id]) { btn.disabled = true; btn.classList.add('busy'); }
      btn.addEventListener('click', function () { buy(spec.id); });
      row.appendChild(ic);
      row.appendChild(tx);
      row.appendChild(own);
      row.appendChild(btn);
      list.appendChild(row);
      if (focus === spec.id) replay(row, 'flash');
    });
  }
  function openShop(focus) {
    if (shopOpen) return;
    shopOpen = true;
    setShopNote('');
    renderShop(focus);
    $('shopDlg').hidden = false;
    refreshBalance();
    syncPause();
  }
  function closeShop() {
    if (!shopOpen) return;
    shopOpen = false;
    $('shopDlg').hidden = true;
    syncPause();
  }
  function renderRevive(note) {
    if (!reviveOpen) return;
    setText($('reviveTx'), note || t.reviveTx);
    var go = $('reviveGo');
    var has = shopCount('heart');
    setText(go, has > 0 ? t.useHeart.replace('%s', String(has)) : t.buyHeart.replace('%s', String(shopItem('heart').price)));
    var busy = !!buying.heart;
    go.disabled = busy;
    $('reviveNo').disabled = busy;
  }
  function openRevive() {
    if (reviveOpen || !soloAlive(R)) return;
    reviveOpen = true;
    $('reviveDlg').hidden = false;
    renderRevive();
    syncPause();
  }
  function closeRevive() {
    if (!reviveOpen) return;
    reviveOpen = false;
    $('reviveDlg').hidden = true;
    syncPause();
  }
  function revived() {
    var r = R;
    closeRevive();
    if (!soloAlive(r)) return;
    r.lives = C.LIVES;
    sfx('heart');
    showToast(t.livesBack);
    renderSoloHud();
    freshAfterLoss(r);
  }
  function onReviveGo() {
    if (!reviveOpen || !soloAlive(R) || buying.heart) return;
    var useOne = function () {
      var next = C.shopUse(shop, 'heart');
      if (!next) return false;
      shop = next;
      saveShop();
      return true;
    };
    if (shopCount('heart') > 0) { if (useOne()) revived(); return; }
    buy('heart').then(function (res) {
      if (!reviveOpen || !soloAlive(R)) return;
      if (res && res.ok && useOne()) revived();
      else renderRevive((res && res.msg) || t.payFail);
    });
  }
  function onReviveNo() {
    if (!reviveOpen || buying.heart) return;
    closeRevive();
    gameOver();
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
    for (i = 0; i < els.length; i++) els[i].textContent = tr(els[i].getAttribute('data-t'));
    els = doc.querySelectorAll('[data-tp]');
    for (i = 0; i < els.length; i++) els[i].setAttribute('placeholder', tr(els[i].getAttribute('data-tp')));
    els = doc.querySelectorAll('[data-ta]');
    for (i = 0; i < els.length; i++) els[i].setAttribute('aria-label', tr(els[i].getAttribute('data-ta')));
    var rules = $('rules');
    rules.textContent = '';
    (t.rules || []).forEach(function (s) { rules.appendChild(el('li', '', s)); });
    if (R && !R.over) {
      renderSoloHud();
      if (R.phase === 'me') V.label = t.yourTurn;
      else if (R.phase === 'bot') V.label = t.botTurn;
      renderTurn();
    }
    if (shopOpen) renderShop();
    renderRevive();
    if (scr === 'end' && endRes) {
      setText($('endHead'), endRes.out ? t.out : t.over);
      renderSave();
      loadBoard($('endBoard'));
    }
    emit('lang', lang);
  }
  function makeSky() {
    var sky = $('sky');
    var n = Math.round(Math.min(90, Math.max(40, ((root.innerWidth || 390) * (root.innerHeight || 844)) / 6000)));
    var r = Math.random;
    for (var i = 0; i < n; i++) {
      var s = el('i', r() < 0.18 ? 'b' : '');
      s.style.left = (r() * 100).toFixed(2) + '%';
      s.style.top = (r() * 100).toFixed(2) + '%';
      s.style.animationDuration = (6 + r() * 7).toFixed(1) + 's';
      s.style.animationDelay = (-r() * 12).toFixed(1) + 's';
      sky.appendChild(s);
    }
  }
  function tick() {
    var n = now();
    if (R && !R.over) soloTick(n);
    renderTimer(n);
    emit('tick', n);
    lastTick = n;
  }
  function bindTabs(box) {
    box.querySelector('.tabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]');
      if (!b) return;
      box.setAttribute('data-tab', b.getAttribute('data-tab'));
      loadBoard(box);
    });
  }
  function bind() {
    try { reduceMotion = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    buildKeyboard();
    $('playBtn').addEventListener('click', startSolo);
    $('menuShop').addEventListener('click', function () { openShop(); });
    $('menuBoard').addEventListener('click', openBoard);
    $('infoBtn').addEventListener('click', openInfo);
    $('infoX').addEventListener('click', closeInfo);
    $('muteBtn').addEventListener('click', function () {
      applyMute(!muted);
      sSet(KEY_MUTE, muted);
      if (!muted) sfx('ok');
    });
    $('backBtn').addEventListener('click', onBack);
    $('hintBtn').addEventListener('click', onHint);
    $('heartBtn').addEventListener('click', onHeart);
    $('shopX').addEventListener('click', closeShop);
    $('boardX').addEventListener('click', closeBoard);
    $('reviveGo').addEventListener('click', onReviveGo);
    $('reviveNo').addEventListener('click', onReviveNo);
    $('again').addEventListener('click', startSolo);
    $('endMenu').addEventListener('click', menu);
    $('endShop').addEventListener('click', function () { openShop(); });
    $('retry').addEventListener('click', function () {
      if (endRes) { endRes.saved = false; submitScore(endRes); }
    });
    bindTabs($('endBoard'));
    bindTabs($('sheetBoard'));
    [['shopDlg', closeShop], ['boardDlg', closeBoard], ['infoDlg', closeInfo]].forEach(function (x) {
      $(x[0]).addEventListener('click', function (e) { if (e.target === $(x[0])) x[1](); });
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeShop(); closeBoard(); closeInfo(); } });
    doc.addEventListener('visibilitychange', syncPause);
    doc.addEventListener('contextmenu', function (e) { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });
    doc.addEventListener('pointerdown', function () {
      if (actx && actx.state === 'suspended') attempt(function () { return actx.resume(); }).catch(noop);
    }, { capture: true, passive: true });
    setInterval(tick, 100);
  }
  function loadPrefs() {
    sGet(KEY_MUTE, FAST_MS).then(function (v) { if (typeof v === 'boolean') applyMute(v); });
  }

  function start(cfg) {
    if (started) return;
    started = true;
    buildDicts();
    makeSky();
    bind();
    applyHost();
    loadPrefs();
    loadShop();
    loadBest();
    wireWallet();
    if (typeof H.boot === 'function') {
      try { H.boot(cfg || {}); } catch (e) {
        menu();
        root.setTimeout(function () { throw e; });
      }
    } else menu();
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
    var prev = userId;
    hostReady = true;
    try { userId = (u && u.user && typeof u.user.getId === 'function' && Usion.user.getId()) || (cfg && cfg.userId) || null; } catch (e) { userId = (cfg && cfg.userId) || null; }
    if (!started) { launch(cfg); return; }
    if (userId !== prev) {
      loadShop();
      best = { score: 0, longest: '' };
      loadBest();
    } else retryPendingShop();
    loadPrefs();
    wireWallet();
    refreshBalance();
    applyHost();
    claimBack();
    flushPending();
    if (typeof H.onInit === 'function') call(H.onInit, cfg || {});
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

  var H = root.Helhee = {
    boot: null,
    onInit: null,
    t: tr,
    lang: function () { return lang; },
    userId: function () { return userId; },
    addStrings: function (o) {
      Object.keys(TXT).forEach(function (l) {
        var add = o && (o[l] || o.mn);
        if (add) Object.keys(add).forEach(function (k) { TXT[l][k] = add[k]; });
      });
    },
    on: function (evt, fn) { if (typeof fn === 'function') (hooks[evt] = hooks[evt] || []).push(fn); },
    screen: screen,
    menu: menu,
    solo: startSolo,
    stopSolo: stopSolo,
    sfx: sfx,
    toast: showToast,
    avatar: avatarEl,
    hearts: heartsEl,
    paintHearts: paintHearts,
    openProfile: openProfile,
    dict: function () { buildDicts(); return { full: FULL, bot: BOT, top: TOP }; },
    view: {
      start: viewStart,
      chain: viewChain,
      turn: viewTurn,
      bad: bad,
      reason: showReason,
      busy: function (on) { V.busy = !!on; renderTurn(); },
      onSubmit: function (fn) { V.onSubmit = fn; },
      canType: canType
    },
    run: function () { return R; },
    shop: function () { return C.shopClean(shop); },
    state: function () {
      return {
        screen: scr, mode: V.mode, mine: V.mine, letter: V.letter, input: V.inp.join(''), deadline: V.deadline,
        phase: R ? R.phase : null, over: !!(R && R.over), lives: R ? R.lives : 0, score: R ? R.score : 0,
        chain: R ? R.chain.length : 0, words: R ? R.words : 0, hint: shopCount('hint'), heart: shopCount('heart'),
        revive: reviveOpen, shopOpen: shopOpen, save: endRes ? endRes.save : ''
      };
    }
  };

  boot();
})(this);
