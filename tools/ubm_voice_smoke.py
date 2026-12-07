import functools
import http.server
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
VIEW = {'width': 390, 'height': 844}
VIEW_SM = {'width': 360, 'height': 640}

TILE_FOR = """w => {
  const b = [...document.querySelectorAll('#tray .tile')].find(x => !x.classList.contains('used') && x.textContent === w);
  return b ? +b.dataset.i : -1;
}"""

WRONG_TILE = """() => {
  const q = UBM.current();
  const want = UBMCore.norm(q.answer[document.querySelectorAll('#line .slot.on').length]);
  const b = [...document.querySelectorAll('#tray .tile')].find(x => !x.classList.contains('used') && !x.classList.contains('bad') && UBMCore.norm(x.textContent) !== want);
  return b ? +b.dataset.i : -1;
}"""

NO_HSCROLL = "document.getElementById('app').scrollWidth <= innerWidth && [...document.querySelectorAll('*')].every(e => e.scrollLeft === 0)"

VOICE_PATCH = """(() => {
  const calls = { micOn: [], micOff: 0, mute: [], countOpts: [], countOff: 0 };
  let speakCb = null;
  let countCb = null;
  let changeCb = null;
  let on = false;
  window.__voiceMock = {
    calls,
    fireSpeaking: ids => speakCb && speakCb(ids),
    fireCount: n => countCb && countCb(n),
    fireChange: s => changeCb && changeCb(s)
  };
  window.Usion.call = {
    isAvailable: () => true,
    micOn: opts => {
      calls.micOn.push(opts);
      on = true;
      if (changeCb) changeCb({ on: true, channel: opts && opts.channel, scope: opts && opts.scope, status: 'connected', micOn: true });
      return Promise.resolve();
    },
    micOff: () => {
      calls.micOff++;
      on = false;
      if (changeCb) changeCb({ on: false, status: 'idle', micOn: false });
      return Promise.resolve();
    },
    onSpeaking: cb => { speakCb = cb; },
    onChange: cb => { changeCb = cb; },
    onCount: (opts, cb) => {
      calls.countOpts.push(opts);
      countCb = cb;
      return () => { calls.countOff++; };
    },
    mutePeer: (id, muted) => {
      calls.mute.push([id, muted]);
      return Promise.resolve();
    },
    state: () => Promise.resolve({ on, status: on ? 'connected' : 'idle', micOn: on })
  };
})();"""

VOICE_UNAVAIL_PATCH = """(() => {
  window.Usion.call = { isAvailable: () => false };
})();"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def new_page(b, viewport, stub, query='', extra=None, setup=None, has_touch=False):
    ctx = b.new_context(viewport=viewport, device_scale_factor=2, has_touch=has_touch)
    ctx.add_init_script(AUTOSTART)
    if stub:
        ctx.add_init_script(STUB)
    if extra:
        ctx.add_init_script(extra)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='window.MEDIA={"img":{},"pre":{}};', content_type='application/javascript'))
    if setup:
        setup(pg)
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/ugee-buu-mart/index.html' + query)
    return pg, errors


def open_in_ctx(ctx, query):
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='window.MEDIA={"img":{},"pre":{}};', content_type='application/javascript'))
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/ugee-buu-mart/index.html' + query)
    return pg, errors


def wait_round(pg, timeout=4000):
    pg.wait_for_function("window.UBM && UBM.state().screen === 'round' && !!UBM.current()", timeout=timeout)


def wait_screen(pg, name, timeout=5000):
    pg.wait_for_function("n => window.UBM && UBM.state().screen === n", arg=name, timeout=timeout)


def tap(pg, i):
    pg.click('#tray .tile[data-i="%d"]' % i)


def answer_line(pg):
    before = pg.evaluate('({id: UBM.current().id, q: UBM.state().q})')
    for w in pg.evaluate('UBM.current().answer'):
        i = pg.evaluate(TILE_FOR, w)
        assert i >= 0, w
        tap(pg, i)
    pg.wait_for_function(
        "b => UBM.state().screen !== 'round' || (UBM.state().q === b.q + 1 && UBM.current().id !== b.id)",
        arg=before, timeout=4000)


def wrong_tap(pg):
    pg.wait_for_function('(' + WRONG_TILE + ')() >= 0', timeout=2000)
    i = pg.evaluate(WRONG_TILE)
    assert i >= 0
    tap(pg, i)
    return i


def boxes_overlap(a, b):
    return not (a['x'] + a['width'] <= b['x'] or b['x'] + b['width'] <= a['x'] or a['y'] + a['height'] <= b['y'] or b['y'] + b['height'] <= a['y'])


def test_solo_hidden(b):
    pg, errors = new_page(b, VIEW, True, '?uid=u1', extra=VOICE_PATCH)
    wait_round(pg)
    assert pg.evaluate("UBM.state().mode === 'solo'")
    assert pg.evaluate("!document.getElementById('voiceMic') || document.getElementById('voiceMic').hidden")
    assert pg.evaluate("!document.body.classList.contains('voice-shown')")
    assert not errors, errors
    pg.context.close()


def test_unavailable_hidden(b):
    pg, errors = new_page(b, VIEW, True, '?mode=multiplayer&room=r_unavail&uid=u1', extra=VOICE_UNAVAIL_PATCH)
    wait_screen(pg, 'hall')
    assert pg.evaluate("!document.getElementById('voiceMic') || document.getElementById('voiceMic').hidden")
    assert not errors, errors
    pg.context.close()


def test_multiplayer_voice_flow(b):
    ctx = b.new_context(viewport=VIEW, device_scale_factor=2)
    ctx.add_init_script(AUTOSTART)
    ctx.add_init_script(STUB)
    ctx.add_init_script(VOICE_PATCH)

    p1, e1 = open_in_ctx(ctx, '?mode=multiplayer&room=r1&uid=u1')
    wait_screen(p1, 'hall')
    p2, e2 = open_in_ctx(ctx, '?mode=multiplayer&room=r1&uid=u2')
    wait_screen(p2, 'hall')
    p1.wait_for_function("document.querySelectorAll('#hallList .pl').length === 2", timeout=5000)
    p2.wait_for_function("document.querySelectorAll('#hallList .pl').length === 2", timeout=5000)

    assert p1.is_visible('#voiceMic')
    assert p1.get_attribute('#voiceMic', 'data-state') == 'off'
    assert p1.evaluate(NO_HSCROLL)

    mic_box = p1.locator('#voiceMic').bounding_box()
    assert mic_box['width'] >= 40 and mic_box['height'] >= 40, mic_box
    for sel in ('#hallSinger', '#readyBtn', '#startBtn', '#soloBtn', '#hall .chatBtn'):
        if p1.is_visible(sel):
            b2 = p1.locator(sel).bounding_box()
            assert not boxes_overlap(mic_box, b2), (sel, mic_box, b2)

    p1.evaluate("__voiceMock.fireCount(3)")
    p1.wait_for_function("document.getElementById('voiceCount').textContent === '3' && !document.getElementById('voiceCount').hidden", timeout=2000)
    p1.evaluate("__voiceMock.fireCount(0)")
    p1.wait_for_function("document.getElementById('voiceCount').hidden", timeout=2000)

    p1.click('#voiceMic')
    p1.wait_for_function("document.getElementById('voiceMic').getAttribute('data-state') === 'on'", timeout=2000)
    assert p1.evaluate("__voiceMock.calls.micOn") == [{'channel': 'ubm-race', 'scope': 'room'}]

    p1.evaluate("__voiceMock.fireSpeaking(['u2'])")
    p1.wait_for_function("document.querySelector('#hallList .pl[data-pid=\"u2\"]').classList.contains('voice-talking')", timeout=2000)
    assert not p1.evaluate("document.querySelector('#hallList .pl[data-pid=\"u1\"]').classList.contains('voice-talking')")
    p1.evaluate("__voiceMock.fireSpeaking([])")
    p1.wait_for_function("!document.querySelector('#hallList .pl[data-pid=\"u2\"]').classList.contains('voice-talking')", timeout=2000)

    own_box = p1.locator('#hallList .pl[data-pid="u1"]').bounding_box()
    p1.mouse.move(own_box['x'] + own_box['width'] / 2, own_box['y'] + own_box['height'] / 2)
    p1.mouse.down()
    p1.wait_for_timeout(680)
    p1.mouse.up()
    assert p1.evaluate("!document.getElementById('voiceDlg') || document.getElementById('voiceDlg').hidden")

    peer_box = p1.locator('#hallList .pl[data-pid="u2"]').bounding_box()
    p1.mouse.move(peer_box['x'] + peer_box['width'] / 2, peer_box['y'] + peer_box['height'] / 2)
    p1.mouse.down()
    p1.wait_for_timeout(680)
    p1.mouse.up()
    p1.wait_for_selector('#voiceDlg', state='visible', timeout=2000)
    assert p1.text_content('#voiceMuteBtn') == 'Дууг нь хаах'
    p1.click('#voiceMuteBtn')
    p1.wait_for_selector('#voiceDlg', state='hidden', timeout=2000)
    assert p1.evaluate("__voiceMock.calls.mute") == [['u2', True]]
    assert p1.evaluate("document.querySelector('#hallList .pl[data-pid=\"u2\"]').classList.contains('voice-muted')")

    p1.mouse.move(peer_box['x'] + peer_box['width'] / 2, peer_box['y'] + peer_box['height'] / 2)
    p1.mouse.down()
    p1.wait_for_timeout(680)
    p1.mouse.up()
    p1.wait_for_selector('#voiceDlg', state='visible', timeout=2000)
    assert p1.text_content('#voiceMuteBtn') == 'Дууг нь нээх'
    p1.click('#voiceMuteBtn')
    p1.wait_for_selector('#voiceDlg', state='hidden', timeout=2000)
    assert p1.evaluate("__voiceMock.calls.mute") == [['u2', True], ['u2', False]]

    p1.click('#readyBtn')
    p2.click('#readyBtn')
    p1.wait_for_function("!document.getElementById('startBtn').disabled", timeout=5000)
    p1.click('#pkCounts button[data-n="5"]') if p1.is_visible('#pkCounts') else None
    p1.click('#hallSinger')
    p1.click('#pkCounts button[data-n="5"]')
    p1.click('#pkGo')
    p1.click('#readyBtn')
    p2.click('#readyBtn')
    p1.wait_for_function("!document.getElementById('startBtn').disabled", timeout=5000)
    p1.click('#startBtn')

    wait_round(p1, timeout=5000)
    wait_round(p2, timeout=5000)
    assert p1.evaluate("UBM.state().mode === 'race'")
    assert p1.is_visible('#voiceMic')
    assert p1.get_attribute('#voiceMic', 'data-state') == 'on'
    assert p1.evaluate(NO_HSCROLL)

    mic_box_r = p1.locator('#voiceMic').bounding_box()
    for sel in ('#hud', '#stripRow .chatBtn', '#tray'):
        if p1.is_visible(sel):
            b2 = p1.locator(sel).bounding_box()
            assert not boxes_overlap(mic_box_r, b2), (sel, mic_box_r, b2)

    p1.evaluate("__voiceMock.fireSpeaking(['u2'])")
    p1.wait_for_function("document.querySelector('#strip .pc[data-pid=\"u2\"]').classList.contains('voice-talking')", timeout=2000)
    answer_line(p1)
    assert p1.evaluate("document.querySelector('#strip .pc[data-pid=\"u2\"]').classList.contains('voice-talking')")

    for _ in range(4):
        answer_line(p1)

    wait_screen(p1, 'results', timeout=5000)
    assert p1.is_visible('#voiceMic')
    assert p1.get_attribute('#voiceMic', 'data-state') == 'on'
    p1.wait_for_function("document.querySelector('#resList .pl[data-pid=\"u2\"]').classList.contains('voice-talking')", timeout=2000)

    p1.click('#voiceMic')
    p1.wait_for_function("document.getElementById('voiceMic').getAttribute('data-state') === 'off'", timeout=2000)
    assert p1.evaluate("__voiceMock.calls.micOff") == 1

    p1.click('#voiceMic')
    p1.wait_for_function("document.getElementById('voiceMic').getAttribute('data-state') === 'on'", timeout=2000)

    p2.close(run_before_unload=True)
    p1.wait_for_selector('#resAgain:not([hidden])', timeout=30000)
    p1.click('#resAgain')
    wait_screen(p1, 'hall')
    assert p1.is_visible('#voiceMic')

    p1.click('#soloBtn')
    wait_round(p1)
    assert p1.evaluate("UBM.state().mode === 'solo'")
    p1.wait_for_function("document.getElementById('voiceMic').hidden", timeout=2000)
    assert p1.evaluate("__voiceMock.calls.micOff") == 2

    p1.evaluate("document.getElementById('voiceMic').hidden")
    wrong_tap(p1)
    p1.evaluate("UBM.endRound()")
    wait_screen(p1, 'end')
    p1.click('#endHall')
    wait_screen(p1, 'hall')
    p1.click('#voiceMic')
    p1.wait_for_function("document.getElementById('voiceMic').getAttribute('data-state') === 'on'", timeout=2000)
    p1.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert p1.evaluate("__voiceMock.calls.micOff") == 3

    assert not e1 and not e2, (e1, e2)
    ctx.close()


def test_compact_viewport(b):
    pg, errors = new_page(b, VIEW_SM, True, '?mode=multiplayer&room=r_sm&uid=u1', extra=VOICE_PATCH)
    wait_screen(pg, 'hall')
    assert pg.is_visible('#voiceMic')
    assert pg.evaluate(NO_HSCROLL)
    mic_box = pg.locator('#voiceMic').bounding_box()
    singer_box = pg.locator('#hallSinger').bounding_box()
    assert not boxes_overlap(mic_box, singer_box), (mic_box, singer_box)
    assert not errors, errors
    pg.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch()
    test_solo_hidden(browser)
    test_unavailable_hidden(browser)
    test_multiplayer_voice_flow(browser)
    test_compact_viewport(browser)
    browser.close()
httpd.shutdown()
print('UBM VOICE SMOKE OK')
