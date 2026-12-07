(function (root) {
  'use strict';

  var UBM = root.UBM;
  var doc = root.document;
  if (!UBM || !doc) return;

  var KEY = 'champ:v1';
  var MSG_MAX = 60;
  var X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

  UBM.addStrings({
    mn: {
      champToday: 'Өнөөдрийн аварга', champYday: 'Өчигдрийн аварга', champPts: 'оноо', champSongs: '%s дуу',
      champWin: 'Та өнөөдрийн аварга боллоо!', champAsk: 'Бусад тоглогчдод мессеж үлдээгээрэй. Тоглоом руу орох бүрт нь харагдана.',
      champPh: 'Та нар барахгүй шүү 😎', champSend: 'Үлдээх', champSkip: 'Алгасах', champSent: 'Мессеж үлдээлээ', champLost: 'Өөр хүн түрүүлчихлээ', champLeave: 'Аварга боллоо! Мессеж үлдээх'
    },
    en: {
      champToday: "Today's champion", champYday: "Yesterday's champion", champPts: 'pts', champSongs: '%s songs',
      champWin: "You're today's champion!", champAsk: 'Leave a message for other players. They will see it when they open the game.',
      champPh: 'Beat that 😎', champSend: 'Post', champSkip: 'Skip', champSent: 'Message posted', champLost: 'Someone beat you to it', champLeave: 'Champion! Leave a message'
    }
  });

  var C = root.UBMCore;
  var greetSeq = 0;
  var dlg = null;
  var mine = null;

  function shared() {
    var u = root.Usion;
    return u && u.cloud && u.cloud.shared && typeof u.cloud.shared.get === 'function' ? u.cloud.shared : null;
  }
  function day(back) {
    return new Date(Date.now() + 8 * 3600000 - (back || 0) * 86400000).toISOString().slice(0, 10);
  }
  function tidy(s, max) {
    return Array.from(String(s == null ? '' : s).replace(/\s+/g, ' ').trim()).slice(0, max).join('');
  }
  function count(n) {
    return C && C.COUNTS && C.COUNTS.indexOf(n) >= 0 ? n : 0;
  }
  function plausible(score, n) {
    var cap = C && count(n) ? C.maxScore(n) * 2 : 100000;
    return score > 0 && score <= cap && score <= 100000;
  }
  function clean(v) {
    if (!v || typeof v !== 'object' || typeof v.d !== 'string' || typeof v.uid !== 'string' || !v.uid) return null;
    var sc = typeof v.score === 'number' && isFinite(v.score) ? Math.floor(v.score) : 0;
    var n = count(v.n);
    if (!plausible(sc, n || (C && C.COUNTS ? C.COUNTS[C.COUNTS.length - 1] : 0))) return null;
    return { d: v.d, uid: v.uid, name: tidy(v.name, 24) || '?', score: sc, n: n, msg: tidy(v.msg, MSG_MAX) };
  }
  function read() {
    var s = shared();
    if (!s) return Promise.reject(new Error('no cloud'));
    return Promise.resolve().then(function () { return s.get(KEY); }).then(clean);
  }
  function write(v) {
    return Promise.resolve().then(function () { return shared().set(KEY, v); });
  }
  function myName() {
    try { return tidy(root.Usion.user.getName(), 24) || '?'; } catch (e) { return '?'; }
  }
  function el(tag, cls, text) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function showCard(box, c, head) {
    var card = el('div', 'champ-card');
    card.appendChild(el('span', 'champ-crown', '👑'));
    var tx = el('span', 'champ-tx');
    tx.appendChild(el('span', 'champ-h', UBM.t(head)));
    var who = el('span', 'champ-who');
    who.appendChild(el('b', '', c.name));
    who.appendChild(el('span', 'champ-pts', c.score + ' ' + UBM.t('champPts') + (c.n ? ' · ' + UBM.t('champSongs').replace('%s', c.n) : '')));
    tx.appendChild(who);
    if (c.msg) tx.appendChild(el('span', 'champ-msg', '“' + c.msg + '”'));
    card.appendChild(tx);
    box.textContent = '';
    box.appendChild(card);
  }
  function greet() {
    var box = doc.getElementById('menuChamp');
    if (!box || UBM.state().screen !== 'menu' || !shared()) return;
    var seq = ++greetSeq;
    read().then(function (c) {
      if (seq !== greetSeq) return;
      var head = c ? (c.d === day(0) ? 'champToday' : c.d === day(1) ? 'champYday' : '') : '';
      if (head) showCard(box, c, head);
      else box.textContent = '';
    }, function () {});
  }

  function placeBtn() {
    var box = doc.getElementById('endActs');
    if (!mine || mine.d !== day(0) || !box || UBM.state().screen !== 'end' || doc.getElementById('champAct')) return;
    var b = el('button', 'btn2 act', '👑 ' + UBM.t('champLeave'));
    b.id = 'champAct';
    b.type = 'button';
    b.setAttribute('data-act', 'champ');
    b.addEventListener('click', function () { ask(mine); });
    box.appendChild(b);
    box.hidden = false;
  }
  function dropBtn() {
    var b = doc.getElementById('champAct');
    if (!b) return;
    var box = b.parentNode;
    box.removeChild(b);
    box.hidden = !box.children.length;
  }
  function closeAsk() {
    if (dlg) dlg.hidden = true;
  }
  function ask(c) {
    mine = c;
    if (!dlg) {
      dlg = el('div', '');
      dlg.id = 'champDlg';
      dlg.setAttribute('role', 'dialog');
      dlg.setAttribute('aria-modal', 'true');
      dlg.setAttribute('aria-labelledby', 'champT');
      dlg.innerHTML = '<div class="sheet"><div class="sh"><b id="champT"></b><button id="champX" class="x" type="button">' + X_SVG + '</button></div>' +
        '<div class="champ-body"><p id="champAsk"></p><input id="champIn" type="text" autocomplete="off" enterkeyhint="send">' +
        '<button id="champGo" class="big" type="button"></button><button id="champSkip" class="champ-skip" type="button"></button></div></div>';
      dlg.addEventListener('click', function (e) {
        var t = e.target;
        if (t === dlg || t.closest('#champX') || t.closest('#champSkip')) closeAsk();
        else if (t.closest('#champGo')) send();
      });
      dlg.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target.id === 'champIn') send();
        if (e.key === 'Escape') closeAsk();
      });
      doc.body.appendChild(dlg);
    }
    doc.getElementById('champT').textContent = '👑 ' + UBM.t('champWin');
    doc.getElementById('champAsk').textContent = UBM.t('champAsk');
    doc.getElementById('champX').setAttribute('aria-label', UBM.t('champSkip'));
    doc.getElementById('champGo').textContent = UBM.t('champSend');
    doc.getElementById('champSkip').textContent = UBM.t('champSkip');
    var inp = doc.getElementById('champIn');
    inp.maxLength = MSG_MAX;
    inp.placeholder = UBM.t('champPh');
    inp.value = c.msg || '';
    dlg.hidden = false;
  }
  function send() {
    var c = mine;
    var msg = tidy(doc.getElementById('champIn').value, MSG_MAX);
    if (!c || !msg) { closeAsk(); return; }
    closeAsk();
    read().then(function (cur) {
      if (!cur || cur.d !== c.d || cur.uid !== c.uid) return false;
      cur.msg = msg;
      return write(cur).then(function () { return true; });
    }).then(function (ok) {
      if (mine === c) mine = null;
      dropBtn();
      UBM.toast(UBM.t(ok ? 'champSent' : 'champLost'));
    }, function () {});
  }

  UBM.on('score', function (res) {
    var me = UBM.userId();
    if (!shared() || !me || /^guest_/.test(me) || !res || res.uid !== me || !(res.score > 0)) return;
    var d = day(0);
    var score = Math.floor(res.score);
    var n = count(res.total || res.n);
    if (!n || !plausible(score, n)) return;
    read().then(function (c) {
      var today = c && c.d === d ? c : null;
      if (today && today.score >= score) return;
      var next = { d: d, uid: me, name: myName(), score: score, n: n, msg: today && today.uid === me ? today.msg : '' };
      return write(next).then(function () { mine = next; placeBtn(); });
    }).catch(function () {});
  });
  UBM.on('screen', greet);
  UBM.on('end', placeBtn);
  var prevOnInit = UBM.onInit;
  UBM.onInit = function (cfg) {
    if (typeof prevOnInit === 'function') prevOnInit.call(this, cfg);
    greet();
  };
  greet();
})(this);
