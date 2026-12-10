(function (root) {
  'use strict';

  var H = root.Helhee;
  var C = root.HelheeCore;
  if (!H || !C) return;

  var SEATS = 2;
  var GRACE_MS = 20000;
  var PROXY_MS = 10000;
  var CHAT_MAX = 60;
  var CHAT_GAP = 700;
  var ECHO_MS = 6000;
  var QUIET_MS = 20000;
  var KEY_REP = 'helhee:rep:';

  H.addStrings({
    mn: {
      players: 'Тоглогчид', host: 'Хост', ready: 'Бэлэн', readyOn: '✓ Бэлэн', start: 'Эхлэх', invite: '+ Урих', playBot: 'Ботоор тоглох',
      waitHost: 'Хост эхлүүлэхийг хүлээж байна…', waitFriend: 'Найзаа урьж тоглоорой', waitReady: 'Хоёулаа бэлэн болохыг хүлээж байна…',
      waiting: 'Хүлээж байна…', running: 'Тоглолт явж байна', connecting: 'Холбогдож байна…', connFail: 'Холбогдож чадсангүй',
      reconnect: 'Дахин холбогдох', reconnecting: 'Холболт сэргээж байна…', player: 'Тоглогч', away: 'ботоор тоглож байна',
      chat: 'Чат', chatPh: 'Өөрөө бичих…', send: 'Илгээх', youWon: 'Чи хожлоо!', won: '%s хожлоо', hostGone: 'Хост гарлаа · чи хожлоо',
      hostLeft: 'Хост гарсан байна', left: 'гарсан', leftWait: '%s гарлаа · %s с хүлээж байна', theirTurn: '%s бодож байна',
      goesFirst: '%s эхэлнэ', words: 'үг', rematch: 'Дахин тоглох', exit: 'Гарах', byForfeit: 'Өрсөлдөгч тоглолтоос гарсан', byLives: 'Амь дууссан',
      sudden: 'Одоо ээлж 10 секунд!',
      phrases: ['Сайн уу! 👋', 'Амжилт!', 'Хурдан байна шүү!', 'Хэцүү үсэг 😅', 'Ха ха 😂', 'Гоё үг!', 'Дахиад нэг!', 'Би хожно 😎']
    },
    en: {
      players: 'Players', host: 'Host', ready: 'Ready', readyOn: '✓ Ready', start: 'Start', invite: '+ Invite', playBot: 'Play with the bot',
      waitHost: 'Waiting for the host…', waitFriend: 'Invite a friend to play', waitReady: 'Waiting for both players to be ready…',
      waiting: 'Waiting…', running: 'A match is on', connecting: 'Connecting…', connFail: 'Could not connect',
      reconnect: 'Reconnect', reconnecting: 'Reconnecting…', player: 'Player', away: 'playing the bot',
      chat: 'Chat', chatPh: 'Type a message…', send: 'Send', youWon: 'You won!', won: '%s won', hostGone: 'The host left · you win',
      hostLeft: 'The host has left', left: 'left', leftWait: '%s left · waiting %s s', theirTurn: '%s is thinking',
      goesFirst: '%s goes first', words: 'words', rematch: 'Rematch', exit: 'Exit', byForfeit: 'The opponent left the match', byLives: 'Out of lives',
      sudden: 'Turns are 10 seconds now!',
      phrases: ['Hi! 👋', 'Good luck!', 'You are fast!', 'Tough letter 😅', 'Haha 😂', 'Nice word!', 'One more!', 'I will win 😎']
    }
  });

  var doc = root.document;
  var D = null;
  var me = null;
  var room = null;
  var inRoom = false;
  var joinedOk = false;
  var joinFail = false;
  var hostId = null;
  var order = [];
  var present = {};
  var infos = {};
  var leftAt = {};
  var ready = false;
  var away = false;
  var buf = {};
  var holeAt = 0;
  var syncAt = 0;
  var lastSeq = 0;
  var S = null;
  var M = null;
  var everStarted = false;
  var newMatch = false;
  var cues = [];
  var echo = null;
  var sending = false;
  var sent = {};
  var turnKey = '';
  var turnSeenAt = 0;
  var credit = 0;
  var downAt = 0;
  var lastIn = 0;
  var lastTick = 0;
  var lastCatch = 0;
  var pump = 0;
  var lastChat = 0;
  var chatFrom = {};
  var reported = {};
  var sigs = {};
  var wired = false;
  var pendingStart = null;

  function $(id) { return doc.getElementById(id); }
  function noop() {}
  function t(k) { return H.t(k); }
  function now() { return Date.now(); }
  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function setText(e, s) { if (e && e.textContent !== s) e.textContent = s; }
  function attempt(f) {
    try { return Promise.resolve(f()); } catch (e) { return Promise.reject(e); }
  }
  function game(m) {
    var u = root.Usion;
    var g = u && u.game;
    return g && typeof g[m] === 'function' ? g : null;
  }
  function dict() {
    if (!D) D = H.dict();
    return D;
  }
  function launchedSolo(config) {
    try {
      var lp = (root.Usion && Usion.getLaunchParams && Usion.getLaunchParams()) || {};
      if (lp.mode === 'single') return true;
      if (lp.mode === 'multiplayer') return false;
      if (Usion.game && typeof Usion.game.isMultiplayer === 'function') return !Usion.game.isMultiplayer();
      var rid = config && config.roomId ? String(config.roomId) : '';
      return !rid || /^standalone[_-]/i.test(rid);
    } catch (e) { return false; }
  }
  function str(v, max) {
    return typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';
  }
  function scrNow() {
    var s = H.state();
    return s.screen === 'game' ? (s.mode === 'duel' ? 'play' : 'solo') : s.screen;
  }
  function isHost() { return !!me && hostId === me; }
  function here() { return order.filter(function (id) { return present[id]; }); }
  function players() { return here().filter(function (id) { return !(infos[id] && infos[id].away); }).slice(0, SEATS); }
  function isReady(id) { return id === me ? ready : !!(infos[id] && infos[id].ready); }
  function nameOf(id) {
    var n = infos[id] && infos[id].name;
    if (!n && id === me) n = myInfo().name;
    return n || t('player');
  }
  function avatarOf(id) {
    return H.avatar(id, nameOf(id), infos[id] && infos[id].avatar);
  }
  function mine() { return !!M && M.seats.indexOf(me) >= 0; }
  function myDeadline() { return Math.max(S.deadline, turnSeenAt + C.turnMs(S.chain.length)); }
  function other(id) { return M ? M.seats[M.seats.indexOf(id) ^ 1] : null; }
  function gone(id) { return id !== me && !present[id] && !!leftAt[id] && now() - leftAt[id] >= GRACE_MS; }

  function myInfo() {
    var u = root.Usion && root.Usion.user;
    var name = '';
    var av = '';
    try { name = str((u && typeof u.getName === 'function' && u.getName()) || '', 40); } catch (e) {}
    try { av = (u && typeof u.getAvatar === 'function' && u.getAvatar()) || ''; } catch (e) {}
    return { name: name, avatar: /^https?:\/\//i.test(av) ? av : '', ready: ready, away: away };
  }
  function rt(type, data) {
    if (!joinedOk || !game('realtime')) return;
    attempt(function () { return Usion.game.realtime(type, data); }).catch(noop);
  }
  function sendInfo() {
    if (!me) return;
    infos[me] = myInfo();
    rt('player_info', infos[me]);
    renderAll();
  }
  function requestSync(seq) {
    if (!joinedOk || !game('requestSync')) return;
    syncAt = now();
    attempt(function () { return Usion.game.requestSync(seq); }).catch(noop);
  }
  function behind() { return (!!syncAt && now() - syncAt < 5000) || Object.keys(buf).length > 0; }
  function catchUp() {
    if (now() - lastCatch < 5000) return;
    lastCatch = now();
    requestSync(lastSeq);
  }
  function pumpSync() {
    var from = lastSeq;
    var until = now() + 60000;
    clearInterval(pump);
    requestSync(lastSeq);
    pump = setInterval(function () {
      if (lastSeq > from || now() > until || !inRoom) { clearInterval(pump); return; }
      requestSync(lastSeq);
    }, 1200);
  }
  function send(type, data, fail) {
    echo = { at: now() };
    var no = function () {
      echo = null;
      if (fail) fail();
    };
    if (!game('action')) { no(); return; }
    attempt(function () { return Usion.game.action(type, data); }).then(function (a) {
      if (a && a.success === false) no();
    }, no);
  }

  function reset(roomId) {
    room = roomId;
    inRoom = true;
    joinedOk = false;
    joinFail = false;
    hostId = null;
    order = [];
    present = {};
    infos = {};
    leftAt = {};
    ready = false;
    away = false;
    buf = {};
    holeAt = 0;
    syncAt = 0;
    lastSeq = 0;
    S = null;
    M = null;
    everStarted = false;
    newMatch = false;
    cues = [];
    echo = null;
    sending = false;
    sent = {};
    turnKey = '';
    credit = 0;
    downAt = 0;
    pendingStart = null;
    sigs = {};
    clearInterval(pump);
  }
  function enter(roomId, ids) {
    H.stopSolo();
    reset(roomId);
    (Array.isArray(ids) ? ids : []).forEach(function (id) { if (typeof id === 'string' && id && order.indexOf(id) < 0) order.push(id); });
    hostId = order[0] || null;
    if (me && order.indexOf(me) < 0) order.push(me);
    showHall();
    join();
  }
  function join() {
    joinFail = false;
    renderAll();
    if (!game('connect') || !game('join')) { joinFail = true; renderAll(); return; }
    attempt(function () { return Usion.game.connect(); }).then(function () {
      return Usion.game.join(room);
    }).then(noop, function () {
      if (joinedOk) return;
      joinFail = true;
      renderAll();
    });
  }
  function arrive(id) {
    if (!id) return;
    if (order.indexOf(id) < 0) order.push(id);
    present[id] = true;
    delete leftAt[id];
  }
  function depart(id) {
    if (!id || id === me || !present[id]) return;
    delete present[id];
    if (!leftAt[id]) leftAt[id] = now();
  }

  function onJoined(d) {
    if (!inRoom) return;
    d = d || {};
    joinedOk = true;
    joinFail = false;
    var ids = Array.isArray(d.player_ids) ? d.player_ids.filter(function (id) { return typeof id === 'string' && id; }) : [];
    if (ids.length) order = ids.slice();
    present = {};
    ids.forEach(arrive);
    arrive(me);
    hostId = d.host_id || ids[0] || hostId || order[0];
    if (hostId && !present[hostId] && !leftAt[hostId]) leftAt[hostId] = now();
    lastIn = now();
    sendInfo();
    requestSync(lastSeq);
  }
  function onPlayerJoined(d) {
    if (!inRoom || !d) return;
    (Array.isArray(d.player_ids) ? d.player_ids : [d.player_id]).forEach(arrive);
    lastIn = now();
    sendInfo();
  }
  function onPlayerLeft(d) {
    if (!inRoom || !d) return;
    depart(d.player_id);
    if (Array.isArray(d.player_ids)) here().forEach(function (id) { if (d.player_ids.indexOf(id) < 0) depart(id); });
    renderAll();
  }
  function onRoomAssigned(d) {
    H.stopSolo();
    reset(d && d.roomId);
    hostId = me;
    order = me ? [me] : [];
    showHall();
  }
  function onConn(s) {
    $('conn').hidden = !(inRoom && (s === 'disconnected' || s === 'rejoining'));
    if (!inRoom) return;
    if (s === 'disconnected' || s === 'rejoining') {
      if (!downAt) downAt = now();
      return;
    }
    if (downAt) {
      if (S && S.phase === 'play' && S.seats[S.turn] === me) {
        credit += now() - downAt;
        pushTurn();
      }
      downAt = 0;
    }
    if (s === 'reconnected') pumpSync();
  }
  function onRealtime(m) {
    if (!inRoom || !m || m.player_id === me) return;
    var d = m.action_data || {};
    var id = m.player_id;
    lastIn = now();
    if (m.action_type === 'player_info') {
      infos[id] = { name: str(d.name, 40), avatar: typeof d.avatar === 'string' && /^https?:\/\//i.test(d.avatar) ? d.avatar : '', ready: d.ready === true, away: d.away === true };
      renderAll();
    } else if (m.action_type === 'quick_chat') {
      var ph = normChat(d.phrase);
      if (ph && now() - (chatFrom[id] || 0) >= CHAT_GAP) {
        chatFrom[id] = now();
        bubble(id, ph);
      }
    }
  }
  function seqOf(a) { return a && typeof a.sequence === 'number' && a.sequence > 0 ? a.sequence : 0; }
  function drain() {
    var any = false;
    while (buf[lastSeq + 1]) {
      var a = buf[lastSeq + 1];
      delete buf[lastSeq + 1];
      lastSeq++;
      if (apply(a)) any = true;
    }
    if (!Object.keys(buf).length) holeAt = 0;
    else if (!holeAt) holeAt = now();
    return any;
  }
  function onAction(m) {
    if (!inRoom || !m || typeof m.action_type !== 'string') return;
    var seq = seqOf(m);
    var any = false;
    if (!seq) any = apply(m);
    else if (seq > lastSeq) {
      buf[seq] = m;
      any = drain();
      if (holeAt) pumpSync();
    }
    lastIn = now();
    react(any);
  }
  function onSync(d) {
    if (!inRoom) return;
    clearInterval(pump);
    syncAt = 0;
    lastIn = now();
    (d && Array.isArray(d.actions) ? d.actions : []).forEach(function (a) {
      var seq = seqOf(a);
      if (seq > lastSeq) buf[seq] = a;
      else if (!seq && a && typeof a.action_type === 'string') apply(a);
    });
    drain();
    if (holeAt && now() - holeAt > 10000) {
      lastSeq = Math.min.apply(null, Object.keys(buf).map(Number)) - 1;
      drain();
    }
    cues = [];
    react(true);
  }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : NaN; }
  function apply(a) {
    if (!a || typeof a.action_type !== 'string') return false;
    var d = a.action_data && typeof a.action_data === 'object' ? a.action_data : {};
    var type = a.action_type;
    var by = a.player_id;
    var x = dict();
    var next;
    if (type === 'start') {
      if (by !== hostId || typeof d.m !== 'string' || !d.m || (M && M.m === d.m)) return false;
      next = C.reduce(x.full, x.top, S, { type: 'start', by: by, at: num(d.at), data: { seats: d.seats, first: d.first, seed: d.seed } });
      if (next === S) return false;
      S = next;
      M = { m: d.m, seats: S.seats.slice(), done: false, hostGone: false, sudden: false, first: true };
      everStarted = true;
      newMatch = true;
      if (pendingStart && pendingStart.m === d.m) pendingStart = null;
      return true;
    }
    if (!M || d.m !== M.m) return false;
    if (by === me && (type === 'word' || type === 'timeout')) {
      echo = null;
      sending = false;
    }
    if (type === 'leave' && by !== hostId && by !== d.id) return false;
    if (type !== 'word' && type !== 'timeout' && type !== 'leave') return false;
    if (type === 'timeout' && by !== me && S && S.phase === 'play' && S.seats[S.turn] === me && now() < myDeadline() + 5000) return false;
    var data = type === 'word' ? { w: d.w } : type === 'timeout' ? { seat: d.seat, auto: d.auto === true } : { id: d.id };
    var before = S;
    next = C.reduce(x.full, x.top, S, { type: type, by: by, at: num(d.at), data: data });
    if (next === S) return false;
    S = next;
    if (type === 'word') cues.push(by === me ? 'ok' : 'bot');
    else if (type === 'timeout') cues.push(before.seats[before.turn] === me ? 'lose' : 'bot');
    if (type === 'timeout' && before.seats[before.turn] === me) cues.push('timeUp');
    return true;
  }
  function chainList() {
    return S.chain.map(function (c, i) {
      return { w: c.w, side: c.by === me ? 'me' : c.by ? 'them' : 'sys', fresh: !c.by && i > 0 };
    });
  }
  function react(any) {
    if (newMatch) {
      newMatch = false;
      ready = false;
      Object.keys(infos).forEach(function (id) { infos[id].ready = false; });
    }
    var changed = false;
    if (S && M) {
      var k = M.m + ':' + S.chain.length + ':' + S.deadline + ':' + S.turn + ':' + S.phase;
      if (k !== turnKey) {
        turnKey = k;
        turnSeenAt = now();
        credit = 0;
        sending = false;
        changed = true;
      }
      if (S.phase === 'play' && mine() && !M.done) {
        if (scrNow() !== 'play') enterPlay();
        else if (changed) {
          H.view.chain(chainList());
          pushTurn();
        } else H.view.busy(sending);
        if (scrNow() === 'play') {
          if (S.chain.length >= C.SUDDEN_AT && !M.sudden) {
            M.sudden = true;
            H.toast(t('sudden'));
          }
          playCues();
        }
      }
      if (S.phase === 'end' && !M.done) {
        M.done = true;
        cues = [];
        onEnded();
      }
    }
    cues = [];
    if (any || changed) renderAll();
  }
  function playCues() {
    cues.forEach(function (c) {
      if (c === 'timeUp') H.view.reason(t('timeUp'));
      else H.sfx(c);
    });
    cues = [];
  }
  function enterPlay() {
    closeChat();
    H.view.start('duel');
    H.view.onSubmit(onSubmit);
    sigs.hud = '';
    H.view.chain(chainList());
    pushTurn();
    renderDuelHud();
    if (M.first) {
      M.first = false;
      var first = S.seats[S.turn];
      H.toast(t('goesFirst').replace('%s', first === me ? t('me') : nameOf(first)));
    }
  }
  function pushTurn() {
    if (scrNow() !== 'play' || !S || S.phase !== 'play') return;
    var active = S.seats[S.turn];
    var mineT = active === me;
    H.view.turn({
      mine: mineT, letter: S.letter, deadline: mineT ? myDeadline() + credit : S.deadline, total: C.turnMs(S.chain.length),
      label: mineT ? t('yourTurn') : t('theirTurn').replace('%s', nameOf(active)), wait: !mineT
    });
    if (sending) H.view.busy(true);
  }
  function onSubmit(raw) {
    if (!S || !M || S.phase !== 'play' || S.seats[S.turn] !== me || sending) return;
    var x = dict();
    var w = C.norm(raw);
    var code = C.check(x.full, S.used, S.letter, w);
    if (code !== 'ok') { H.view.bad(code); return; }
    sending = true;
    H.view.busy(true);
    send('word', { m: M.m, w: w, at: now() }, function () {
      sending = false;
      H.view.busy(false);
    });
  }
  function onEnded() {
    if (mine()) {
      H.sfx(S.winner === me ? 'win' : 'over');
      showResult();
    }
    if (isHost()) report();
  }
  function hostGoneEnd() {
    if (!M || M.done) return;
    M.done = true;
    M.hostGone = true;
    H.sfx('win');
    showResult();
  }
  function report() {
    if (!M || !S || S.phase !== 'end' || !S.winner || !game('reportResult')) return;
    var key = KEY_REP + room;
    var done = [];
    try { done = JSON.parse(root.localStorage.getItem(key) || '[]'); } catch (e) {}
    if (!Array.isArray(done)) done = [];
    if (reported[M.m] || done.indexOf(M.m) >= 0) return;
    reported[M.m] = true;
    try { root.localStorage.setItem(key, JSON.stringify(done.concat([M.m]).slice(-30))); } catch (e) {}
    var scores = {};
    S.seats.forEach(function (id) { scores[id] = S.words[id] | 0; });
    var loser = S.seats[S.seats.indexOf(S.winner) ^ 1];
    var data = { winnerId: S.winner, standings: [S.winner, loser], scores: scores, displayScore: scores[S.winner] + ' : ' + scores[loser] };
    var go = function (n) {
      attempt(function () { return Usion.game.reportResult(data); }).then(function (a) {
        if (a && a.success === false && n > 0) setTimeout(function () { go(n - 1); }, 2000);
      }, function () {
        if (n > 0) setTimeout(function () { go(n - 1); }, 2000);
      });
    };
    go(1);
  }
  function startMatch() {
    if (!canStart()) return;
    var seed = (Math.random() * 4294967296) >>> 0;
    var data = {
      m: me + '-' + now().toString(36) + Math.random().toString(36).slice(2, 6),
      seats: players(), first: C.rng(seed)() < 0.5 ? 0 : 1, seed: seed, at: now()
    };
    pendingStart = { m: data.m, at: now() };
    $('startBtn').disabled = true;
    send('start', data, function () {
      if (pendingStart && pendingStart.m === data.m) pendingStart = null;
      renderAll();
    });
  }
  function canStart() {
    var ps = players();
    return isHost() && joinedOk && ps.length === SEATS && ps.every(isReady) && !(S && S.phase === 'play') && !pendingStart;
  }

  function showHall() {
    closeChat();
    H.screen('hall');
    sigs = {};
    renderAll();
  }
  function backToHall() {
    if (!inRoom) { H.menu(); return; }
    ready = false;
    away = false;
    showHall();
    sendInfo();
  }
  function showResult() {
    closeChat();
    H.screen('result');
    $('result').scrollTop = 0;
    sigs.res = '';
    renderResult();
  }
  function exitRoom() {
    if (game('leave')) attempt(function () { return Usion.game.leave(); }).catch(noop);
    inRoom = false;
    clearInterval(pump);
    $('conn').hidden = true;
    var u = root.Usion;
    if (u && typeof u.exit === 'function') {
      try { Usion.exit(); return; } catch (e) {}
    }
    H.menu();
  }

  function renderAll() {
    var sc = scrNow();
    if (sc === 'hall') renderHall();
    if (sc === 'result') renderResult();
    if (sc === 'play') { renderDuelHud(); renderBanner(); }
    var ok = inRoom && joinedOk && !away && here().length >= 2;
    var bs = doc.querySelectorAll('.chatBtn');
    for (var i = 0; i < bs.length; i++) bs[i].hidden = !ok;
    if (!ok && !$('chat').hidden) closeChat();
    $('endHall').hidden = !(inRoom && away);
  }
  function playerRow(id, extra) {
    var info = infos[id] || {};
    var row = el('div', 'pl' + (extra || ''));
    var nm = el('span', 'nm');
    nm.appendChild(el('span', 'n', nameOf(id)));
    row.setAttribute('data-pid', id);
    if (id === hostId) nm.appendChild(el('span', 'tag', t('host')));
    if (id === me) nm.appendChild(el('span', 'tag dim', t('me')));
    row.appendChild(avatarOf(id));
    row.appendChild(nm);
    return { row: row, nm: nm, info: info };
  }
  function renderHall() {
    if (!inRoom || scrNow() !== 'hall') return;
    var host = isHost();
    var ids = here();
    var ps = players();
    var running = !!(S && S.phase === 'play');
    setText($('hallCount'), Math.min(ps.length, SEATS) + '/' + SEATS);
    $('hallInvite').hidden = !game('invite') || !joinedOk || ps.length >= SEATS;
    var sig = JSON.stringify([ids, hostId, ids.map(function (id) { return [nameOf(id), isReady(id), !!(infos[id] && infos[id].away), infos[id] && infos[id].avatar]; })]);
    if (sigs.hall !== sig) {
      sigs.hall = sig;
      var box = $('hallList');
      box.textContent = '';
      ids.forEach(function (id) {
        var r = playerRow(id, isReady(id) ? ' ok' : '');
        r.row.appendChild(el('span', 'rd', r.info.away && id !== me ? t('away') : isReady(id) ? t('readyOn') : '…'));
        box.appendChild(r.row);
      });
      if (ids.length < SEATS) {
        var e = el('div', 'pl empty');
        e.appendChild(el('span', 'av', '?'));
        e.appendChild(el('span', 'nm', t('waiting')));
        box.appendChild(e);
      }
    }
    var rb = $('readyBtn');
    setText(rb, joinFail ? t('reconnect') : ready ? t('readyOn') : t('ready'));
    rb.classList.toggle('on', ready && !joinFail);
    rb.disabled = !joinFail && (!joinedOk || (running && mine()));
    rb.setAttribute('aria-pressed', String(ready));
    $('startBtn').hidden = !host;
    $('startBtn').disabled = !canStart();
    $('botBtn').hidden = everStarted;
    var hostGone = !!hostId && !host && gone(hostId);
    var note = joinFail ? t('connFail') : !joinedOk ? t('connecting') : hostGone ? t('hostLeft') : running && !mine() ? t('running') :
      ps.length < SEATS ? (host ? t('waitFriend') : t('waiting')) : !host ? t('waitHost') : !ps.every(isReady) ? t('waitReady') : '';
    setText($('hallNote'), note);
  }
  function seatOrder() {
    if (!M) return [];
    var s = M.seats.slice();
    return s.indexOf(me) === 1 ? [s[1], s[0]] : s;
  }
  function renderDuelHud() {
    if (!S || !M || scrNow() !== 'play') return;
    var ids = seatOrder();
    var active = S.phase === 'play' ? S.seats[S.turn] : null;
    var sig = JSON.stringify([ids, active, ids.map(function (id) { return [S.lives[id], S.words[id], nameOf(id), infos[id] && infos[id].avatar]; })]);
    if (sigs.hud === sig) return;
    sigs.hud = sig;
    ids.forEach(function (id, i) {
      var box = $('pc' + i);
      box.textContent = '';
      box.setAttribute('data-pid', id);
      box.classList.toggle('on', id === active);
      var tx = el('span', 'pt');
      tx.appendChild(el('span', 'pn', id === me ? t('me') : nameOf(id)));
      tx.appendChild(H.hearts(S.lives[id] | 0, C.LIVES));
      box.appendChild(avatarOf(id));
      box.appendChild(tx);
      var w = el('span', 'pw', String(S.words[id] | 0));
      w.setAttribute('aria-label', (S.words[id] | 0) + ' ' + t('words'));
      box.appendChild(w);
    });
  }
  function renderBanner() {
    var b = $('banner');
    var opp = M && mine() ? other(me) : null;
    var show = !!(opp && S && S.phase === 'play' && !present[opp] && leftAt[opp]);
    b.hidden = !show;
    if (show) setText(b, t('leftWait').replace('%s', nameOf(opp)).replace('%s', String(Math.max(0, Math.ceil((GRACE_MS - (now() - leftAt[opp])) / 1000)))));
  }
  function renderResult() {
    if (!M || !S || scrNow() !== 'result') return;
    var winner = M.hostGone ? me : S.winner;
    var sig = JSON.stringify([M.m, winner, M.hostGone, S.forfeit, S.seats.map(function (id) { return [nameOf(id), S.words[id], S.lives[id], gone(id)]; })]);
    if (sigs.res === sig) return;
    sigs.res = sig;
    var meWon = winner === me;
    setText($('resHead'), M.hostGone ? t('hostGone') : meWon ? t('youWon') : t('won').replace('%s', nameOf(winner)));
    setText($('resSub'), M.hostGone || S.forfeit ? t('byForfeit') : t('byLives'));
    $('trophy').toggleAttribute('hidden', !meWon);
    var box = $('resList');
    box.textContent = '';
    var ids = [winner, S.seats[S.seats.indexOf(winner) ^ 1]];
    ids.forEach(function (id) {
      var r = playerRow(id, id === winner ? ' win' : '');
      var loserLeft = id !== winner && (S.forfeit || M.hostGone || gone(id));
      if (loserLeft) r.nm.appendChild(el('span', 'tag dim', t('left')));
      var sc = el('span', 'sc');
      sc.appendChild(el('b', '', String(S.words[id] | 0)));
      sc.appendChild(el('small', '', t('words')));
      sc.appendChild(H.hearts(Math.max(0, S.lives[id] | 0), C.LIVES));
      r.row.appendChild(sc);
      if (id !== me) {
        var b = el('button', r.row.className);
        b.type = 'button';
        b.setAttribute('data-pid', id);
        while (r.row.firstChild) b.appendChild(r.row.firstChild);
        b.setAttribute('aria-label', nameOf(id) + ', ' + (S.words[id] | 0) + ' ' + t('words'));
        b.addEventListener('click', function () { H.openProfile(id); });
        box.appendChild(b);
      } else box.appendChild(r.row);
    });
    $('resAgain').hidden = !!M.hostGone || !inRoom;
  }

  function normChat(v) {
    var m = str(v, CHAT_MAX + 1);
    return m && m.length <= CHAT_MAX ? m : '';
  }
  function bubble(id, text) {
    var sc = H.state().screen;
    var pid = root.CSS && typeof root.CSS.escape === 'function' ? root.CSS.escape(String(id)) : String(id).replace(/["\\]/g, '');
    var anchor = doc.querySelector('[data-screen="' + sc + '"] [data-pid="' + pid + '"]');
    var b = el('div', 'bubble', anchor ? text : nameOf(id) + ': ' + text);
    var w = root.innerWidth;
    var x = w / 2;
    var y = 70;
    if (anchor) {
      var r = anchor.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.bottom + 8;
      b.setAttribute('data-from', id);
    }
    b.style.left = Math.max(96, Math.min(w - 96, x)) + 'px';
    b.style.top = y + 'px';
    $('bubbles').appendChild(b);
    setTimeout(function () { b.classList.add('out'); }, 2200);
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 2550);
  }
  function sendChat(v) {
    var ph = normChat(v);
    if (!ph || now() - lastChat < CHAT_GAP) return false;
    lastChat = now();
    bubble(me, ph);
    rt('quick_chat', { phrase: ph });
    return true;
  }
  function openChat() {
    var box = $('phrases');
    box.textContent = '';
    var list = t('phrases');
    (Array.isArray(list) ? list : []).forEach(function (p) {
      var b = el('button', 'ph', p);
      b.type = 'button';
      b.addEventListener('click', function () { if (sendChat(p)) closeChat(); });
      box.appendChild(b);
    });
    $('chatIn').value = '';
    $('chat').hidden = false;
  }
  function closeChat() { $('chat').hidden = true; }

  function tick() {
    var n = now();
    if (lastTick && n - lastTick > 3000 && inRoom) pumpSync();
    lastTick = n;
    if (!inRoom || !joinedOk) return;
    if (pendingStart && n - pendingStart.at > 30000) {
      pendingStart = null;
      renderAll();
    } else if (pendingStart && n - pendingStart.at > ECHO_MS) catchUp();
    if (holeAt) catchUp();
    if (echo && n - echo.at > ECHO_MS) catchUp();
    if (S && M && S.phase === 'play' && mine() && !M.done && !behind()) {
      var tk = turnKey;
      if (S.seats[S.turn] === me) {
        if (!downAt && !sending && n >= myDeadline() + credit && !sent[tk]) {
          sent[tk] = 1;
          send('timeout', { m: M.m, seat: S.turn, at: n }, function () { delete sent[tk]; });
        }
      } else if (n >= S.deadline + PROXY_MS && n - turnSeenAt >= PROXY_MS && !sent['p' + tk]) {
        sent['p' + tk] = 1;
        send('timeout', { m: M.m, seat: S.turn, at: n, auto: true }, function () { delete sent['p' + tk]; });
      }
      var opp = other(me);
      if (opp && gone(opp)) {
        if (isHost()) {
          if (!sent['l' + M.m]) {
            sent['l' + M.m] = 1;
            send('leave', { m: M.m, id: opp, at: n }, function () { delete sent['l' + M.m]; });
          }
        } else if (opp === hostId) hostGoneEnd();
      }
      if (n - lastIn > QUIET_MS) catchUp();
    }
    renderAll();
  }

  function bind() {
    $('readyBtn').addEventListener('click', function () {
      if (joinFail) { join(); return; }
      if (!joinedOk) return;
      ready = !ready;
      sendInfo();
    });
    $('startBtn').addEventListener('click', startMatch);
    $('hallInvite').addEventListener('click', function () {
      if (game('invite')) attempt(function () { return Usion.game.invite({ maxPlayers: SEATS }); }).catch(noop);
    });
    $('duelBtn').addEventListener('click', function () {
      if (inRoom) { backToHall(); return; }
      if (!game('invite')) return;
      attempt(function () { return Usion.game.invite({ maxPlayers: SEATS }); }).then(function (res) {
        if (!inRoom && res && res.success !== false && typeof res.roomId === 'string' && res.roomId) enter(res.roomId, [me]);
      }).catch(noop);
    });
    $('botBtn').addEventListener('click', function () {
      away = true;
      ready = false;
      sendInfo();
      H.solo();
    });
    $('endHall').addEventListener('click', backToHall);
    $('resAgain').addEventListener('click', backToHall);
    $('resExit').addEventListener('click', exitRoom);
    var bs = doc.querySelectorAll('.chatBtn');
    for (var i = 0; i < bs.length; i++) bs[i].addEventListener('click', openChat);
    $('chatX').addEventListener('click', closeChat);
    $('chat').addEventListener('click', function (e) { if (e.target === $('chat')) closeChat(); });
    $('chatForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (sendChat($('chatIn').value)) closeChat();
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeChat(); });
    H.on('screen', function (name) {
      if (name === 'end' || name === 'menu') renderAll();
      if (name === 'menu') $('duelBtn').hidden = !game('invite');
    });
  }
  function wire() {
    if (wired) return;
    wired = true;
    bind();
    setInterval(tick, 250);
    var g = root.Usion && root.Usion.game;
    if (!g) return;
    var on = function (n, f) {
      if (typeof g[n] === 'function') {
        try { g[n](f); } catch (e) {}
      }
    };
    on('onJoined', onJoined);
    on('onPlayerJoined', onPlayerJoined);
    on('onPlayerLeft', onPlayerLeft);
    on('onRealtime', onRealtime);
    on('onAction', onAction);
    on('onSync', onSync);
    on('onRoomAssigned', onRoomAssigned);
    on('onConnectionState', onConn);
  }

  H.boot = function (cfg) {
    cfg = cfg || {};
    me = H.userId() || cfg.userId || null;
    wire();
    $('duelBtn').hidden = !game('invite');
    if (!launchedSolo(cfg) && cfg.roomId) enter(cfg.roomId, cfg.playerIds);
    else H.menu();
  };
  H.onInit = function (cfg) {
    cfg = cfg || {};
    me = H.userId() || cfg.userId || me;
    wire();
    $('duelBtn').hidden = !game('invite');
    if (!inRoom && !launchedSolo(cfg) && cfg.roomId) enter(cfg.roomId, cfg.playerIds);
  };
  H.mp = {
    state: function () { return S; },
    match: function () { return M ? { m: M.m, seats: M.seats.slice(), done: M.done, hostGone: M.hostGone } : null; },
    room: function () { return { room: room, inRoom: inRoom, joined: joinedOk, host: hostId, me: me, ready: ready, away: away, started: everStarted }; }
  };
})(this);
