(function (root) {
  'use strict';

  var UBM = root.UBM;
  if (!UBM) return;

  var CHANNEL = 'ubm-race';
  var SCOPE = 'room';
  var PRESS_MS = 600;
  var MOVE_PX = 10;
  var ERR_MS = 2800;

  UBM.addStrings({
    mn: {
      voiceMicOn: 'Дуу хоолой асаах',
      voiceMicOff: 'Дуу хоолой унтраах',
      voiceConnecting: 'Холбогдож байна…',
      voiceMute: 'Дууг нь хаах',
      voiceUnmute: 'Дууг нь нээх',
      voiceMutedToast: '%s-ийн дууг хаалаа',
      voiceUnmutedToast: '%s-ийн дууг нээлээ',
      voiceDenied: 'Микрофоны зөвшөөрөл хэрэгтэй',
      voiceFailed: 'Дуу хоолой холбогдож чадсангүй',
      voiceFull: 'Дуу хоолойн суваг дүүрсэн байна',
      voiceGuest: 'Нэвтэрч байж дуу хоолой ашиглана',
      voiceDisabled: 'Дуу хоолой түр хаалттай',
      voicePeer: 'Тоглогч',
      voiceMutedTag: 'Дуу хаасан'
    },
    en: {
      voiceMicOn: 'Join voice',
      voiceMicOff: 'Leave voice',
      voiceConnecting: 'Connecting…',
      voiceMute: 'Mute player',
      voiceUnmute: 'Unmute player',
      voiceMutedToast: 'Muted %s',
      voiceUnmutedToast: 'Unmuted %s',
      voiceDenied: 'Microphone permission required',
      voiceFailed: 'Could not connect voice',
      voiceFull: 'Voice channel is full',
      voiceGuest: 'Sign in to use voice',
      voiceDisabled: 'Voice is disabled',
      voicePeer: 'Player',
      voiceMutedTag: 'Muted'
    }
  });

  var doc = root.document;
  var NS = 'http://www.w3.org/2000/svg';
  var micBtn = null;
  var countEl = null;
  var dlgEl = null;
  var dlgTitle = null;
  var dlgBtn = null;
  var wiredCall = false;
  var wiredDom = false;
  var uiBuilt = false;
  var unsupported = false;
  var inCall = false;
  var busy = false;
  var callState = null;
  var offCount = null;
  var countActive = false;
  var errTimer = 0;
  var seq = 0;
  var talking = {};
  var mutedPeers = {};
  var targetPid = '';
  var targetName = '';
  var pressTimer = 0;
  var pressStart = null;
  var observers = [];

  function $(id) { return doc.getElementById(id); }
  function noop() {}
  function t(k) { return UBM.t(k); }
  function attempt(f) {
    try { return Promise.resolve(f()); } catch (e) { return Promise.reject(e); }
  }
  function callApi() {
    var u = root.Usion;
    return u && u.call ? u.call : null;
  }
  function isAvail() {
    if (unsupported) return false;
    var c = callApi();
    if (!c || typeof c.isAvailable !== 'function') return false;
    try { return c.isAvailable() === true; } catch (e) { return false; }
  }
  function isRoomScreen() {
    var st = typeof UBM.state === 'function' ? UBM.state() : null;
    if (!st) return false;
    return st.screen === 'hall' || st.screen === 'results' || (st.screen === 'round' && st.mode === 'race');
  }
  function canShow() {
    return isAvail() && isRoomScreen();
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
    if ($('voiceSprite') || !doc.body) return;
    var s = svgEl('svg', { id: 'voiceSprite', width: '0', height: '0', 'aria-hidden': 'true' });
    s.style.position = 'absolute';

    var symMic = svgEl('symbol', { id: 'voice-mic', viewBox: '0 0 24 24' });
    symMic.appendChild(svgEl('path', { fill: 'currentColor', d: 'M12 14a3.5 3.5 0 0 0 3.5-3.5V6a3.5 3.5 0 0 0-7 0v4.5A3.5 3.5 0 0 0 12 14zm5.5-3.5a1 1 0 1 1 2 0 7.5 7.5 0 0 1-6.5 7.43V20h3a1 1 0 1 1 0 2H8a1 1 0 1 1 0-2h3v-2.07A7.5 7.5 0 0 1 4.5 10.5a1 1 0 1 1 2 0 5.5 5.5 0 0 0 11 0z' }));
    s.appendChild(symMic);

    var symOff = svgEl('symbol', { id: 'voice-mic-off', viewBox: '0 0 24 24' });
    symOff.appendChild(svgEl('path', { fill: 'currentColor', d: 'M15.5 10.5V6a3.5 3.5 0 0 0-6.64-1.53l6.62 6.62c.01-.19.02-.39.02-.59zM4.27 3L3 4.27l5.5 5.5v.73a3.5 3.5 0 0 0 5.65 2.76l1.45 1.45a5.48 5.48 0 0 1-9.1-4.21 1 1 0 1 0-2 0 7.5 7.5 0 0 0 6.5 7.43V20H8a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2h-3v-2.07c1.27-.17 2.43-.63 3.42-1.31L19.73 21 21 19.73 4.27 3zm13.23 7.5a5.4 5.4 0 0 1-.46 2.18l1.52 1.52a7.42 7.42 0 0 0 .94-3.7 1 1 0 1 0-2 0z' }));
    s.appendChild(symOff);

    var symClose = svgEl('symbol', { id: 'voice-close', viewBox: '0 0 24 24' });
    symClose.appendChild(svgEl('path', { d: 'M6 6l12 12M18 6L6 18', stroke: 'currentColor', 'stroke-width': '2.6', 'stroke-linecap': 'round' }));
    s.appendChild(symClose);

    doc.body.appendChild(s);
  }
  function buildUI() {
    if (uiBuilt || !doc.body) return;
    uiBuilt = true;
    injectSprite();

    micBtn = doc.createElement('button');
    micBtn.id = 'voiceMic';
    micBtn.type = 'button';
    micBtn.className = 'voice-mic';
    micBtn.setAttribute('data-state', 'off');
    micBtn.setAttribute('aria-pressed', 'false');
    micBtn.setAttribute('aria-label', t('voiceMicOn'));
    micBtn.hidden = true;

    var ring = doc.createElement('span');
    ring.className = 'voice-ring';
    ring.setAttribute('aria-hidden', 'true');
    micBtn.appendChild(ring);

    var icWrap = doc.createElement('span');
    icWrap.className = 'voice-ic';
    icWrap.setAttribute('aria-hidden', 'true');
    var onSvg = svgUse('voice-mic');
    onSvg.setAttribute('class', 'voice-ic-on');
    var offSvg = svgUse('voice-mic-off');
    offSvg.setAttribute('class', 'voice-ic-off');
    icWrap.appendChild(onSvg);
    icWrap.appendChild(offSvg);
    micBtn.appendChild(icWrap);

    countEl = doc.createElement('span');
    countEl.id = 'voiceCount';
    countEl.className = 'voice-count';
    countEl.hidden = true;
    micBtn.appendChild(countEl);

    micBtn.addEventListener('click', onMicTap);
    doc.body.appendChild(micBtn);

    dlgEl = doc.createElement('div');
    dlgEl.id = 'voiceDlg';
    dlgEl.setAttribute('role', 'dialog');
    dlgEl.setAttribute('aria-modal', 'true');
    dlgEl.setAttribute('aria-labelledby', 'voiceDlgT');
    dlgEl.hidden = true;

    var sheet = doc.createElement('div');
    sheet.className = 'sheet voice-sheet';

    var sh = doc.createElement('div');
    sh.className = 'sh';
    dlgTitle = doc.createElement('b');
    dlgTitle.id = 'voiceDlgT';
    var closeBtn = doc.createElement('button');
    closeBtn.id = 'voiceDlgX';
    closeBtn.className = 'x';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', t('close'));
    closeBtn.appendChild(svgUse('voice-close'));
    closeBtn.addEventListener('click', closeMuteDlg);
    sh.appendChild(dlgTitle);
    sh.appendChild(closeBtn);
    sheet.appendChild(sh);

    dlgBtn = doc.createElement('button');
    dlgBtn.id = 'voiceMuteBtn';
    dlgBtn.className = 'btn2 voice-mute-btn';
    dlgBtn.type = 'button';
    dlgBtn.addEventListener('click', onMuteToggle);
    sheet.appendChild(dlgBtn);

    dlgEl.appendChild(sheet);
    dlgEl.addEventListener('click', function (e) {
      if (e.target === dlgEl) closeMuteDlg();
    });
    doc.body.appendChild(dlgEl);
  }
  function setVisual(state) {
    if (!micBtn) return;
    micBtn.setAttribute('data-state', state);
    micBtn.setAttribute('aria-pressed', state === 'on' || state === 'connecting' ? 'true' : 'false');
    if (state === 'connecting') micBtn.setAttribute('aria-busy', 'true');
    else micBtn.removeAttribute('aria-busy');
    var lbl = state === 'on' ? t('voiceMicOff') : state === 'connecting' ? t('voiceConnecting') : t('voiceMicOn');
    micBtn.setAttribute('aria-label', lbl);
  }
  function clearErrTimer() {
    if (errTimer) {
      clearTimeout(errTimer);
      errTimer = 0;
    }
  }
  function derivedState() {
    if (callState) {
      if (!callState.on) return 'off';
      if (callState.status === 'connecting' || callState.status === 'reconnecting') return 'connecting';
      return 'on';
    }
    return inCall ? 'on' : 'off';
  }
  function showErrState(err) {
    var code = err && err.code ? String(err.code) : '';
    if (code === 'VOICE_UNSUPPORTED') {
      unsupported = true;
      syncScreen();
      return;
    }
    setVisual('error');
    clearErrTimer();
    errTimer = setTimeout(function () {
      errTimer = 0;
      if (micBtn && micBtn.getAttribute('data-state') === 'error') setVisual(derivedState());
    }, ERR_MS);

    if (code === 'VOICE_DECLINED' || code === 'VOICE_MIC_DENIED') UBM.toast(t('voiceDenied'));
    else if (code === 'VOICE_FULL') UBM.toast(t('voiceFull'));
    else if (code === 'VOICE_GUEST') UBM.toast(t('voiceGuest'));
    else if (code === 'VOICE_DISABLED') UBM.toast(t('voiceDisabled'));
    else UBM.toast(t('voiceFailed'));
  }
  function onMicTap() {
    if (!canShow() || busy) return;
    var c = callApi();
    if (!c) return;
    clearErrTimer();
    var mySeq = ++seq;
    if (inCall || (callState && callState.on)) {
      busy = true;
      setVisual('connecting');
      attempt(function () {
        return typeof c.micOff === 'function' ? c.micOff() : null;
      }).then(function () {
        if (mySeq !== seq) return;
        busy = false;
        inCall = false;
        callState = null;
        setVisual('off');
      }, function (err) {
        if (mySeq !== seq) return;
        busy = false;
        showErrState(err);
      });
      return;
    }
    if (typeof c.micOn !== 'function') return;
    busy = true;
    setVisual('connecting');
    attempt(function () {
      return c.micOn({ channel: CHANNEL, scope: SCOPE });
    }).then(function () {
      if (mySeq !== seq) return;
      busy = false;
      if (!canShow()) {
        inCall = true;
        leaveVoice();
        return;
      }
      inCall = true;
      callState = { on: true, status: 'connected', micOn: true };
      setVisual('on');
    }, function (err) {
      if (mySeq !== seq) return;
      busy = false;
      inCall = false;
      callState = null;
      showErrState(err);
    });
  }
  function leaveVoice() {
    clearErrTimer();
    var active = inCall || busy || !!(callState && callState.on);
    seq++;
    inCall = false;
    busy = false;
    callState = null;
    setVisual('off');
    if (!active) return;
    var c = callApi();
    if (c && typeof c.micOff === 'function') {
      attempt(function () { return c.micOff(); }).catch(noop);
    }
  }
  function updateCount(n) {
    if (!countEl) return;
    var val = typeof n === 'number' && isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    if (val > 0 && canShow()) {
      countEl.textContent = String(val);
      countEl.hidden = false;
    } else {
      countEl.textContent = '';
      countEl.hidden = true;
    }
  }
  function subscribeCount() {
    if (countActive) return;
    var c = callApi();
    if (!c || typeof c.onCount !== 'function') return;
    countActive = true;
    try {
      var unsub = c.onCount({ channel: CHANNEL, scope: SCOPE }, function (n) {
        if (countActive) updateCount(n);
      }, function () {
        if (countEl) {
          countEl.textContent = '';
          countEl.hidden = true;
        }
      });
      offCount = typeof unsub === 'function' ? unsub : null;
    } catch (e) {
      countActive = false;
      offCount = null;
    }
  }
  function unsubscribeCount() {
    if (!countActive) return;
    countActive = false;
    if (typeof offCount === 'function') {
      try { offCount(); } catch (e) {}
    }
    offCount = null;
    if (countEl) {
      countEl.textContent = '';
      countEl.hidden = true;
    }
  }
  function setEq(el, on) {
    var eq = null;
    var ch = el.children;
    for (var i = 0; i < ch.length; i++) {
      if (ch[i].classList && ch[i].classList.contains('voice-eq')) {
        eq = ch[i];
        break;
      }
    }
    if (on) {
      if (!eq) {
        eq = doc.createElement('span');
        eq.className = 'voice-eq';
        eq.setAttribute('aria-hidden', 'true');
        for (var k = 0; k < 3; k++) eq.appendChild(doc.createElement('i'));
        el.appendChild(eq);
      }
    } else if (eq) {
      el.removeChild(eq);
    }
  }
  function setMutedBadge(el, on) {
    var badge = null;
    var ch = el.children;
    for (var i = 0; i < ch.length; i++) {
      if (ch[i].classList && ch[i].classList.contains('voice-muted-badge')) {
        badge = ch[i];
        break;
      }
    }
    if (on) {
      if (!badge) {
        badge = doc.createElement('span');
        badge.className = 'voice-muted-badge';
        badge.setAttribute('aria-hidden', 'true');
        badge.appendChild(svgUse('voice-mic-off'));
        el.appendChild(badge);
      }
    } else if (badge) {
      el.removeChild(badge);
    }
  }
  function applyIndicators() {
    var show = canShow();
    var sels = ['#hallList .pl[data-pid]', '#strip .pc[data-pid]', '#resList .pl[data-pid]'];
    for (var s = 0; s < sels.length; s++) {
      var list = doc.querySelectorAll(sels[s]);
      for (var i = 0; i < list.length; i++) {
        var row = list[i];
        var pid = row.getAttribute('data-pid') || '';
        var isTalk = show && !!talking[pid];
        var isMuted = show && !!mutedPeers[pid];
        row.classList.toggle('voice-talking', isTalk);
        setEq(row, isTalk);
        row.classList.toggle('voice-muted', isMuted);
        setMutedBadge(row, isMuted);
      }
    }
  }
  function clearSpeaking() {
    talking = {};
    applyIndicators();
  }
  function ensureWired() {
    if (wiredCall) return;
    var c = callApi();
    if (!c) return;
    wiredCall = true;
    if (typeof c.onSpeaking === 'function') {
      try {
        c.onSpeaking(function (ids) {
          var next = {};
          if (Array.isArray(ids)) {
            for (var i = 0; i < ids.length; i++) {
              if (ids[i] != null) next[String(ids[i])] = true;
            }
          }
          talking = next;
          applyIndicators();
        });
      } catch (e) {}
    }
    if (typeof c.onChange === 'function') {
      try {
        c.onChange(function (st) {
          callState = st && typeof st === 'object' ? st : null;
          inCall = !!(callState && callState.on);
          if (inCall && !canShow()) {
            leaveVoice();
            return;
          }
          if (!busy) setVisual(derivedState());
        });
      } catch (e) {}
    }
  }
  function extractName(row) {
    var nm = row.querySelector('.nm');
    if (nm && nm.firstChild && nm.firstChild.nodeType === 3) {
      var txt = nm.firstChild.textContent.trim();
      if (txt) return txt;
    }
    return t('voicePeer');
  }
  function renderMuteDlg() {
    if (!dlgEl || !targetPid) return;
    dlgTitle.textContent = targetName || t('voicePeer');
    var isMuted = !!mutedPeers[targetPid];
    dlgBtn.textContent = isMuted ? t('voiceUnmute') : t('voiceMute');
    dlgBtn.classList.toggle('on', isMuted);
    var closeBtn = $('voiceDlgX');
    if (closeBtn) closeBtn.setAttribute('aria-label', t('close'));
  }
  function openMuteDlg(pid, name) {
    var c = callApi();
    if (!c || typeof c.mutePeer !== 'function' || !canShow()) return;
    buildUI();
    targetPid = pid;
    targetName = name || t('voicePeer');
    renderMuteDlg();
    dlgEl.hidden = false;
  }
  function closeMuteDlg() {
    targetPid = '';
    targetName = '';
    if (dlgEl) dlgEl.hidden = true;
  }
  function onMuteToggle() {
    var pid = targetPid;
    var name = targetName;
    if (!pid) return;
    var c = callApi();
    if (!c || typeof c.mutePeer !== 'function') {
      closeMuteDlg();
      return;
    }
    var nextMute = !mutedPeers[pid];
    attempt(function () {
      return c.mutePeer(pid, nextMute);
    }).then(function () {
      mutedPeers[pid] = nextMute;
      applyIndicators();
      UBM.toast((nextMute ? t('voiceMutedToast') : t('voiceUnmutedToast')).replace('%s', name));
      closeMuteDlg();
    }, function () {
      UBM.toast(t('voiceFailed'));
      closeMuteDlg();
    });
  }
  function cancelPress() {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = 0;
    }
    pressStart = null;
  }
  function bindDom() {
    if (wiredDom) return;
    var hallList = $('hallList');
    if (!hallList) return;
    wiredDom = true;

    hallList.addEventListener('pointerdown', function (e) {
      cancelPress();
      if (!canShow()) return;
      var st = typeof UBM.state === 'function' ? UBM.state() : null;
      if (!st || st.screen !== 'hall') return;
      var c = callApi();
      if (!c || typeof c.mutePeer !== 'function') return;
      if (e.button && e.button !== 0) return;
      var row = e.target && e.target.closest ? e.target.closest('.pl[data-pid]') : null;
      if (!row) return;
      var pid = row.getAttribute('data-pid');
      var myId = typeof UBM.userId === 'function' ? UBM.userId() : null;
      if (!pid || pid === myId || (!myId && row.querySelector('.tag.dim'))) return;
      var name = extractName(row);
      pressStart = { x: e.clientX || 0, y: e.clientY || 0 };
      pressTimer = setTimeout(function () {
        pressTimer = 0;
        pressStart = null;
        openMuteDlg(pid, name);
      }, PRESS_MS);
    });
    hallList.addEventListener('pointermove', function (e) {
      if (!pressTimer || !pressStart) return;
      var dx = (e.clientX || 0) - pressStart.x;
      var dy = (e.clientY || 0) - pressStart.y;
      if (dx * dx + dy * dy > MOVE_PX * MOVE_PX) cancelPress();
    });
    hallList.addEventListener('pointerup', cancelPress);
    hallList.addEventListener('pointercancel', cancelPress);

    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMuteDlg();
    });

    if (typeof root.MutationObserver === 'function') {
      ['hallList', 'strip', 'resList'].forEach(function (id) {
        var box = $(id);
        if (!box) return;
        var mo = new root.MutationObserver(function () {
          if (canShow()) applyIndicators();
        });
        mo.observe(box, { childList: true });
        observers.push(mo);
      });
    }
  }
  function syncScreen() {
    bindDom();
    if (canShow()) {
      buildUI();
      ensureWired();
      subscribeCount();
      if (micBtn) {
        micBtn.hidden = false;
        if (!busy && micBtn.getAttribute('data-state') !== 'error') setVisual(derivedState());
      }
      if (doc.body) doc.body.classList.add('voice-shown');
      if (dlgEl && !dlgEl.hidden) {
        var st = typeof UBM.state === 'function' ? UBM.state() : null;
        if (!st || st.screen !== 'hall') closeMuteDlg();
      }
      applyIndicators();
    } else {
      cancelPress();
      unsubscribeCount();
      closeMuteDlg();
      clearSpeaking();
      if (micBtn) micBtn.hidden = true;
      if (doc.body) doc.body.classList.remove('voice-shown');
      leaveVoice();
    }
  }

  UBM.on('screen', syncScreen);
  root.addEventListener('pagehide', leaveVoice);

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', syncScreen);
  } else {
    syncScreen();
  }
})(this);
