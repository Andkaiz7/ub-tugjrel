import functools
import http.server
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()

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

HIDE = """h => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' });
  document.dispatchEvent(new Event('visibilitychange'));
}"""

PATCH_STUB = """(() => {
  const origNow = performance.now.bind(performance);
  window.__skew = 0;
  performance.now = () => origNow() + window.__skew;
  if (window.Usion && Usion.cloud && Usion.cloud.friends) {
    const origList = Usion.cloud.friends.list;
    Usion.cloud.friends.list = function (k) {
      if (k === 'blitz') {
        window.__stub.calls.cloud.push({ op: 'friends.list', key: k });
        return Promise.resolve([
          { userId: 'u2', name: 'Бат', avatar: '', value: { s: 1320 }, updatedAt: 0 },
          { userId: 'u3', name: 'Сараа', avatar: '', value: { s: 640 }, updatedAt: 0 }
        ]);
      }
      return origList(k);
    };
  }
})();"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def wait_round(pg, timeout=3000):
    pg.wait_for_function("window.UBM && UBM.state().screen === 'round' && !!UBM.current()", timeout=timeout)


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


def new_page(b, base, viewport, stub, query='', extra=None):
    ctx = b.new_context(viewport=viewport, device_scale_factor=2)
    ctx.add_init_script(AUTOSTART)
    if stub:
        ctx.add_init_script(STUB)
    if extra:
        ctx.add_init_script(extra)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='', content_type='application/javascript'))
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(base + '/ugee-buu-mart/index.html' + query)
    return pg, errors


def test_main_blitz(b, base):
    pg, errors = new_page(b, base, {'width': 390, 'height': 844}, True, extra=PATCH_STUB)
    wait_round(pg)
    assert pg.evaluate("document.getElementById('blitzBar') === null")
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    blitz_btn = pg.locator('#pkModes button[data-mode="blitz"]')
    assert blitz_btn.is_visible()
    assert blitz_btn.inner_text().strip() == '60 секунд'
    blitz_btn.click()

    pg.wait_for_function("UBM.state().screen === 'round' && UBM.state().tag === 'blitz'", timeout=3000)
    s = pg.evaluate('UBM.state()')
    assert s['total'] == 30, s
    assert pg.text_content('#qn') == '1/30'
    assert pg.is_hidden('#powers')
    assert pg.is_visible('#blitzBar')
    assert pg.evaluate(NO_HSCROLL)

    sec0 = int(pg.text_content('#blitzBar .blitz-num'))
    assert 58 <= sec0 <= 60, sec0

    pg.evaluate('window.__skew += 5000')
    pg.wait_for_function("() => Number(document.querySelector('#blitzBar .blitz-num').textContent) <= 55", timeout=2000)
    sec_before = int(pg.text_content('#blitzBar .blitz-num'))

    answer_line(pg)
    assert 'go' in (pg.get_attribute('#blitzBar .blitz-pop', 'class') or '')
    assert pg.text_content('#blitzBar .blitz-pop') == '+2с'
    sec_after = int(pg.text_content('#blitzBar .blitz-num'))
    assert sec_after >= sec_before + 1, (sec_before, sec_after)
    score = pg.evaluate('UBM.state().score')
    assert score > 0

    pg.evaluate(HIDE, True)
    sec_paused = int(pg.text_content('#blitzBar .blitz-num'))
    pg.wait_for_timeout(1200)
    pg.evaluate(HIDE, False)
    pg.wait_for_timeout(150)
    sec_resumed = int(pg.text_content('#blitzBar .blitz-num'))
    assert abs(sec_resumed - sec_paused) <= 1, (sec_paused, sec_resumed)

    pg.evaluate('window.__skew += (Number(document.querySelector("#blitzBar .blitz-num").textContent) - 8) * 1000')
    pg.wait_for_function("() => document.getElementById('blitzBar').classList.contains('urgent')", timeout=2000)
    sec_urg = int(pg.text_content('#blitzBar .blitz-num'))
    assert 1 <= sec_urg <= 10, sec_urg

    pg.evaluate('window.__skew += 12000')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=3000)
    assert pg.evaluate("document.getElementById('blitzBar') === null")
    assert 'noBoard' in (pg.get_attribute('#end', 'class') or '')
    assert pg.is_hidden('#saveRow')
    assert pg.evaluate('__stub.calls.submit.length === 0')
    assert pg.evaluate("document.getElementById('endMeta').nextElementSibling.id === 'blitzEnd'")

    pg.wait_for_selector('#blitzEnd .blitz-badge:not([hidden])', timeout=3000)
    assert pg.text_content('#blitzEnd .blitz-badge') == 'Шинэ дээд амжилт!'
    assert pg.evaluate("__stub.store['ubm:blitz:best']") == score

    pg.wait_for_function("() => document.querySelectorAll('#blitzEnd .blitz-flist .row').length === 3", timeout=3000)
    assert pg.evaluate("__stub.fcloud['blitz'].s") == score
    pg.click('#blitzEnd button.row >> nth=0')
    assert pg.evaluate('__stub.calls.profile') == ['u2']
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#again')
    pg.wait_for_function("UBM.state().screen === 'round' && UBM.state().tag === 'blitz'", timeout=3000)
    assert pg.is_visible('#blitzBar')
    assert pg.evaluate("document.getElementById('blitzEnd') === null")

    wrong_tap(pg)
    wrong_tap(pg)
    wrong_tap(pg)
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.is_hidden('#reviveDlg')
    pg.wait_for_selector('#blitzEnd', timeout=2000)
    assert pg.is_hidden('#blitzEnd .blitz-badge')

    pg.click('#endPk .sg >> nth=0')
    wait_round(pg)
    assert pg.evaluate("UBM.state().tag === ''")
    assert pg.evaluate("document.getElementById('blitzBar') === null")
    wrong_tap(pg)
    wrong_tap(pg)
    wrong_tap(pg)
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=2000)
    pg.click('#reviveNo')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.evaluate("document.getElementById('blitzEnd') === null")
    assert 'noBoard' not in (pg.get_attribute('#end', 'class') or '')

    pg.click('#endModes button[data-mode="blitz"]')
    pg.wait_for_function("UBM.state().screen === 'round' && UBM.state().tag === 'blitz'", timeout=3000)
    assert pg.is_visible('#blitzBar')

    assert not errors, errors


def test_en_and_reduced_motion(b, base):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, reduced_motion='reduce')
    ctx.add_init_script(AUTOSTART)
    ctx.add_init_script(STUB)
    ctx.add_init_script(PATCH_STUB)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='', content_type='application/javascript'))
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(base + '/ugee-buu-mart/index.html?lang=en')
    wait_round(pg)
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    assert pg.locator('#pkModes button[data-mode="blitz"]').inner_text().strip() == '60 seconds'
    pg.click('#pkModes button[data-mode="blitz"]')
    pg.wait_for_function("UBM.state().screen === 'round' && UBM.state().tag === 'blitz'", timeout=3000)
    assert pg.text_content('#blitzBar .blitz-unit') == 's'
    answer_line(pg)
    assert pg.text_content('#blitzBar .blitz-pop') == '+2s'
    pg.evaluate('window.__skew += 70000')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=3000)
    pg.wait_for_selector('#blitzEnd .blitz-badge:not([hidden])', timeout=3000)
    assert pg.text_content('#blitzEnd .blitz-badge') == 'New personal best!'
    assert pg.text_content('#blitzEnd .blitz-fhead').lower() == 'friends · 60s'
    assert pg.evaluate(NO_HSCROLL)
    assert not errors, errors


def test_mobile_and_no_sdk(b, base):
    pg, errors = new_page(b, base, {'width': 360, 'height': 640}, False, extra=PATCH_STUB)
    wait_round(pg)
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    pg.click('#pkModes button[data-mode="blitz"]')
    pg.wait_for_function("UBM.state().screen === 'round' && UBM.state().tag === 'blitz'", timeout=3000)
    assert pg.is_visible('#blitzBar')
    assert pg.evaluate(NO_HSCROLL)
    answer_line(pg)
    pg.evaluate('window.__skew += 70000')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=3000)
    pg.wait_for_selector('#blitzEnd', timeout=2000)
    assert pg.evaluate(NO_HSCROLL)
    assert not errors, errors


httpd = serve()
base = 'http://127.0.0.1:%d' % httpd.server_address[1]
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        test_main_blitz(b, base)
        test_en_and_reduced_motion(b, base)
        test_mobile_and_no_sdk(b, base)
        b.close()
    print('blitz smoke ok')
finally:
    httpd.shutdown()
