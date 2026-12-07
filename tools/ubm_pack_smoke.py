import functools
import http.server
import json
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
SHOTS = pathlib.Path('/private/tmp/claude-501/s/253363097319/scratchpad')
NO_HSCROLL = "document.getElementById('app').scrollWidth <= innerWidth && [...document.querySelectorAll('*')].every(e => e.scrollLeft === 0)"
PACKS = {'hint_pack': (12, 300), 'heart_pack': (4, 450), 'extra_pack': (4, 600), 'x2_pack': (4, 750), 'freeze_pack': (8, 450)}


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def settle(route):
    if route.request.method == 'OPTIONS':
        route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type'})
        return
    route.fulfill(status=200, body=json.dumps({'outcome': 'settled'}), headers={'access-control-allow-origin': '*', 'content-type': 'application/json'})


def page(b, query='', viewport=None):
    ctx = b.new_context(viewport=viewport or {'width': 390, 'height': 844}, device_scale_factor=2)
    ctx.add_init_script(AUTOSTART)
    ctx.add_init_script(STUB)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='', content_type='application/javascript'))
    pg.route('https://mobile.mongolai.mn/wallet/receipt/settle', settle)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.goto(BASE + '/ugee-buu-mart/index.html' + query)
    pg.wait_for_function("window.UBM && UBM.state().screen === 'round' && !!UBM.current() && !!UBM.userId()", timeout=5000)
    return pg, errors


def inv(pg, k):
    return pg.evaluate("k => (__stub.store['ubm:shop'] || {inv: {}}).inv[k] || 0", k)


def run(b):
    pg, errors = page(b)
    pg.click('#shopBtn')
    pg.wait_for_selector('#shopDlg:not([hidden])', timeout=2000)
    for pid, (qty, price) in PACKS.items():
        row = '#shopList .item[data-item="%s"]' % pid
        assert pg.is_visible(row), pid
        assert pg.text_content(row + ' b').endswith(' · багц'), pid
        assert pg.text_content(row + ' small') == '3 авбал 1 үнэгүй · %d ширхэг' % qty, pid
        assert pg.text_content(row + ' .buy') == str(price), pid
        assert pg.is_hidden(row + ' .itOwn'), pid
    order = pg.evaluate("[...document.querySelectorAll('#shopList .item[data-cat=\"power\"]')].map(e => e.dataset.item)")
    assert order[:4] == ['hint', 'hint_pack', 'heart', 'heart_pack'], order
    assert pg.evaluate(NO_HSCROLL)
    pg.screenshot(path=str(SHOTS / 'packs.png'))

    pg.click('#shopList .item[data-item="heart_pack"] .buy')
    pg.wait_for_function("document.querySelector('#shopList .item[data-item=\"heart\"] .itOwn').textContent === '×4'", timeout=3000)
    assert inv(pg, 'heart') == 4
    assert pg.is_hidden('#shopList .item[data-item="heart_pack"] .itOwn')
    pay = pg.evaluate('__stub.calls.pay')
    assert len(pay) == 1 and pay[0]['amount'] == 450 and 'багц' in pay[0]['reason'], pay
    assert pg.evaluate("__stub.store['ubm:shop'].pend.length") == 0

    pg.click('#shopList .item[data-item="hint_pack"] .buy')
    pg.wait_for_function("document.querySelector('#shopList .item[data-item=\"hint\"] .itOwn').textContent === '×12'", timeout=3000)
    assert inv(pg, 'hint') == 12
    assert pg.evaluate('__stub.calls.pay[1].amount') == 300

    pg.click('#shopList .item[data-item="heart"] .buy')
    pg.wait_for_function("document.querySelector('#shopList .item[data-item=\"heart\"] .itOwn').textContent === '×5'", timeout=3000)
    assert pg.evaluate('__stub.calls.pay[2].amount') == 150
    pg.click('#shopX')

    pg.evaluate("UBM.setPerk('freeBuy', true)")
    assert pg.evaluate("UBM.buy('x2_pack').then(r => r.ok)") is True
    assert inv(pg, 'x2') == 4
    assert len(pg.evaluate('__stub.calls.pay')) == 3
    assert not errors, errors
    pg.context.close()

    pg, errors = page(b, query='?lang=en', viewport={'width': 320, 'height': 640})
    pg.click('#shopBtn')
    pg.wait_for_selector('#shopDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#shopList .item[data-item="freeze_pack"] small') == 'Buy 3, get 1 free · 8 ' + pg.evaluate("UBM.t('pcs')")
    assert pg.text_content('#shopList .item[data-item="freeze_pack"] b').endswith(' · pack')
    assert pg.evaluate(NO_HSCROLL)
    assert not errors, errors
    pg.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    run(browser)
    browser.close()
httpd.shutdown()
print('UBM PACK SMOKE OK')
