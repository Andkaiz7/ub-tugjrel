import functools
import http.server
import json
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
DAY = "(b => new Date(Date.now() + 8 * 3600000 - b * 86400000).toISOString().slice(0, 10))"
NO_HSCROLL = "document.getElementById('app').scrollWidth <= innerWidth && [...document.querySelectorAll('*')].every(e => e.scrollLeft === 0)"


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def page(b, champ=None, back=0, query='', viewport=None):
    ctx = b.new_context(viewport=viewport or {'width': 390, 'height': 844})
    ctx.add_init_script(AUTOSTART)
    ctx.add_init_script(STUB)
    if champ is not None:
        ctx.add_init_script("window.__stub.scloud['champ:v1'] = Object.assign({d: %s(%d)}, %s);" % (DAY, back, json.dumps(champ)))
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='', content_type='application/javascript'))
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.goto(BASE + '/ugee-buu-mart/index.html' + query)
    if 'menu=1' in query:
        pg.wait_for_function("window.UBM && UBM.state().screen === 'menu' && !!UBM.userId()", timeout=5000)
    else:
        pg.wait_for_function("window.UBM && UBM.state().screen === 'round' && !!UBM.current() && !!UBM.userId()", timeout=5000)
    return pg, errors


def finish(pg, score):
    pg.evaluate("s => UBM.showEnd({id: 'r' + s, uid: UBM.userId(), mode: 'solo', gid: UBM.groups()[0].id, n: 10, score: s, lives: 1, max: 3, lines: 5, answered: 10, total: 10, ids: []})", score)


def open_ask(pg):
    pg.wait_for_selector('#champAct', timeout=3000)
    pg.click('#champAct')
    pg.wait_for_selector('#champDlg:not([hidden])', timeout=2000)


def champ(pg):
    return pg.evaluate("window.__stub.scloud['champ:v1']")


def run(b):
    other = {'uid': 'u9', 'name': 'Номин', 'score': 1200, 'msg': 'Та нар   барахгүй шүү'}

    pg, errors = page(b, other, query='?menu=1')
    card = '#menuChamp .champ-card'
    pg.wait_for_selector(card, timeout=3000)
    assert 'Өнөөдрийн аварга' in pg.text_content(card)
    assert pg.text_content(card + ' .champ-who b') == 'Номин'
    assert '1200 оноо' in pg.text_content(card) and 'дуу' not in pg.text_content(card + ' .champ-pts')
    assert pg.text_content(card + ' .champ-msg') == '“Та нар барахгүй шүү”'
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#menuGo')
    pg.wait_for_function("UBM.state().screen === 'round' && !!UBM.current()", timeout=5000)

    finish(pg, 7000)
    pg.wait_for_timeout(400)
    assert pg.locator('#champAct').count() == 0
    assert champ(pg)['uid'] == 'u9'

    finish(pg, 900)
    pg.wait_for_timeout(400)
    assert pg.locator('#champAct').count() == 0
    assert champ(pg)['uid'] == 'u9'

    finish(pg, 1500)
    open_ask(pg)
    c = champ(pg)
    assert c['uid'] == 'u_test' and c['score'] == 1500 and c['msg'] == '', c
    assert pg.input_value('#champIn') == ''
    pg.fill('#champIn', '  Барьж  чадахгүй ээ 😎  ')
    pg.click('#champGo')
    pg.wait_for_function("document.getElementById('toast').textContent === 'Мессеж үлдээлээ'", timeout=3000)
    assert pg.is_hidden('#champDlg')
    assert pg.locator('#champAct').count() == 0
    assert champ(pg)['msg'] == 'Барьж чадахгүй ээ 😎'

    finish(pg, 1600)
    open_ask(pg)
    assert pg.input_value('#champIn') == 'Барьж чадахгүй ээ 😎'
    assert champ(pg)['msg'] == 'Барьж чадахгүй ээ 😎'
    pg.click('#champSkip')
    assert pg.is_hidden('#champDlg')
    assert pg.is_visible('#champAct')

    finish(pg, 1700)
    open_ask(pg)
    pg.evaluate("window.__stub.scloud['champ:v1'].uid = 'u8'")
    pg.fill('#champIn', 'late')
    pg.press('#champIn', 'Enter')
    pg.wait_for_function("document.getElementById('toast').textContent === 'Өөр хүн түрүүлчихлээ'", timeout=3000)
    assert champ(pg)['msg'] != 'late'
    assert not errors, errors
    pg.context.close()

    pg, errors = page(b, dict(other, msg='', n=20), back=1, query='?lang=en&menu=1', viewport={'width': 320, 'height': 640})
    pg.wait_for_selector('#menuChamp .champ-card', timeout=3000)
    assert "Yesterday's champion" in pg.text_content('#menuChamp .champ-card')
    assert pg.text_content('#menuChamp .champ-pts') == '1200 pts · 20 songs'
    assert pg.evaluate(NO_HSCROLL)
    assert pg.locator('#menuChamp .champ-msg').count() == 0
    assert pg.evaluate(NO_HSCROLL)
    finish(pg, 10)
    open_ask(pg)
    assert champ(pg)['score'] == 10 and champ(pg)['n'] == 10
    assert "You're today's champion!" in pg.text_content('#champT')
    assert not errors, errors
    pg.context.close()

    pg, errors = page(b, other, back=2, query='?menu=1')
    pg.wait_for_timeout(600)
    assert pg.locator('#menuChamp .champ-card').count() == 0
    pg.context.close()

    pg, errors = page(b, dict(other, score=999999), query='?menu=1')
    pg.wait_for_timeout(600)
    assert pg.locator('#menuChamp .champ-card').count() == 0
    pg.context.close()

    pg, errors = page(b, None, query='?uid=guest_abc')
    finish(pg, 5000)
    pg.wait_for_timeout(400)
    assert champ(pg) is None
    assert pg.locator('#champAct').count() == 0
    assert not errors, errors
    pg.context.close()


def board_x2(b):
    pg, errors = page(b, None)
    pg.evaluate("__stub.scloud['top:10'] = [{u: 'u7', n: 'Икс', s: 4665}, {u: 'u9', n: 'Top', s: 1500}, {u: 'u6', n: 'Луйвар', s: 7000}]")
    finish(pg, 100)
    pg.wait_for_selector('#tabG', state='visible', timeout=3000)
    pg.click('#tabG')
    pg.wait_for_function("document.getElementById('end').textContent.indexOf('4665') >= 0", timeout=5000)
    assert pg.evaluate("document.getElementById('end').textContent.indexOf('7000') < 0")
    assert not errors, errors
    pg.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    run(browser)
    board_x2(browser)
    browser.close()
httpd.shutdown()
print('UBM CHAMP SMOKE OK')
