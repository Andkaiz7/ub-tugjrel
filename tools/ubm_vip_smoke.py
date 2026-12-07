import functools
import http.server
import json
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


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def st(pg):
    return pg.evaluate('UBM.state()')


def wait_round(pg, timeout=5000):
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


def new_page(b, viewport, stub, query='', extra=None, setup=None, has_touch=False):
    ctx = b.new_context(viewport=viewport, device_scale_factor=2, has_touch=has_touch)
    ctx.add_init_script(AUTOSTART)
    if stub:
        ctx.add_init_script(STUB)
    if extra:
        ctx.add_init_script(extra)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='', content_type='application/javascript'))
    if setup:
        setup(pg)
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/ugee-buu-mart/index.html' + query)
    return pg, errors


def settle_setup(pg):
    def handle_settle(route):
        if route.request.method == 'OPTIONS':
            route.fulfill(
                status=204,
                headers={
                    'access-control-allow-origin': '*',
                    'access-control-allow-methods': 'POST, OPTIONS',
                    'access-control-allow-headers': 'content-type'
                }
            )
            return
        route.fulfill(
            status=200,
            body=json.dumps({'outcome': 'settled'}),
            headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}
        )
    pg.route('https://mobile.mongolai.mn/wallet/receipt/settle', handle_settle)


TIME_EXTRA = """(() => {
  const fixedBase = Date.UTC(2026, 11, 4, 4, 0, 0);
  Date.now = function () {
    return fixedBase + Number(sessionStorage.getItem('__vip_offset') || '0');
  };
  let bal = Number(sessionStorage.getItem('__vip_bal') || '5000');
  const origPay = window.Usion.wallet.requestPayment.bind(window.Usion.wallet);
  window.Usion.wallet.getBalance = function () {
    return Promise.resolve(bal);
  };
  window.Usion.wallet.requestPayment = function (amount, reason, opts) {
    return origPay(amount, reason, opts).then(res => {
      bal = Math.max(0, bal - (Number(amount) || 0));
      sessionStorage.setItem('__vip_bal', String(bal));
      const n = Number(sessionStorage.getItem('__vip_pay_n') || '0') + 1;
      sessionStorage.setItem('__vip_pay_n', String(n));
      return { success: true, receiptToken: 'rt-vip-' + n, newBalance: bal };
    });
  };
  const origInit = window.Usion.init.bind(window.Usion);
  window.Usion.init = function (cb) {
    window.__fireInit = cb;
    return origInit(cb);
  };
})();"""


def main_vip_flow(b):
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=TIME_EXTRA, setup=settle_setup)
    wait_round(pg)
    assert pg.evaluate("UBM.perk('noLifeLoss')") is False
    assert pg.locator('#vipHudCrown').count() == 0

    pg.click('#shopBtn')
    assert pg.is_visible('#shopDlg')
    pg.click('#shopTabs [data-cat="vip"]')
    assert pg.is_visible('#shopList .item[data-item="vip30"]')
    assert 'VIP · 30 хоног' in pg.text_content('#shopList .item[data-item="vip30"]')
    assert '1500' in pg.text_content('#shopList .item[data-item="vip30"] .buy')
    pg.click('#shopX')

    pg.click('#chip')
    assert pg.is_visible('#picker')
    vip_mode = '#pkModes [data-mode="vip"]'
    assert pg.is_visible(vip_mode)
    assert pg.text_content(vip_mode + ' span') == 'VIP'
    assert pg.evaluate("document.querySelector('%s').getBoundingClientRect().height" % vip_mode) >= 40
    pg.click(vip_mode)

    pg.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#vipT') == 'VIP'
    assert pg.text_content('#vipStatus') == 'Идэвхгүй'
    assert '1500' in pg.text_content('#vipBuyBtn')
    assert pg.evaluate("document.getElementById('vipBuyBtn').getBoundingClientRect().height") >= 44
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#vipBuyBtn')
    pg.wait_for_function("document.getElementById('vipStatus').textContent === 'Идэвхтэй · 30 хоног үлдлээ'", timeout=4000)
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('VIP: өнөөдрийн 3 санамж') >= 0", timeout=5000)
    assert 'VIP сунгах' in pg.text_content('#vipBuyBtn')
    assert pg.evaluate("UBM.shopCount('vip30')") == 0
    assert pg.evaluate("UBM.shopCount('hint')") == 3
    assert pg.evaluate("UBM.perk('noLifeLoss')") is True
    assert pg.is_visible('#vipHudCrown')
    assert pg.text_content('#powers [data-pw="hint"] .pwN') == '3'
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#vipX')
    assert pg.is_hidden('#vipDlg')

    for _ in range(4):
        wrong_tap(pg)
    assert st(pg)['lives'] == 3, st(pg)
    answer_line(pg)
    assert st(pg)['q'] == 1 and st(pg)['lives'] == 3

    pg.click('#chip')
    pg.click('#pkModes [data-mode="blitz"]')
    pg.wait_for_function("UBM.state().screen === 'round' && UBM.state().tag === 'blitz' && !!UBM.current()", timeout=4000)
    assert st(pg)['lives'] == 3
    wrong_tap(pg)
    assert st(pg)['lives'] == 2, st(pg)

    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.is_visible('#vipEndCrown')
    assert pg.locator('#endActs [data-act="vipRenew"]').count() == 0
    assert pg.evaluate(NO_HSCROLL)

    pg.reload()
    wait_round(pg)
    assert pg.evaluate("UBM.perk('noLifeLoss')") is True
    assert pg.is_visible('#vipHudCrown')
    assert pg.evaluate("UBM.shopCount('hint')") == 3

    pg.click('#shopBtn')
    assert pg.is_visible('#shopDlg')
    pg.click('#shopTabs [data-cat="vip"]')
    pg.click('#shopList .item[data-item="vip30"] .buy')
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('VIP идэвхэжлээ') >= 0", timeout=4000)
    pg.click('#shopX')
    pg.click('#chip')
    pg.click('#pkModes [data-mode="vip"]')
    pg.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#vipStatus') == 'Идэвхтэй · 60 хоног үлдлээ'
    pg.click('#vipX')

    pg.evaluate("""() => {
      delete window.__stub.store['ubm:vip'];
      delete window.__stub.store['ubm:shop'];
      window.Usion.user.getId = () => 'u_other';
      window.__fireInit({ userId: 'u_other' });
    }""")
    pg.wait_for_function("UBM.perk('noLifeLoss') === false", timeout=3000)
    assert pg.locator('#vipHudCrown').count() == 0
    assert not errors, errors
    pg.context.close()


def expiry_and_daily_flow(b):
    DAY = 86400000
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=TIME_EXTRA, setup=settle_setup)
    wait_round(pg)

    pg.click('#chip')
    pg.click('#pkModes [data-mode="vip"]')
    pg.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    pg.click('#vipBuyBtn')
    pg.wait_for_function("document.getElementById('vipStatus').textContent === 'Идэвхтэй · 30 хоног үлдлээ'", timeout=4000)
    pg.wait_for_function("UBM.shopCount('hint') === 3", timeout=4000)
    pg.click('#vipX')

    pg.evaluate("sessionStorage.setItem('__vip_offset', String(%d))" % (1 * DAY))
    pg.reload()
    wait_round(pg)
    pg.wait_for_function("UBM.shopCount('hint') === 6", timeout=4000)
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('VIP: өнөөдрийн 3 санамж') >= 0", timeout=4000)
    pg.click('#chip')
    pg.click('#pkModes [data-mode="vip"]')
    pg.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#vipStatus') == 'Идэвхтэй · 29 хоног үлдлээ'
    pg.click('#vipX')

    pg.evaluate("sessionStorage.setItem('__vip_offset', String(%d))" % (28 * DAY))
    pg.reload()
    wait_round(pg)
    pg.wait_for_function("UBM.shopCount('hint') === 9", timeout=4000)
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('VIP 2 хоногийн дараа дуусна') >= 0", timeout=5000)
    pg.click('#chip')
    pg.click('#pkModes [data-mode="vip"]')
    pg.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#vipStatus') == 'Идэвхтэй · 2 хоног үлдлээ'
    pg.click('#vipX')

    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.is_visible('#endActs [data-act="vipRenew"]')
    assert pg.text_content('#endActs [data-act="vipRenew"]') == 'VIP сунгах'
    assert pg.is_visible('#vipEndCrown')

    pg.evaluate("sessionStorage.setItem('__vip_offset', String(%d))" % (31 * DAY))
    pg.reload()
    wait_round(pg)
    assert pg.evaluate("UBM.perk('noLifeLoss')") is False
    assert pg.locator('#vipHudCrown').count() == 0
    wrong_tap(pg)
    assert st(pg)['lives'] == 2

    pg.click('#chip')
    pg.click('#pkModes [data-mode="vip"]')
    pg.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#vipStatus') == 'Идэвхгүй'
    assert 'VIP авах' in pg.text_content('#vipBuyBtn')
    pg.click('#vipX')

    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.locator('#vipEndCrown').count() == 0
    assert pg.is_visible('#endActs [data-act="vipRenew"]')
    pg.click('#endActs [data-act="vipRenew"]')
    pg.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    pg.click('#vipX')

    pg.evaluate("sessionStorage.setItem('__vip_offset', String(%d))" % (38 * DAY))
    pg.reload()
    wait_round(pg)
    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.locator('#endActs [data-act="vipRenew"]').count() == 0

    assert not errors, errors
    pg.context.close()


def small_en_and_no_host_flow(b):
    pg, errors = new_page(b, {'width': 360, 'height': 640}, True, query='?lang=en', extra=TIME_EXTRA, setup=settle_setup)
    wait_round(pg)
    pg.click('#chip')
    pg.click('#pkModes [data-mode="vip"]')
    pg.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#vipStatus') == 'Inactive'
    assert 'Get VIP' in pg.text_content('#vipBuyBtn')
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#vipBuyBtn')
    pg.wait_for_function("document.getElementById('vipStatus').textContent === 'Active · 30 days left'", timeout=4000)
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#vipX')
    assert pg.is_visible('#vipHudCrown')
    assert pg.evaluate(NO_HSCROLL)
    assert not errors, errors
    pg.context.close()

    pg2, errors2 = new_page(b, {'width': 360, 'height': 640}, False)
    wait_round(pg2)
    pg2.click('#chip')
    pg2.click('#pkModes [data-mode="vip"]')
    pg2.wait_for_selector('#vipDlg:not([hidden])', timeout=2000)
    assert pg2.is_hidden('#vipBal')
    pg2.click('#vipBuyBtn')
    pg2.wait_for_function("document.getElementById('vipNote').textContent.length > 0", timeout=2000)
    assert pg2.evaluate(NO_HSCROLL)
    assert not errors2, errors2
    pg2.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    main_vip_flow(browser)
    expiry_and_daily_flow(browser)
    small_en_and_no_host_flow(browser)
    browser.close()
httpd.shutdown()
print('UBM VIP SMOKE OK')
