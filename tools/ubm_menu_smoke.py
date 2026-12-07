import functools
import http.server
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
SHOTS = pathlib.Path('/private/tmp/claude-501/s/253363097319/scratchpad')
NO_HSCROLL = "document.getElementById('app').scrollWidth <= innerWidth && [...document.querySelectorAll('*')].every(e => e.scrollLeft === 0)"


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def page(b, stub=True, query='?menu=1', viewport=None):
    ctx = b.new_context(viewport=viewport or {'width': 390, 'height': 844}, device_scale_factor=2)
    if stub:
        ctx.add_init_script(STUB)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='', content_type='application/javascript'))
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.goto(BASE + '/ugee-buu-mart/index.html' + query)
    return pg, errors


def on_menu(pg, timeout=5000):
    pg.wait_for_function("window.UBM && UBM.state().screen === 'menu'", timeout=timeout)
    assert pg.is_visible('#menu') and pg.is_hidden('#round') and pg.is_hidden('#end')


def run(b):
    pg, errors = page(b)
    on_menu(pg)
    assert pg.text_content('.menuT') == 'Үгээ бүү март'
    assert pg.text_content('#menuGo') == 'Эхлэх'
    assert pg.text_content('#menuPick') == 'Дуучнаа сонго'
    assert pg.text_content('#menuShop') == 'Дэлгүүр'
    assert pg.text_content('#menuBoard') == 'Тэргүүлэгчид'
    assert pg.locator('#menuModes .mode').count() > 0
    assert pg.evaluate("document.getElementById('menuGo').getBoundingClientRect().height") >= 56
    assert pg.evaluate(NO_HSCROLL)
    pg.screenshot(path=str(SHOTS / 'menu.png'))

    pg.click('#menuShop')
    pg.wait_for_selector('#shopDlg:not([hidden])', timeout=2000)
    pg.click('#shopX')
    pg.click('#menuBoard')
    pg.wait_for_selector('#boardDlg:not([hidden])', timeout=2000)
    pg.keyboard.press('Escape')
    assert pg.is_hidden('#boardDlg')
    pg.click('#menuPick')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    pg.keyboard.press('Escape')
    assert pg.is_hidden('#picker')
    on_menu(pg)

    pg.click('#menuGo')
    pg.wait_for_function("UBM.state().screen === 'round' && !!UBM.current()", timeout=5000)
    pg.evaluate("UBM.endRound()")
    pg.wait_for_selector('#endMenu', state='visible', timeout=5000)
    assert pg.text_content('#endMenu') == 'Цэс'
    pg.click('#endMenu')
    on_menu(pg)
    assert not errors, errors
    pg.context.close()

    pg, errors = page(b, query='?menu=1&lang=en', viewport={'width': 320, 'height': 568})
    on_menu(pg)
    assert pg.text_content('#menuGo') == 'Start'
    assert pg.text_content('#menuShop') == 'Shop'
    assert pg.evaluate(NO_HSCROLL)
    pg.screenshot(path=str(SHOTS / 'menu-small-en.png'))
    assert not errors, errors
    pg.context.close()

    pg, errors = page(b, stub=False)
    on_menu(pg, timeout=8000)
    pg.click('#menuGo')
    pg.wait_for_function("UBM.state().screen === 'round' && !!UBM.current()", timeout=5000)
    pg.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    run(browser)
    browser.close()
httpd.shutdown()
print('UBM MENU SMOKE OK')
