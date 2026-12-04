(function (root) {
  'use strict';

  var MAX_IDS = 30;
  var MAX_NAME = 40;
  var MAX_SCORE = 100000;
  var MAX_PATH = 1500;
  var MAX_FEED_PATH = 512;
  var PREFIX = '/c/';
  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  var B64_REV = null;

  function b64Rev() {
    if (B64_REV) return B64_REV;
    B64_REV = Object.create(null);
    for (var i = 0; i < B64.length; i++) B64_REV[B64.charAt(i)] = i;
    return B64_REV;
  }

  function utf8Encode(str) {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(String(str));
    var s = String(str);
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var c2 = s.charCodeAt(++i);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
        } else {
          out.push(0xef, 0xbf, 0xbd);
        }
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return out;
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder === 'function') {
      try {
        var arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        return new TextDecoder('utf-8', { fatal: true }).decode(arr);
      } catch (e) {
        return null;
      }
    }
    var out = '';
    for (var i = 0; i < bytes.length; ) {
      var b0 = bytes[i++];
      if (b0 < 0x80) {
        out += String.fromCharCode(b0);
      } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
        var b1 = bytes[i++];
        if ((b1 & 0xc0) !== 0x80) return null;
        var cp2 = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
        if (cp2 < 0x80) return null;
        out += String.fromCharCode(cp2);
      } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
        var b1e = bytes[i++];
        var b2e = bytes[i++];
        if ((b1e & 0xc0) !== 0x80 || (b2e & 0xc0) !== 0x80) return null;
        var cp3 = ((b0 & 0x0f) << 12) | ((b1e & 0x3f) << 6) | (b2e & 0x3f);
        if (cp3 < 0x800 || (cp3 >= 0xd800 && cp3 <= 0xdfff)) return null;
        out += String.fromCharCode(cp3);
      } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
        var b1f = bytes[i++];
        var b2f = bytes[i++];
        var b3f = bytes[i++];
        if ((b1f & 0xc0) !== 0x80 || (b2f & 0xc0) !== 0x80 || (b3f & 0xc0) !== 0x80) return null;
        var cp4 = ((b0 & 0x07) << 18) | ((b1f & 0x3f) << 12) | ((b2f & 0x3f) << 6) | (b3f & 0x3f);
        if (cp4 < 0x10000 || cp4 > 0x10ffff) return null;
        cp4 -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp4 >> 10), 0xdc00 + (cp4 & 0x3ff));
      } else {
        return null;
      }
    }
    return out;
  }

  function b64uEncodeBytes(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var a = bytes[i];
      var hasB = i + 1 < bytes.length;
      var hasC = i + 2 < bytes.length;
      var b = hasB ? bytes[i + 1] : 0;
      var c = hasC ? bytes[i + 2] : 0;
      out += B64.charAt(a >> 2);
      out += B64.charAt(((a & 3) << 4) | (b >> 4));
      if (hasB) out += B64.charAt(((b & 15) << 2) | (c >> 6));
      if (hasC) out += B64.charAt(c & 63);
    }
    return out;
  }

  function b64uDecodeBytes(str) {
    if (typeof str !== 'string' || str.length < 2 || str.length % 4 === 1) return null;
    if (!/^[A-Za-z0-9_-]+$/.test(str)) return null;
    var rev = b64Rev();
    var out = [];
    for (var i = 0; i < str.length; i += 4) {
      var v0 = rev[str.charAt(i)];
      var v1 = rev[str.charAt(i + 1)];
      var has2 = i + 2 < str.length;
      var has3 = i + 3 < str.length;
      var v2 = has2 ? rev[str.charAt(i + 2)] : 0;
      var v3 = has3 ? rev[str.charAt(i + 3)] : 0;
      out.push((v0 << 2) | (v1 >> 4));
      if (has2) out.push(((v1 & 15) << 4) | (v2 >> 2));
      if (has3) out.push(((v2 & 3) << 6) | v3);
    }
    return out;
  }

  function encodeB64Url(str) {
    return b64uEncodeBytes(utf8Encode(str));
  }

  function decodeB64Url(token) {
    var bytes = b64uDecodeBytes(token);
    if (!bytes) return null;
    return utf8Decode(bytes);
  }

  function encodeJson(obj) {
    return encodeB64Url(JSON.stringify(obj));
  }

  function decodeJson(token) {
    var text = decodeB64Url(token);
    if (text == null) return null;
    try {
      var parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function cleanIds(ids) {
    if (!Array.isArray(ids)) return [];
    var out = [];
    for (var i = 0; i < ids.length && out.length < MAX_IDS; i++) {
      if (typeof ids[i] === 'string' && ids[i].length > 0 && ids[i].length <= 64) {
        out.push(ids[i]);
      }
    }
    return out;
  }

  function cleanScoreInt(v) {
    var n = typeof v === 'number' && isFinite(v) ? Math.round(v) : 0;
    if (n < 0) return 0;
    if (n > MAX_SCORE) return MAX_SCORE;
    return n;
  }

  function cleanName(v) {
    return typeof v === 'string' ? v.trim().slice(0, MAX_NAME) : '';
  }

  function buildPayload(opts) {
    if (!opts || typeof opts !== 'object') return null;
    var gid = typeof opts.gid === 'string' ? opts.gid.trim() : '';
    var ids = cleanIds(opts.ids);
    if (!gid || !ids.length) return null;
    var uid = typeof opts.userId === 'string' ? opts.userId.trim().slice(0, 80) : '';
    return {
      g: gid,
      i: ids,
      s: cleanScoreInt(opts.score),
      u: uid,
      nm: cleanName(opts.name)
    };
  }

  function encodePath(opts, maxLen) {
    var limit = typeof maxLen === 'number' && maxLen > PREFIX.length ? maxLen : MAX_PATH;
    var payload = buildPayload(opts);
    if (!payload) return '';
    var path = PREFIX + encodeJson(payload);
    if (path.length >= limit && payload.u.length > 0) {
      payload.u = '';
      path = PREFIX + encodeJson(payload);
    }
    while (path.length >= limit && payload.i.length > 1) {
      payload.i.pop();
      path = PREFIX + encodeJson(payload);
    }
    return path.length < limit ? path : '';
  }

  function validPayload(obj, groupById) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    if (typeof obj.g !== 'string' || !obj.g || obj.g.length > 256) return null;
    var grp = null;
    if (typeof groupById === 'function') {
      grp = groupById(obj.g);
      if (!grp) return null;
    }
    if (!Array.isArray(obj.i) || obj.i.length < 1 || obj.i.length > MAX_IDS) return null;
    var ids = [];
    for (var k = 0; k < obj.i.length; k++) {
      var id = obj.i[k];
      if (typeof id !== 'string' || !id || id.length > 64) return null;
      ids.push(id);
    }
    if (typeof obj.s !== 'number' || !isFinite(obj.s) || Math.floor(obj.s) !== obj.s || obj.s < 0 || obj.s > MAX_SCORE) return null;
    if (typeof obj.nm !== 'string' || obj.nm.length > MAX_NAME) return null;
    if (obj.u !== undefined && obj.u !== null && (typeof obj.u !== 'string' || obj.u.length > 128)) return null;
    return {
      g: obj.g,
      i: ids,
      s: obj.s,
      u: typeof obj.u === 'string' ? obj.u : '',
      nm: obj.nm,
      group: grp
    };
  }

  function parsePath(path, groupById) {
    if (typeof path !== 'string' || path.length <= PREFIX.length || path.length >= MAX_PATH) return null;
    if (path.indexOf(PREFIX) !== 0) return null;
    var token = path.slice(PREFIX.length);
    var obj = decodeJson(token);
    if (!obj) return null;
    return validPayload(obj, groupById);
  }

  function compareScore(myScore, theirScore) {
    var mine = cleanScoreInt(myScore);
    var theirs = cleanScoreInt(theirScore);
    if (mine > theirs) return 'win';
    if (mine < theirs) return 'lose';
    return 'draw';
  }

  var SocialCore = {
    MAX_IDS: MAX_IDS,
    MAX_NAME: MAX_NAME,
    MAX_SCORE: MAX_SCORE,
    MAX_PATH: MAX_PATH,
    MAX_FEED_PATH: MAX_FEED_PATH,
    utf8Encode: utf8Encode,
    utf8Decode: utf8Decode,
    encodeB64Url: encodeB64Url,
    decodeB64Url: decodeB64Url,
    encodeJson: encodeJson,
    decodeJson: decodeJson,
    buildPayload: buildPayload,
    encodePath: encodePath,
    validPayload: validPayload,
    parsePath: parsePath,
    compareScore: compareScore
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SocialCore;
  }

  var UBM = root.UBM;
  var C = root.UBMCore;
  if (!UBM || !C) return;

  UBM.addStrings({
    mn: {
      challenge: 'Найзаа сорих',
      rematch: 'Хариу сорих',
      feed: 'Мэдээнд хуваалцах',
      friendFallback: 'Найз',
      youLabel: 'Та',
      challengeWin: 'Та яллаа!',
      challengeLose: 'Та хожигдлоо',
      challengeDraw: 'Тэнцлээ!',
      challengePts: 'оноо',
      challengeBanner: '%s-ийн сорил: %d оноо',
      shareMsg: '%s — %d оноо авлаа! Миний сорилыг давж чадах уу?',
      rematchMsg: '%s, би %d оноо авлаа! Чи үүнээс илүү чадах уу?',
      feedMsg: '%s дээр %d оноо авлаа! Миний оноог давж чадах уу?',
      feedCardSub: '%d оноо · %s',
      feedTitle: 'Үгээ бүү март',
      feedScoreLabel: 'ОНОО',
      feedCta: 'Миний оноог давж чадах уу?',
      shared: 'Сорил илгээгдлээ',
      feedShared: 'Мэдээнд хуваалцлаа',
      shareUnavailable: 'Энд хуваалцах боломжгүй',
      shareFailed: 'Хуваалцаж чадсангүй',
      rateLimited: 'Түр хүлээгээд дахин оролдоно уу',
      authRequired: 'Usion-д нэвтэрч байж хуваалцана',
      feedDenied: 'Мэдээнд хуваалцах боломжгүй байна'
    },
    en: {
      challenge: 'Challenge a friend',
      rematch: 'Challenge back',
      feed: 'Share to feed',
      friendFallback: 'Friend',
      youLabel: 'You',
      challengeWin: 'You won!',
      challengeLose: 'You lost',
      challengeDraw: 'It is a draw!',
      challengePts: 'pts',
      challengeBanner: '%s\'s challenge: %d pts',
      shareMsg: '%s — scored %d! Can you beat my challenge?',
      rematchMsg: '%s, I scored %d! Think you can beat that?',
      feedMsg: 'Scored %d on %s! Can you beat my score?',
      feedCardSub: '%d pts · %s',
      feedTitle: 'Үгээ бүү март',
      feedScoreLabel: 'SCORE',
      feedCta: 'Can you beat my score?',
      shared: 'Challenge sent',
      feedShared: 'Shared to feed',
      shareUnavailable: 'Sharing is unavailable here',
      shareFailed: 'Could not share',
      rateLimited: 'Please try again later',
      authRequired: 'Sign in to Usion to share',
      feedDenied: 'Feed sharing is not available'
    }
  });

  var doc = root.document;
  var NS = 'http://www.w3.org/2000/svg';
  var AV = [
    ['#ff7eb3', '#d6246e'], ['#ffad5c', '#e2540f'], ['#ffd86b', '#e08a00'], ['#5fd4f4', '#1767c9'],
    ['#8f95ff', '#4a35d6'], ['#c79bff', '#8226c9'], ['#63e6a8', '#0e8f68'], ['#ff8a80', '#c8283c'],
    ['#7ab8ff', '#2556d8'], ['#f59bd6', '#9b2fc0'], ['#4fe0d0', '#0b8a8e'], ['#ffb39a', '#ef3d5e']
  ];
  var activeEndChallenge = null;
  var activeEndRes = null;
  var busyAct = false;

  function $(id) { return doc.getElementById(id); }
  function t(k) { return UBM.t(k); }

  function injectSprite() {
    if (!doc || $('socialSprite')) return;
    var host = doc.body || doc.documentElement;
    if (!host) return;
    var svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('id', 'socialSprite');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('style', 'position:absolute');
    svg.setAttribute('aria-hidden', 'true');
    var defs = [
      ['social-sword', '0 0 24 24', 'M14.5 3l6.5 6.5-2 2-1.5-1.5-4.8 4.8 2.3 2.3-1.4 1.4-2.3-2.3-2.8 2.8-2.5 1 1-2.5 2.8-2.8-2.3-2.3 1.4-1.4 2.3 2.3 4.8-4.8L12.5 5l2-2zM5 4l5.2 5.2-1.4 1.4L3.6 5.4 5 4zm14 11l1.4 1.4-2.8 2.8 1.4 1.4-1.4 1.4-1.4-1.4-1.4 1.4-1.4-1.4 1.4-1.4-1.4-1.4 1.4-1.4 1.4 1.4 2.8-2.8z'],
      ['social-rematch', '0 0 24 24', 'M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.1A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z'],
      ['social-feed', '0 0 24 24', 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 0 0 21 5a3 3 0 1 0-5.91.7l-7.05 4.11a3 3 0 1 0 0 4.38l7.05 4.11c-.05.21-.09.44-.09.7a3 3 0 1 0 3-2.92z']
    ];
    for (var i = 0; i < defs.length; i++) {
      var sym = doc.createElementNS(NS, 'symbol');
      sym.setAttribute('id', defs[i][0]);
      sym.setAttribute('viewBox', defs[i][1]);
      var p = doc.createElementNS(NS, 'path');
      p.setAttribute('fill', 'currentColor');
      p.setAttribute('d', defs[i][2]);
      sym.appendChild(p);
      svg.appendChild(sym);
    }
    host.insertBefore(svg, host.firstChild);
  }

  function svgUse(id) {
    var s = doc.createElementNS(NS, 'svg');
    var u = doc.createElementNS(NS, 'use');
    s.setAttribute('aria-hidden', 'true');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }

  function myName() {
    try {
      var u = root.Usion;
      if (u && u.user && typeof u.user.getName === 'function') {
        var n = u.user.getName();
        return typeof n === 'string' ? n.trim().slice(0, MAX_NAME) : '';
      }
    } catch (e) {}
    return '';
  }

  function canFeed(kind) {
    try {
      var u = root.Usion;
      if (!u || typeof u.canShareToFeed !== 'function') return false;
      return !!(kind ? u.canShareToFeed(kind) : u.canShareToFeed());
    } catch (e) {
      return false;
    }
  }

  function challengeStartText(ch) {
    var nm = ch && ch.nm ? ch.nm : t('friendFallback');
    var score = ch ? (ch.s | 0) : 0;
    return t('challengeBanner').replace('%s', nm).replace('%d', String(score));
  }

  function ensureBanner() {
    var b = $('socialBanner');
    if (b) return b;
    var stage = $('stage');
    var card = $('card');
    if (!stage || !card) return null;
    b = doc.createElement('div');
    b.id = 'socialBanner';
    b.setAttribute('role', 'status');
    b.hidden = true;
    b.appendChild(svgUse('social-sword'));
    var tx = doc.createElement('span');
    tx.className = 'social-banner-tx';
    b.appendChild(tx);
    stage.insertBefore(b, card);
    return b;
  }

  function showChallengeBanner(ch) {
    injectSprite();
    var b = ensureBanner();
    if (!b) return;
    var tx = b.querySelector('.social-banner-tx');
    if (tx) tx.textContent = challengeStartText(ch);
    b.hidden = false;
  }

  function hideChallengeBanner() {
    var b = $('socialBanner');
    if (b) b.hidden = true;
  }

  function removeChallengeResult() {
    var old = $('socialChallengeResult');
    if (old && old.parentNode) old.parentNode.removeChild(old);
  }

  function showChallengeResult(res, ch) {
    removeChallengeResult();
    var meta = $('endMeta');
    if (!meta || !meta.parentNode) return;
    var myScore = res.score | 0;
    var theirScore = ch.s | 0;
    var theirName = ch.nm || t('friendFallback');
    var verdict = compareScore(myScore, theirScore);
    var outcomeKey = verdict === 'win' ? 'challengeWin' : verdict === 'lose' ? 'challengeLose' : 'challengeDraw';
    var panel = doc.createElement('div');
    panel.id = 'socialChallengeResult';
    panel.className = 'social-res-' + verdict;
    panel.setAttribute('role', 'status');
    var line = doc.createElement('span');
    line.className = 'social-res-line';
    line.textContent = t('youLabel') + ' ' + myScore + ' — ' + theirName + ' ' + theirScore + ' · ' + t(outcomeKey);
    panel.appendChild(line);
    meta.parentNode.insertBefore(panel, meta.nextSibling);
  }

  function startChallenge(ch, group, qs) {
    UBM.startRound({
      group: group,
      qs: qs,
      n: ch.i.length,
      mode: 'solo',
      tag: 'challenge',
      noPowers: true,
      onEnd: function (res) {
        res.again = function () {
          var nextQs = UBM.roundFromIds(group, ch.i, C.seedOf(ch.i.join(',')));
          if (nextQs && nextQs.length) startChallenge(ch, group, nextQs);
        };
        activeEndChallenge = ch;
        activeEndRes = res;
        UBM.showEnd(res);
      }
    });
    showChallengeBanner(ch);
    UBM.toast(challengeStartText(ch));
  }

  function handleRoute(path) {
    var parsed = parsePath(path, UBM.groupById);
    if (!parsed || !parsed.group) return false;
    var qs = UBM.roundFromIds(parsed.group, parsed.i, C.seedOf(parsed.i.join(',')));
    if (!qs || qs.length !== parsed.i.length) return false;
    startChallenge(parsed, parsed.group, qs);
    return true;
  }

  function buildSharePathForRes(res, limit) {
    return encodePath({
      gid: res.gid,
      ids: res.ids,
      score: res.score,
      userId: UBM.userId() || '',
      name: myName()
    }, limit || MAX_PATH);
  }

  function handleShareError(err) {
    if (err && err.code === 'CANCELLED') return;
    if (err && err.code === 'RATE_LIMITED') { UBM.toast(t('rateLimited')); return; }
    if (err && err.code === 'NOT_AUTHENTICATED') { UBM.toast(t('authRequired')); return; }
    if (err && err.code === 'PERMISSION_DENIED') { UBM.toast(t('feedDenied')); return; }
    UBM.toast(t('shareFailed'));
  }

  function setBtnBusy(btn, busy) {
    if (!btn) return;
    btn.disabled = !!busy;
    btn.classList.toggle('busy', !!busy);
  }

  function deliverChallenge(res, btn, rematchCh) {
    if (busyAct) return;
    var u = root.Usion;
    if (!u || typeof u.share !== 'function') {
      UBM.toast(t('shareUnavailable'));
      return;
    }
    var path = buildSharePathForRes(res, MAX_PATH);
    if (!path) {
      UBM.toast(t('shareFailed'));
      return;
    }
    var g = UBM.groupById(res.gid);
    var gName = g && g.name ? g.name : t('feedTitle');
    var score = cleanScoreInt(res.score);
    var text = rematchCh
      ? t('rematchMsg').replace('%s', rematchCh.nm || t('friendFallback')).replace('%d', String(score))
      : t('shareMsg').replace('%s', gName).replace('%d', String(score));
    busyAct = true;
    setBtnBusy(btn, true);
    var p;
    try {
      p = u.share('text', { title: gName, text: text, path: path });
    } catch (e) {
      busyAct = false;
      setBtnBusy(btn, false);
      handleShareError(e);
      return;
    }
    Promise.resolve(p).then(function (out) {
      busyAct = false;
      setBtnBusy(btn, false);
      if (out && out.cancelled) return;
      if (out && out.success === false) { UBM.toast(t('shareFailed')); return; }
      UBM.toast(t('shared'));
    }, function (err) {
      busyAct = false;
      setBtnBusy(btn, false);
      handleShareError(err);
    });
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawHeartShape(ctx, cx, cy, size, filled) {
    var s = size / 24;
    ctx.save();
    ctx.translate(cx - size / 2, cy - size / 2);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(12, 21.35);
    ctx.lineTo(10.55, 20.03);
    ctx.bezierCurveTo(5.4, 15.36, 2, 12.28, 2, 8.5);
    ctx.bezierCurveTo(2, 5.42, 4.42, 3, 7.5, 3);
    ctx.bezierCurveTo(9.24, 3, 10.91, 3.81, 12, 5.09);
    ctx.bezierCurveTo(13.09, 3.81, 14.76, 3, 16.5, 3);
    ctx.bezierCurveTo(19.58, 3, 22, 5.42, 22, 8.5);
    ctx.bezierCurveTo(22, 12.28, 18.6, 15.36, 13.45, 20.04);
    ctx.closePath();
    ctx.fillStyle = filled ? '#ff4d79' : 'rgba(165,156,209,0.28)';
    ctx.fill();
    ctx.restore();
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '♪';
    var a = Array.from(parts[0])[0] || '';
    var b = parts.length > 1 ? (Array.from(parts[1])[0] || '') : '';
    return (a + b).toUpperCase();
  }

  function fitText(ctx, text, maxW, startPx, minPx, weight) {
    var px = startPx;
    while (px > minPx) {
      ctx.font = weight + ' ' + px + 'px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif';
      if (ctx.measureText(text).width <= maxW) break;
      px -= 2;
    }
    return px;
  }

  function drawCardImage(res, group) {
    try {
      var canvas = doc.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      var ctx = canvas.getContext('2d');
      if (!ctx) return '';

      var bg = ctx.createLinearGradient(0, 0, 260, 1080);
      bg.addColorStop(0, '#070722');
      bg.addColorStop(0.52, '#150b44');
      bg.addColorStop(1, '#280d58');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1080);

      var gV = ctx.createRadialGradient(540, 160, 20, 540, 160, 560);
      gV.addColorStop(0, 'rgba(139,92,246,0.44)');
      gV.addColorStop(1, 'rgba(139,92,246,0)');
      ctx.fillStyle = gV;
      ctx.fillRect(0, 0, 1080, 1080);

      var gC = ctx.createRadialGradient(900, 220, 10, 900, 220, 440);
      gC.addColorStop(0, 'rgba(34,211,238,0.3)');
      gC.addColorStop(1, 'rgba(34,211,238,0)');
      ctx.fillStyle = gC;
      ctx.fillRect(0, 0, 1080, 1080);

      var gP = ctx.createRadialGradient(180, 920, 10, 180, 920, 500);
      gP.addColorStop(0, 'rgba(236,72,153,0.3)');
      gP.addColorStop(1, 'rgba(236,72,153,0)');
      ctx.fillStyle = gP;
      ctx.fillRect(0, 0, 1080, 1080);

      ctx.strokeStyle = 'rgba(139,92,246,0.22)';
      ctx.lineWidth = 2.5;
      for (var s = 0; s < 5; s++) {
        var sy = 620 + s * 28;
        ctx.beginPath();
        ctx.moveTo(-20, sy);
        ctx.bezierCurveTo(320, sy - 65, 720, sy + 65, 1100, sy - 40);
        ctx.stroke();
      }

      roundRectPath(ctx, 84, 84, 912, 912, 64);
      var cardBg = ctx.createLinearGradient(540, 84, 540, 996);
      cardBg.addColorStop(0, 'rgba(26,18,74,0.88)');
      cardBg.addColorStop(1, 'rgba(11,9,40,0.95)');
      ctx.fillStyle = cardBg;
      ctx.fill();

      var neon = ctx.createLinearGradient(84, 84, 996, 996);
      neon.addColorStop(0, 'rgba(34,211,238,0.9)');
      neon.addColorStop(0.5, 'rgba(139,92,246,0.8)');
      neon.addColorStop(1, 'rgba(236,72,153,0.9)');
      ctx.strokeStyle = neon;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      roundRectPath(ctx, 320, 146, 440, 62, 31);
      ctx.fillStyle = 'rgba(34,211,238,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(34,211,238,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#a5f3fc';
      ctx.font = '800 30px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif';
      ctx.fillText('ҮГЭЭ БҮҮ МАРТ', 540, 178);

      var gid = (group && group.id) || res.gid || 'ubm';
      var singerName = (group && group.name) || 'Үгээ бүү март';
      var col = AV[C.seedOf(gid) % AV.length];
      var avGrad = ctx.createLinearGradient(468, 250, 612, 394);
      avGrad.addColorStop(0, col[0]);
      avGrad.addColorStop(1, col[1]);
      ctx.beginPath();
      ctx.arc(540, 322, 72, 0, Math.PI * 2);
      ctx.fillStyle = avGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,212,77,0.75)';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 54px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif';
      ctx.fillText(initials(singerName), 540, 325);

      var namePx = fitText(ctx, singerName, 780, 56, 32, '900');
      ctx.fillStyle = '#faf7ff';
      ctx.font = '900 ' + namePx + 'px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif';
      ctx.fillText(singerName, 540, 446);

      var scoreStr = String(cleanScoreInt(res.score));
      var scorePx = scoreStr.length > 4 ? 176 : 210;
      ctx.font = '900 ' + scorePx + 'px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif';
      ctx.save();
      ctx.shadowColor = 'rgba(255,212,77,0.45)';
      ctx.shadowBlur = 36;
      ctx.shadowOffsetY = 8;
      var gold = ctx.createLinearGradient(540, 500, 540, 700);
      gold.addColorStop(0, '#fffbe4');
      gold.addColorStop(0.5, '#ffd44d');
      gold.addColorStop(1, '#f59e0b');
      ctx.fillStyle = gold;
      ctx.fillText(scoreStr, 540, 608);
      ctx.restore();

      ctx.fillStyle = 'rgba(232,228,255,0.78)';
      ctx.font = '800 30px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif';
      ctx.fillText(t('feedScoreLabel'), 540, 726);

      var maxL = res.max || C.LIVES;
      var lives = Math.max(0, Math.min(maxL, res.lives | 0));
      var step = 52;
      var startX = 540 - ((maxL - 1) * step) / 2;
      for (var h = 0; h < maxL; h++) {
        drawHeartShape(ctx, startX + h * step, 796, 40, h < lives);
      }

      var linesText = (res.lines | 0) + '/' + (res.total | 0) + ' ' + t('lines');
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 34px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif';
      ctx.fillText(linesText, 540, 858);

      roundRectPath(ctx, 210, 902, 660, 56, 28);
      ctx.fillStyle = 'rgba(236,72,153,0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(236,72,153,0.58)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fce7f3';
      ctx.font = '800 26px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,sans-serif';
      ctx.fillText(t('feedCta'), 540, 931);

      var dataUrl = canvas.toDataURL('image/png');
      if (typeof dataUrl !== 'string' || dataUrl.indexOf('data:image/png;base64,') !== 0) return '';
      if (dataUrl.length * 0.75 > 5 * 1024 * 1024) return '';
      return dataUrl;
    } catch (e) {
      return '';
    }
  }

  function shareToFeedAction(res, btn) {
    if (busyAct) return;
    var u = root.Usion;
    if (!u || typeof u.shareToFeed !== 'function' || !canFeed()) {
      UBM.toast(t('shareUnavailable'));
      return;
    }
    var g = UBM.groupById(res.gid);
    var gName = (g && g.name ? g.name : t('feedTitle')).slice(0, 200);
    var score = cleanScoreInt(res.score);
    var linesText = (res.lines | 0) + '/' + (res.total | 0) + ' ' + t('lines');
    var sub = t('feedCardSub').replace('%d', String(score)).replace('%s', linesText).slice(0, 60);
    var text = t('feedMsg').replace('%d', String(score)).replace('%s', gName).slice(0, 1000);
    var payload = {
      text: text,
      card: {
        title: gName,
        subtitle: sub
      }
    };
    var feedPath = res.ids && res.ids.length && res.gid ? buildSharePathForRes(res, MAX_FEED_PATH + 1) : '';
    if (feedPath) payload.path = feedPath;
    if (canFeed('image')) {
      var img = drawCardImage(res, g);
      if (img) payload.image = img;
    }

    busyAct = true;
    setBtnBusy(btn, true);
    var p;
    try {
      p = u.shareToFeed('text', payload);
    } catch (e) {
      busyAct = false;
      setBtnBusy(btn, false);
      handleShareError(e);
      return;
    }
    Promise.resolve(p).then(function (out) {
      busyAct = false;
      setBtnBusy(btn, false);
      if (out && out.cancelled) return;
      UBM.toast(t('feedShared'));
    }, function (err) {
      busyAct = false;
      setBtnBusy(btn, false);
      handleShareError(err);
    });
  }

  function decorateEndButtons() {
    var map = [
      ['challenge', 'social-sword'],
      ['rematch', 'social-rematch'],
      ['feed', 'social-feed']
    ];
    for (var i = 0; i < map.length; i++) {
      var btn = doc.querySelector('#endActs [data-act="' + map[i][0] + '"]');
      if (!btn || btn.querySelector('svg')) continue;
      var txt = btn.textContent;
      btn.textContent = '';
      btn.appendChild(svgUse(map[i][1]));
      var span = doc.createElement('span');
      span.textContent = txt;
      btn.appendChild(span);
    }
  }

  injectSprite();

  UBM.addRoute(function (path) {
    if (typeof path !== 'string' || path.indexOf(PREFIX) !== 0) return false;
    return handleRoute(path);
  });

  UBM.addEndAction({
    id: 'challenge',
    labelKey: 'challenge',
    cls: 'social-act social-challenge',
    when: function (res) {
      return !!(res && res.mode === 'solo' && res.ids && res.ids.length && res.gid);
    },
    run: function (res, btn) {
      deliverChallenge(res, btn, null);
    }
  });

  UBM.addEndAction({
    id: 'rematch',
    labelKey: 'rematch',
    cls: 'social-act social-rematch',
    when: function (res) {
      return !!(res && res.tag === 'challenge' && res.mode === 'solo' && res.ids && res.ids.length && res.gid && activeEndRes === res && activeEndChallenge);
    },
    run: function (res, btn) {
      deliverChallenge(res, btn, activeEndChallenge);
    }
  });

  UBM.addEndAction({
    id: 'feed',
    labelKey: 'feed',
    cls: 'social-act social-feed',
    when: function (res) {
      return !!(res && res.score > 0 && canFeed());
    },
    run: function (res, btn) {
      shareToFeedAction(res, btn);
    }
  });

  UBM.on('screen', function (name) {
    var st = UBM.state();
    if (name !== 'round' || !st || st.tag !== 'challenge') {
      hideChallengeBanner();
    }
    if (name !== 'end') {
      removeChallengeResult();
    }
  });

  UBM.on('end', function (res) {
    injectSprite();
    decorateEndButtons();
    if (res && res.tag === 'challenge' && res === activeEndRes && activeEndChallenge) {
      showChallengeResult(res, activeEndChallenge);
    } else {
      removeChallengeResult();
    }
  });
})(this);
