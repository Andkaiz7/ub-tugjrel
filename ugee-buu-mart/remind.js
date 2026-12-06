(function (root) {
  'use strict';

  var KEY_LOCAL = 'ubm:remind:v1';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var BELL_PATH = 'M12 22a2.2 2.2 0 0 0 2.15-1.75h-4.3A2.2 2.2 0 0 0 12 22zm6-6v-5a6 6 0 0 0-4.5-5.8V4.5a1.5 1.5 0 0 0-3 0v.7A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2z';
  var REQUEST_TIMEOUT_MS = 10000;
  var TOKEN_WAIT_MS = 350;

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function buildUrl(apiUrl, serviceId) {
    var base = typeof apiUrl === 'string' ? apiUrl.trim().replace(/\/+$/, '') : '';
    var sid = typeof serviceId === 'string' ? serviceId.trim() : '';
    if (!base || !sid) return '';
    return base + '/services/' + encodeURIComponent(sid) + '/reminders/daily';
  }

  function cleanLocal(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { rounds: 0, dismissed: false };
    }
    var r = typeof raw.rounds === 'number' && isFinite(raw.rounds) && raw.rounds > 0 ? Math.floor(raw.rounds) : 0;
    return {
      rounds: Math.min(1000000, r),
      dismissed: raw.dismissed === true
    };
  }

  function cleanSub(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var sch = raw.schedule && typeof raw.schedule === 'object' ? raw.schedule : null;
    var hourUtc = sch && typeof sch.hour_utc === 'number' && isFinite(sch.hour_utc) ? Math.floor(sch.hour_utc) : null;
    var minUtc = sch && typeof sch.minute_utc === 'number' && isFinite(sch.minute_utc) ? Math.floor(sch.minute_utc) : null;
    return {
      enabled: raw.enabled === true,
      decided: raw.decided === true,
      configured: raw.configured !== false,
      permissionGranted: raw.permission_granted !== false,
      muted: raw.muted === true,
      nextRunAt: typeof raw.next_run_at === 'string' ? raw.next_run_at.trim() : '',
      locale: typeof raw.locale === 'string' ? raw.locale.trim() : '',
      schedule: hourUtc !== null && minUtc !== null ? { hourUtc: hourUtc, minuteUtc: minUtc } : null
    };
  }

  function parseApiError(status, body) {
    var detail = body && typeof body === 'object' ? body.detail : null;
    var code = '';
    if (detail && typeof detail === 'object' && typeof detail.code === 'string') {
      code = detail.code.trim().toUpperCase();
    } else if (body && typeof body === 'object' && typeof body.code === 'string') {
      code = body.code.trim().toUpperCase();
    } else if (typeof detail === 'string') {
      code = detail.trim().toUpperCase();
    }
    if (status === 401 || code === 'NOT_AUTHENTICATED') return 'auth';
    if (code === 'NOT_CONFIGURED' || status === 404 || code === 'NOT_FOUND') return 'not_configured';
    if (code === 'PERMISSION_REQUIRED') return 'permission_required';
    if (status === 409 || code === 'CONFLICT') return 'conflict';
    if (status === 503 || code === 'UNAVAILABLE') return 'unavailable';
    if (status === 422 || code === 'INVALID_INPUT') return 'invalid';
    if (status === 403) return 'permission_required';
    return 'error';
  }

  function formatNextRun(isoStr, tzOffsetMinutes) {
    if (typeof isoStr !== 'string' || !isoStr.trim()) return '';
    var dt = new Date(isoStr.trim());
    var ms = dt.getTime();
    if (!isFinite(ms)) return '';
    if (typeof tzOffsetMinutes === 'number' && isFinite(tzOffsetMinutes)) {
      var shifted = new Date(ms + tzOffsetMinutes * 60000);
      return shifted.getUTCFullYear() + '-' + pad2(shifted.getUTCMonth() + 1) + '-' + pad2(shifted.getUTCDate()) +
        ' ' + pad2(shifted.getUTCHours()) + ':' + pad2(shifted.getUTCMinutes());
    }
    return dt.getFullYear() + '-' + pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate()) +
      ' ' + pad2(dt.getHours()) + ':' + pad2(dt.getMinutes());
  }

  function isGuestId(uid) {
    return typeof uid === 'string' && /^guest_/.test(uid);
  }

  function shouldShowPrompt(opts) {
    if (!opts || !opts.available || opts.guest) return false;
    if (!(opts.rounds >= 2) || opts.dismissed) return false;
    var sub = opts.sub;
    if (!sub || !sub.configured || sub.enabled) return false;
    return sub.decided === false;
  }

  var RemindCore = {
    buildUrl: buildUrl,
    cleanLocal: cleanLocal,
    cleanSub: cleanSub,
    parseApiError: parseApiError,
    formatNextRun: formatNextRun,
    isGuestId: isGuestId,
    shouldShowPrompt: shouldShowPrompt
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RemindCore;
    return;
  }

  var UBM = root.UBM;
  if (!UBM) return;

  var doc = root.document;

  UBM.addStrings({
    mn: {
      remindMode: 'Сануулга',
      remindTitle: 'Өдөр бүр сануулах',
      remindExplain: 'Орой 19:00 цагт streak-ээ бүү мартаарай гэж нэг удаа сануулна',
      remindSwitchLbl: 'Өдрийн сануулга',
      remindOn: 'Асаалттай',
      remindOff: 'Унтраалттай',
      remindNext: 'Дараагийн сануулга: %s',
      remindLoading: 'Төлөв шалгаж байна…',
      remindNotConfigured: 'Энэ үйлчилгээнд өдрийн сануулга тохируулаагүй байна',
      remindPermReason: 'Өдөр бүр орой 19:00 цагт streak сануулга илгээнэ',
      remindPermDenied: 'Мэдэгдлийн зөвшөөрөл олгоогүй тул сануулга асаах боломжгүй',
      remindPermRevoked: 'Мэдэгдлийн зөвшөөрөл хаалттай байна. Тохиргооноос зөвшөөрнө үү',
      remindMuted: 'Энэ аппын мэдэгдэл дуугүй болгосон байна',
      remindEnabledToast: 'Өдрийн сануулга аслаа',
      remindDisabledToast: 'Өдрийн сануулга унтарлаа',
      remindErrAuth: 'Usion-д нэвтэрч байж сануулга тохируулна',
      remindErrPerm: 'Мэдэгдлийн зөвшөөрөл шаардлагатай',
      remindErrConflict: 'Тохиргоо давхацлаа, дахин оролдоно уу',
      remindErrUnavailable: 'Сануулгын үйлчилгээ түр ажиллахгүй байна',
      remindErrGeneric: 'Сануулгын төлөв шинэчлэхэд алдаа гарлаа',
      remindRetry: 'Дахин оролдох',
      remindCardTitle: '🔔 Streak-ээ хадгалахад туслах уу?',
      remindCardDesc: 'Өдөр бүр орой сануулна',
      remindCardEnable: 'Асаах',
      remindCardLater: 'Дараа'
    },
    en: {
      remindMode: 'Reminder',
      remindTitle: 'Daily reminder',
      remindExplain: 'Sends one reminder every evening at 19:00 so you don\'t lose your streak',
      remindSwitchLbl: 'Daily reminder',
      remindOn: 'On',
      remindOff: 'Off',
      remindNext: 'Next reminder: %s',
      remindLoading: 'Checking status…',
      remindNotConfigured: 'Daily reminders are not configured for this service',
      remindPermReason: 'Send a daily evening reminder at 19:00 to keep your streak',
      remindPermDenied: 'Notification permission was not granted, so reminders stay off',
      remindPermRevoked: 'Notification permission is disabled in Usion settings',
      remindMuted: 'Notifications are muted for this app',
      remindEnabledToast: 'Daily reminder turned on',
      remindDisabledToast: 'Daily reminder turned off',
      remindErrAuth: 'Sign in to Usion to manage reminders',
      remindErrPerm: 'Notification permission is required',
      remindErrConflict: 'Setting changed concurrently, please try again',
      remindErrUnavailable: 'Reminder service is temporarily unavailable',
      remindErrGeneric: 'Could not update reminder status',
      remindRetry: 'Retry',
      remindCardTitle: '🔔 Keep your streak alive?',
      remindCardDesc: 'Get a daily evening reminder',
      remindCardEnable: 'Turn on',
      remindCardLater: 'Later'
    }
  });

  var localState = { rounds: 0, dismissed: false };
  var localUser = undefined;
  var localSeq = 0;
  var localPromise = null;
  var countedIds = {};

  var subState = null;
  var sheetStatus = 'idle';
  var sheetErrorKind = '';
  var sheetNote = '';
  var busyPut = false;
  var apiSeq = 0;
  var endSeq = 0;
  var lastUser = undefined;

  var dlgOpen = false;
  var dlg = null;
  var titleEl = null;
  var closeBtn = null;
  var explainEl = null;
  var stateBox = null;
  var stateTextEl = null;
  var retryBtn = null;
  var toggleCard = null;
  var switchLblEl = null;
  var switchStateEl = null;
  var switchBtn = null;
  var nextEl = null;
  var warnEl = null;
  var noteEl = null;
  var cardEl = null;

  function $(id) {
    return doc.getElementById(id);
  }

  function t(k) {
    return UBM.t(k);
  }

  function el(tag, cls, txt) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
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
    if (!doc.body || $('remindSprite')) return;
    var svg = doc.createElementNS(SVG_NS, 'svg');
    svg.id = 'remindSprite';
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    var sym = doc.createElementNS(SVG_NS, 'symbol');
    var path = doc.createElementNS(SVG_NS, 'path');
    sym.setAttribute('id', 'remind-bell');
    sym.setAttribute('viewBox', '0 0 24 24');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', BELL_PATH);
    sym.appendChild(path);
    svg.appendChild(sym);
    doc.body.appendChild(svg);
  }

  function getConfig() {
    try {
      var u = root.Usion;
      var cfg = u && u.config;
      var apiUrl = cfg && typeof cfg.apiUrl === 'string' ? cfg.apiUrl.trim() : '';
      var serviceId = cfg && typeof cfg.serviceId === 'string' ? cfg.serviceId.trim() : '';
      var url = buildUrl(apiUrl, serviceId);
      if (!url) return null;
      if (!u.user || typeof u.user.getToken !== 'function') return null;
      if (typeof root.fetch !== 'function') return null;
      return { apiUrl: apiUrl, serviceId: serviceId, url: url };
    } catch (e) {
      return null;
    }
  }

  function isAvailable() {
    return !!getConfig();
  }

  function readToken() {
    try {
      var u = root.Usion;
      if (!u || !u.user || typeof u.user.getToken !== 'function') return '';
      var tok = u.user.getToken();
      return typeof tok === 'string' ? tok.trim() : '';
    } catch (e) {
      return '';
    }
  }

  function delay(ms) {
    return new Promise(function (resolve) {
      root.setTimeout(resolve, ms);
    });
  }

  function errorMessage(kind) {
    if (kind === 'auth') return t('remindErrAuth');
    if (kind === 'not_configured') return t('remindNotConfigured');
    if (kind === 'permission_required') return t('remindErrPerm');
    if (kind === 'conflict') return t('remindErrConflict');
    if (kind === 'unavailable') return t('remindErrUnavailable');
    return t('remindErrGeneric');
  }

  var serverReady = false;
  var probedKey = '';

  function noteServer(res) {
    if (res && !res.stale) {
      var ready = !!(res.ok && res.sub && res.sub.configured);
      var known = res.ok || res.kind === 'not_configured';
      if (known && ready !== serverReady) {
        serverReady = ready;
        syncModeButtons();
      }
    }
    return res;
  }

  function probeServer() {
    var key = 'u:' + (UBM.userId() || '');
    if (!isAvailable() || probedKey === key) return;
    probedKey = key;
    apiFetch('GET');
  }

  function apiFetch(method, bodyObj) {
    return apiFetchRaw(method, bodyObj).then(noteServer);
  }

  function apiFetchRaw(method, bodyObj) {
    var cfg = getConfig();
    if (!cfg) return Promise.resolve({ ok: false, kind: 'unavailable', stale: false });
    var reqUid = UBM.userId();
    var seq = ++apiSeq;

    function isStale() {
      return UBM.userId() !== reqUid || seq !== apiSeq;
    }

    function sendOnce(tok) {
      var ac = typeof root.AbortController === 'function' ? new root.AbortController() : null;
      var timer = root.setTimeout(function () {
        if (ac) try { ac.abort(); } catch (e) {}
      }, REQUEST_TIMEOUT_MS);
      var headers = { Authorization: 'Bearer ' + tok };
      var opts = { method: method, headers: headers };
      if (ac) opts.signal = ac.signal;
      if (bodyObj !== undefined) {
        headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(bodyObj);
      }
      return root.fetch(cfg.url, opts).then(function (res) {
        root.clearTimeout(timer);
        return res.json().then(function (data) {
          return { status: res.status, ok: res.ok, data: data };
        }, function () {
          return { status: res.status, ok: res.ok, data: null };
        });
      }, function () {
        root.clearTimeout(timer);
        return { status: 0, ok: false, data: null, network: true };
      });
    }

    function resolveToken() {
      var tok = readToken();
      if (tok) return Promise.resolve(tok);
      return delay(TOKEN_WAIT_MS).then(function () {
        return readToken();
      });
    }

    return resolveToken().then(function (tok) {
      if (isStale()) return { stale: true };
      if (!tok) return { ok: false, status: 401, kind: 'auth', stale: false };
      return sendOnce(tok).then(function (res) {
        if (isStale()) return { stale: true };
        if (res.status === 401) {
          return delay(300).then(function () {
            if (isStale()) return { stale: true };
            var freshTok = readToken();
            if (freshTok && freshTok !== tok) {
              return sendOnce(freshTok);
            }
            return res;
          });
        }
        return res;
      });
    }).then(function (res) {
      if (!res || res.stale || isStale()) return { stale: true };
      if (res.ok) {
        var sub = cleanSub(res.data);
        if (!sub) return { ok: false, kind: 'error', stale: false };
        return { ok: true, sub: sub, stale: false };
      }
      return {
        ok: false,
        status: res.status || 0,
        kind: parseApiError(res.status || 0, res.data),
        stale: false
      };
    }, function () {
      return { ok: false, kind: 'error', stale: false };
    });
  }

  function requestNotifPermission() {
    var u = null;
    try { u = root.Usion; } catch (e) { u = null; }
    var p = u && u.permissions;
    if (!p || typeof p.request !== 'function') {
      return Promise.resolve({ granted: false });
    }
    try {
      return Promise.resolve(p.request(['notifications'], { reason: t('remindPermReason') }))
        .then(function (res) {
          return { granted: !!(res && res.granted === true) };
        }, function () {
          return { granted: false };
        });
    } catch (e) {
      return Promise.resolve({ granted: false });
    }
  }

  function ensureLocal() {
    var uid = UBM.userId();
    if (localPromise && localUser === uid) return localPromise;
    localUser = uid;
    var seq = ++localSeq;
    localState = { rounds: 0, dismissed: false };
    localPromise = UBM.store.get(KEY_LOCAL, 1500).then(function (raw) {
      if (seq !== localSeq || UBM.userId() !== uid) return localState;
      localState = cleanLocal(raw);
      return localState;
    }, function () {
      return localState;
    });
    return localPromise;
  }

  function saveLocal() {
    UBM.store.set(KEY_LOCAL, {
      rounds: localState.rounds,
      dismissed: !!localState.dismissed
    });
  }

  function recordRound(roundId) {
    if (roundId && countedIds[roundId]) return ensureLocal();
    if (roundId) countedIds[roundId] = true;
    var uid = UBM.userId();
    return ensureLocal().then(function () {
      if (UBM.userId() !== uid) return localState;
      localState.rounds = Math.min(1000000, localState.rounds + 1);
      saveLocal();
      return localState;
    });
  }

  function syncModeButtons() {
    var hide = !isAvailable() || !serverReady;
    var btns = doc.querySelectorAll('[data-mode="remind"]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].hidden = hide;
    }
  }

  function observeModes() {
    if (typeof root.MutationObserver !== 'function') return;
    ['pkModes', 'endModes'].forEach(function (id) {
      var box = $(id);
      if (!box) return;
      var mo = new root.MutationObserver(function () {
        syncModeButtons();
      });
      mo.observe(box, { childList: true });
    });
  }

  function renderSheet() {
    if (!dlg) return;
    titleEl.textContent = t('remindTitle');
    closeBtn.setAttribute('aria-label', t('close'));
    explainEl.textContent = t('remindExplain');
    switchLblEl.textContent = t('remindSwitchLbl');
    retryBtn.textContent = t('remindRetry');

    if (sheetStatus === 'loading') {
      stateBox.hidden = false;
      stateBox.className = 'remind-state is-loading';
      stateTextEl.textContent = t('remindLoading');
      retryBtn.hidden = true;
      toggleCard.hidden = true;
      noteEl.textContent = '';
      return;
    }

    if (sheetStatus === 'not_configured') {
      stateBox.hidden = false;
      stateBox.className = 'remind-state is-unconfigured';
      stateTextEl.textContent = t('remindNotConfigured');
      retryBtn.hidden = true;
      toggleCard.hidden = true;
      noteEl.textContent = '';
      return;
    }

    if (sheetStatus === 'error') {
      stateBox.hidden = false;
      stateBox.className = 'remind-state is-error';
      stateTextEl.textContent = errorMessage(sheetErrorKind);
      retryBtn.hidden = sheetErrorKind === 'auth';
      toggleCard.hidden = true;
      noteEl.textContent = '';
      return;
    }

    stateBox.hidden = true;
    toggleCard.hidden = false;
    var on = !!(subState && subState.enabled);
    switchBtn.setAttribute('aria-checked', String(on));
    switchBtn.className = 'remind-switch' + (on ? ' is-on' : '') + (busyPut ? ' busy' : '');
    switchBtn.disabled = busyPut;
    switchBtn.setAttribute('aria-label', t('remindSwitchLbl') + ': ' + (on ? t('remindOn') : t('remindOff')));
    switchStateEl.textContent = on ? t('remindOn') : t('remindOff');
    switchStateEl.className = 'remind-state-pill' + (on ? ' is-on' : '');

    var nextStr = on && subState && subState.nextRunAt ? formatNextRun(subState.nextRunAt) : '';
    nextEl.hidden = !nextStr;
    nextEl.textContent = nextStr ? t('remindNext').replace('%s', nextStr) : '';

    var warnMsg = '';
    if (on && subState) {
      if (!subState.permissionGranted) warnMsg = t('remindPermRevoked');
      else if (subState.muted) warnMsg = t('remindMuted');
    }
    warnEl.hidden = !warnMsg;
    warnEl.textContent = warnMsg;

    noteEl.textContent = sheetNote || '';
  }

  function ensureDialog() {
    if (dlg) return;
    dlg = el('div', '');
    dlg.id = 'remindDlg';
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'remindT');
    dlg.hidden = true;

    var sheet = el('div', 'sheet');
    var sh = el('div', 'sh');
    titleEl = el('b', '');
    titleEl.id = 'remindT';

    closeBtn = el('button', 'x');
    closeBtn.id = 'remindX';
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
    closeBtn.addEventListener('click', closeSheet);

    sh.appendChild(titleEl);
    sh.appendChild(closeBtn);

    var body = el('div', 'remind-body');

    var hero = el('div', 'remind-hero');
    var badge = el('span', 'remind-badge');
    badge.setAttribute('aria-hidden', 'true');
    badge.appendChild(svgIcon('remind-bell'));
    explainEl = el('p', 'remind-explain');
    hero.appendChild(badge);
    hero.appendChild(explainEl);

    stateBox = el('div', 'remind-state');
    stateBox.id = 'remindState';
    stateTextEl = el('p', 'remind-state-tx');
    stateTextEl.id = 'remindStateTx';
    retryBtn = el('button', 'btn2 remind-retry');
    retryBtn.id = 'remindRetry';
    retryBtn.type = 'button';
    retryBtn.addEventListener('click', function () {
      loadSheetStatus();
    });
    stateBox.appendChild(stateTextEl);
    stateBox.appendChild(retryBtn);

    toggleCard = el('div', 'remind-card');
    toggleCard.id = 'remindToggleCard';
    var row = el('div', 'remind-row');
    var txWrap = el('div', 'remind-row-tx');
    switchLblEl = el('span', 'remind-row-lbl');
    switchStateEl = el('span', 'remind-state-pill');
    switchStateEl.id = 'remindSwitchState';
    txWrap.appendChild(switchLblEl);
    txWrap.appendChild(switchStateEl);

    switchBtn = el('button', 'remind-switch');
    switchBtn.id = 'remindToggle';
    switchBtn.type = 'button';
    switchBtn.setAttribute('role', 'switch');
    switchBtn.setAttribute('aria-checked', 'false');
    var track = el('span', 'remind-track');
    track.setAttribute('aria-hidden', 'true');
    track.appendChild(el('span', 'remind-thumb'));
    switchBtn.appendChild(track);
    switchBtn.addEventListener('click', onSwitchClick);

    row.appendChild(txWrap);
    row.appendChild(switchBtn);

    nextEl = el('p', 'remind-next');
    nextEl.id = 'remindNext';
    nextEl.hidden = true;

    warnEl = el('p', 'remind-warn');
    warnEl.id = 'remindWarn';
    warnEl.hidden = true;

    toggleCard.appendChild(row);
    toggleCard.appendChild(nextEl);
    toggleCard.appendChild(warnEl);

    noteEl = el('p', 'note');
    noteEl.id = 'remindNote';
    noteEl.setAttribute('role', 'status');

    body.appendChild(hero);
    body.appendChild(stateBox);
    body.appendChild(toggleCard);
    body.appendChild(noteEl);

    sheet.appendChild(sh);
    sheet.appendChild(body);
    dlg.appendChild(sheet);

    dlg.addEventListener('click', function (e) {
      if (e.target === dlg) closeSheet();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && dlgOpen) closeSheet();
    });
    doc.body.appendChild(dlg);
  }

  function loadSheetStatus() {
    if (!isAvailable()) {
      sheetStatus = 'not_configured';
      sheetErrorKind = 'not_configured';
      sheetNote = '';
      renderSheet();
      return;
    }
    if (isGuestId(UBM.userId())) {
      sheetStatus = 'error';
      sheetErrorKind = 'auth';
      sheetNote = '';
      renderSheet();
      return;
    }
    sheetStatus = 'loading';
    sheetErrorKind = '';
    sheetNote = '';
    renderSheet();

    apiFetch('GET').then(function (res) {
      if (!res || res.stale) return;
      if (res.ok) {
        subState = res.sub;
        if (!subState.configured) {
          sheetStatus = 'not_configured';
          sheetErrorKind = 'not_configured';
        } else {
          sheetStatus = 'ready';
          sheetErrorKind = '';
          if (subState.decided) {
            ensureLocal().then(function () {
              if (!localState.dismissed) {
                localState.dismissed = true;
                saveLocal();
              }
            });
          }
        }
      } else if (res.kind === 'not_configured') {
        sheetStatus = 'not_configured';
        sheetErrorKind = 'not_configured';
      } else {
        sheetStatus = 'error';
        sheetErrorKind = res.kind || 'error';
      }
      renderSheet();
    });
  }

  function putSubscription(enabled) {
    return apiFetch('PUT', {
      enabled: !!enabled,
      locale: UBM.lang() === 'en' ? 'en' : 'mn'
    });
  }

  function enableWithPermission() {
    var reqUid = UBM.userId();
    return requestNotifPermission().then(function (perm) {
      if (UBM.userId() !== reqUid) return { stale: true };
      if (!perm || !perm.granted) {
        return { ok: false, denied: true };
      }
      return putSubscription(true);
    });
  }

  function onSwitchClick() {
    if (busyPut || sheetStatus !== 'ready') return;
    var want = !(subState && subState.enabled);
    sheetNote = '';
    busyPut = true;
    renderSheet();

    var work = want ? enableWithPermission() : putSubscription(false);
    work.then(function (res) {
      busyPut = false;
      if (!res || res.stale) {
        renderSheet();
        return;
      }
      if (res.denied) {
        sheetNote = t('remindPermDenied');
        UBM.toast(t('remindPermDenied'));
        renderSheet();
        return;
      }
      if (res.ok) {
        subState = res.sub;
        if (!subState.configured) {
          sheetStatus = 'not_configured';
          sheetErrorKind = 'not_configured';
        } else {
          sheetStatus = 'ready';
          ensureLocal().then(function () {
            if (!localState.dismissed) {
              localState.dismissed = true;
              saveLocal();
            }
          });
          removePromptCard();
          UBM.toast(subState.enabled ? t('remindEnabledToast') : t('remindDisabledToast'));
        }
        renderSheet();
        return;
      }
      if (res.kind === 'not_configured') {
        sheetStatus = 'not_configured';
        sheetErrorKind = 'not_configured';
        renderSheet();
        return;
      }
      sheetNote = errorMessage(res.kind);
      UBM.toast(sheetNote);
      renderSheet();
    });
  }

  function openSheet() {
    if (!isAvailable()) {
      syncModeButtons();
      return;
    }
    injectSprite();
    ensureDialog();
    dlgOpen = true;
    busyPut = false;
    sheetNote = '';
    dlg.hidden = false;
    loadSheetStatus();
  }

  function closeSheet() {
    if (!dlgOpen || !dlg) return;
    dlgOpen = false;
    dlg.hidden = true;
  }

  function removePromptCard() {
    if (cardEl && cardEl.parentNode) {
      cardEl.parentNode.removeChild(cardEl);
    }
    cardEl = null;
  }

  function renderPromptCard() {
    removePromptCard();
    var endIn = doc.querySelector('#end .endIn');
    if (!endIn) return;
    var board = endIn.querySelector('.board');

    var card = el('div', 'remind-prompt');
    card.id = 'remindCard';

    var body = el('div', 'remind-prompt-copy');
    body.appendChild(el('div', 'remind-prompt-title', t('remindCardTitle')));
    body.appendChild(el('div', 'remind-prompt-desc', t('remindCardDesc')));

    var acts = el('div', 'remind-prompt-acts');
    var onBtn = el('button', 'btn2 remind-prompt-on', t('remindCardEnable'));
    onBtn.id = 'remindCardOn';
    onBtn.type = 'button';

    var laterBtn = el('button', 'btn2 remind-prompt-later', t('remindCardLater'));
    laterBtn.id = 'remindCardLater';
    laterBtn.type = 'button';

    function setCardBusy(busy) {
      onBtn.disabled = busy;
      laterBtn.disabled = busy;
      onBtn.classList.toggle('busy', busy);
    }

    onBtn.addEventListener('click', function () {
      if (onBtn.disabled) return;
      setCardBusy(true);
      var reqUid = UBM.userId();
      enableWithPermission().then(function (res) {
        if (UBM.userId() !== reqUid) return;
        if (res && res.stale) return;
        if (res && res.denied) {
          setCardBusy(false);
          UBM.toast(t('remindPermDenied'));
          return;
        }
        if (res && res.ok) {
          subState = res.sub;
          localState.dismissed = true;
          saveLocal();
          removePromptCard();
          UBM.toast(t('remindEnabledToast'));
          return;
        }
        setCardBusy(false);
        UBM.toast(errorMessage(res && res.kind));
      });
    });

    laterBtn.addEventListener('click', function () {
      if (laterBtn.disabled) return;
      onBtn.disabled = true;
      laterBtn.disabled = true;
      localState.dismissed = true;
      saveLocal();
      var reqUid = UBM.userId();
      putSubscription(false).then(function (res) {
        if (UBM.userId() !== reqUid) return;
        if (res && res.ok) subState = res.sub;
        removePromptCard();
      }, function () {
        removePromptCard();
      });
    });

    acts.appendChild(onBtn);
    acts.appendChild(laterBtn);
    card.appendChild(body);
    card.appendChild(acts);

    if (board) endIn.insertBefore(card, board);
    else endIn.appendChild(card);
    cardEl = card;
  }

  function evaluateEndPrompt(seq) {
    if (!isAvailable() || isGuestId(UBM.userId())) return;
    var reqUid = UBM.userId();
    ensureLocal().then(function (loc) {
      if (seq !== endSeq || UBM.userId() !== reqUid) return;
      if (UBM.state().screen !== 'end') return;
      if (!loc || loc.rounds < 2 || loc.dismissed) return;

      apiFetch('GET').then(function (res) {
        if (!res || res.stale || seq !== endSeq || UBM.userId() !== reqUid) return;
        if (UBM.state().screen !== 'end') return;
        if (!res.ok) return;
        subState = res.sub;
        if (subState.decided) {
          if (!localState.dismissed) {
            localState.dismissed = true;
            saveLocal();
          }
          return;
        }
        if (shouldShowPrompt({
          available: isAvailable(),
          guest: isGuestId(reqUid),
          rounds: localState.rounds,
          dismissed: localState.dismissed,
          sub: subState
        })) {
          renderPromptCard();
        }
      });
    });
  }

  function handleUserChange() {
    var uid = UBM.userId();
    if (uid === lastUser) return;
    lastUser = uid;
    apiSeq++;
    endSeq++;
    subState = null;
    sheetStatus = 'idle';
    sheetErrorKind = '';
    sheetNote = '';
    busyPut = false;
    removePromptCard();
    ensureLocal();
  }

  function init() {
    injectSprite();

    UBM.addMode({
      id: 'remind',
      labelKey: 'remindMode',
      ic: 'remind-bell',
      run: openSheet
    });

    syncModeButtons();

    if (doc.readyState !== 'loading') observeModes();
    else doc.addEventListener('DOMContentLoaded', observeModes);

    UBM.on('finish', function (res) {
      handleUserChange();
      if (res && res.id) recordRound(res.id);
    });

    UBM.on('screen', function (name) {
      handleUserChange();
      probeServer();
      if (dlgOpen) closeSheet();
      if (name !== 'end') {
        endSeq++;
        removePromptCard();
      }
      syncModeButtons();
    });

    UBM.on('end', function (res) {
      handleUserChange();
      syncModeButtons();
      var seq = ++endSeq;
      removePromptCard();
      recordRound(res && res.id).then(function () {
        if (seq === endSeq) evaluateEndPrompt(seq);
      });
    });

    var prevOnInit = UBM.onInit;
    UBM.onInit = function (cfg) {
      if (typeof prevOnInit === 'function') prevOnInit.call(this, cfg);
      handleUserChange();
      syncModeButtons();
      probeServer();
      if (dlgOpen) {
        if (!isAvailable()) closeSheet();
        else loadSheetStatus();
      }
    };

    lastUser = UBM.userId();
    ensureLocal();
    probeServer();
  }

  init();
})(this);
