import functools
import hashlib
import re
import http.server
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
CODE = 'Test 1234-abcd'
TEST_HASH = hashlib.sha256(b'ubm-admin:test1234abcd').hexdigest()
ADMIN_JS = re.sub(r"var HASH = '[0-9a-f]{64}'", "var HASH = '%s'" % TEST_HASH, (ROOT / 'ugee-buu-mart' / 'admin.js').read_text())

WRONG_TILE = """() => {
  const q = UBM.current();
  const want = UBMCore.norm(q.answer[document.querySelectorAll('#line .slot.on').length]);
  const b = [...document.querySelectorAll('#tray .tile')].find(x => !x.classList.contains('used') && !x.classList.contains('bad') && UBMCore.norm(x.textContent) !== want);
  return b ? +b.dataset.i : -1;
}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def wait_round(pg):
    pg.wait_for_function("window.UBM && UBM.state().screen === 'round' && !!UBM.current() && !!UBM.userId()", timeout=5000)


def lives(pg):
    return pg.evaluate('UBM.state().lives')


def wrong_tap(pg):
    pg.wait_for_function('(' + WRONG_TILE + ')() >= 0', timeout=2000)
    pg.click('#tray .tile[data-i="%d"]' % pg.evaluate(WRONG_TILE))
    pg.wait_for_timeout(150)


def open_admin(pg):
    for _ in range(7):
        pg.click('#score')
    pg.wait_for_selector('#admDlg:not([hidden])', timeout=2000)


def flow(b):
    ctx = b.new_context(viewport={'width': 390, 'height': 844})
    ctx.add_init_script(AUTOSTART)
    ctx.add_init_script(STUB)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='', content_type='application/javascript'))
    pg.route('**/ugee-buu-mart/admin.js', lambda r: r.fulfill(status=200, body=ADMIN_JS, content_type='application/javascript'))
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.goto(BASE + '/ugee-buu-mart/index.html')
    wait_round(pg)

    assert pg.locator('#admDlg').count() == 0
    assert pg.evaluate("UBM.perk('god')") is False
    for _ in range(6):
        pg.click('#score')
    assert pg.locator('#admDlg').count() == 0
    pg.wait_for_timeout(3100)

    open_admin(pg)
    pg.fill('#admCode', 'wrong-code-0000')
    pg.click('#admGo')
    pg.wait_for_function("document.getElementById('admNote').textContent === 'Код буруу'", timeout=2000)
    assert pg.evaluate("UBM.perk('god')") is False

    pg.fill('#admCode', CODE)
    pg.press('#admCode', 'Enter')
    pg.wait_for_selector('.adm-opt input[data-k="god"]', timeout=2000)
    assert pg.evaluate("UBM.perk('god') && UBM.perk('freeBuy')") is True
    assert pg.evaluate("['hint','heart','extra','x2','freeze','dfreeze'].every(k => UBM.shopCount(k) === 99)")
    assert pg.evaluate("document.documentElement.classList.contains('ubm-god')")
    pg.click('#admX')
    assert pg.is_hidden('#admDlg')

    for _ in range(4):
        wrong_tap(pg)
    assert lives(pg) == 3, lives(pg)

    pg.click('#powers [data-pw="hint"]')
    pg.wait_for_timeout(150)
    assert pg.evaluate("UBM.shopCount('hint')") == 99

    res = pg.evaluate("UBM.buy('vip30').then(r => r.ok)")
    assert res is True
    pg.wait_for_function("UBM.perk('noLifeLoss') === true", timeout=3000)
    assert pg.evaluate('__stub.calls.pay.length') == 0

    pg.evaluate("UBM.submitScore({uid: UBM.userId(), mode: 'solo', gid: 'x', n: 10, score: 500, lives: 3, max: 3, lines: 10, total: 10})")
    pg.wait_for_timeout(300)
    assert pg.evaluate('__stub.calls.submit.length') == 1

    pg.reload()
    wait_round(pg)
    pg.wait_for_function("UBM.perk('god') === true", timeout=3000)
    assert pg.evaluate("UBM.shopCount('heart')") == 99

    feed = pg.evaluate("((__stub.scloud.sup || {}).f || []).length")
    open_admin(pg)
    pg.click('#admLegend')
    assert pg.is_hidden('#admDlg')
    pg.wait_for_function("__stub.scloud.sup && __stub.scloud.sup.m && __stub.scloud.sup.m.u_test && __stub.scloud.sup.m.u_test.t === 'legend'", timeout=10000)
    assert pg.evaluate("((__stub.scloud.sup || {}).f || []).length") == feed
    assert pg.evaluate("__stub.store['ubm:supporter'].total") == 5000
    assert pg.evaluate("UBM.shopCount('sup_legend')") == 0
    assert pg.evaluate('__stub.calls.pay.length') == 0

    open_admin(pg)
    pg.uncheck('.adm-opt input[data-k="god"]')
    assert pg.evaluate("UBM.perk('god')") is False
    pg.check('.adm-opt input[data-k="god"]')
    pg.click('#admOff')
    assert pg.is_hidden('#admDlg')
    assert pg.evaluate("UBM.perk('god') || UBM.perk('freeBuy')") is False
    pg.reload()
    wait_round(pg)
    pg.wait_for_timeout(300)
    assert pg.evaluate("UBM.perk('god')") is False

    assert not errors, errors
    ctx.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    flow(browser)
    browser.close()
httpd.shutdown()
print('UBM ADMIN SMOKE OK')
