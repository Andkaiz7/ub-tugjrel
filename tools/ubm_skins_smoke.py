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


def tile_style(pg):
    return pg.evaluate("""() => {
      const t = document.querySelector('#tray .tile');
      const s = document.querySelector('#line .slot');
      const csT = getComputedStyle(t);
      const csS = getComputedStyle(s);
      return {
        bg: csT.backgroundImage,
        bgColor: csT.backgroundColor,
        color: csT.color,
        slotBg: csS.backgroundColor,
        slotBorder: csS.borderBottomColor
      };
    }""")


PAY_PERSIST_EXTRA = """(() => {
  const origInit = window.Usion.init.bind(window.Usion);
  window.Usion.init = function (cb) {
    window.__fireInit = cb;
    return origInit(cb);
  };
  const origPay = window.Usion.wallet.requestPayment.bind(window.Usion.wallet);
  window.Usion.wallet.requestPayment = function (amount, reason, opts) {
    return origPay(amount, reason, opts).then(res => {
      if (res && res.receiptToken) {
        const n = (Number(sessionStorage.getItem('__ubmskinpay') || '0') + 1);
        sessionStorage.setItem('__ubmskinpay', String(n));
        res.receiptToken = 'rt-s-' + n;
      }
      return res;
    });
  };
})();"""


def main_skins_flow(b):
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=PAY_PERSIST_EXTRA, setup=settle_setup)
    wait_round(pg)
    assert pg.evaluate("![...document.documentElement.classList].some(c => c.startsWith('skin-'))")
    classic_style = tile_style(pg)

    pg.click('#chip')
    assert pg.is_visible('#picker')
    mode_btn = '#pkModes [data-mode="skins"]'
    assert pg.is_visible(mode_btn)
    assert 'Загвар' in pg.text_content(mode_btn)
    assert pg.evaluate("document.querySelector('%s').getBoundingClientRect().height" % mode_btn) >= 40
    pg.click(mode_btn)

    pg.wait_for_selector('#skinsDlg:not([hidden])', timeout=2000)
    assert pg.is_hidden('#picker')
    assert pg.text_content('#skinsT') == 'Загвар'
    pg.wait_for_function("document.getElementById('skinsBal').textContent.indexOf('1000') >= 0", timeout=2000)

    card_info = pg.evaluate("""() => [...document.querySelectorAll('#skinsGrid .skins-card')].map(c => ({
      id: c.dataset.skin,
      slots: c.querySelectorAll('.skins-pv-slot').length,
      tiles: c.querySelectorAll('.skins-pv-tile').length,
      btn: c.querySelector('.skins-btn').textContent,
      h: c.querySelector('.skins-btn').getBoundingClientRect().height
    }))""")
    assert len(card_info) == 6, card_info
    assert all(c['slots'] == 1 and c['tiles'] == 2 and c['h'] >= 40 for c in card_info), card_info
    assert card_info[0]['id'] == 'classic' and card_info[0]['btn'] == 'Сонгосон'
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#skinsGrid [data-skin="skin_ice"] .skins-btn')
    pg.wait_for_function("document.documentElement.classList.contains('skin-ice')", timeout=3000)
    pg.wait_for_function("document.querySelector('#skinsGrid [data-skin=\"skin_ice\"] .skins-btn').textContent === 'Сонгосон'", timeout=3000)
    assert pg.evaluate("__stub.store['ubm:skins:sel']") == 'skin_ice'
    assert pg.evaluate("__stub.store['ubm:shop'].inv.skin_ice") == 1
    assert '700' in pg.text_content('#skinsBal')

    pg.click('#skinsX')
    assert pg.is_hidden('#skinsDlg')
    ice_style = tile_style(pg)
    assert ice_style['bg'] != classic_style['bg']
    assert ice_style['bgColor'] != classic_style['bgColor']
    assert ice_style['color'] != classic_style['color']

    bad = wrong_tap(pg)
    assert 'bad' in pg.get_attribute('#tray .tile[data-i="%d"]' % bad, 'class')
    pg.wait_for_timeout(700)
    answer_line(pg)
    assert st(pg)['q'] == 1

    pg.reload()
    wait_round(pg)
    pg.wait_for_function("document.documentElement.classList.contains('skin-ice')", timeout=3000)
    reloaded_style = tile_style(pg)
    assert reloaded_style['bg'] == ice_style['bg']
    assert reloaded_style['color'] == ice_style['color']

    pg.click('#shopBtn')
    assert pg.is_visible('#shopDlg')
    assert pg.text_content('#shopList .item[data-item="skin_ice"] .itOwn') == '✓'
    assert pg.is_disabled('#shopList .item[data-item="skin_ice"] .buy')
    pg.click('#shopX')

    for _ in range(3):
        wrong_tap(pg)
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=2000)
    pg.click('#reviveNo')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=5000)

    end_mode_btn = '#endModes [data-mode="skins"]'
    assert pg.is_visible(end_mode_btn)
    pg.click(end_mode_btn)
    pg.wait_for_selector('#skinsDlg:not([hidden])', timeout=2000)
    pg.click('#skinsGrid [data-skin="skin_gold"] .skins-btn')
    pg.wait_for_function("document.documentElement.classList.contains('skin-gold')", timeout=3000)
    assert not pg.evaluate("document.documentElement.classList.contains('skin-ice')")
    assert pg.evaluate("__stub.store['ubm:skins:sel']") == 'skin_gold'

    pg.click('#skinsGrid [data-skin="classic"] .skins-btn')
    pg.wait_for_function("!document.documentElement.classList.contains('skin-gold')", timeout=2000)
    assert pg.evaluate("__stub.store['ubm:skins:sel']") == 'classic'

    pg.click('#skinsGrid [data-skin="skin_gold"] .skins-btn')
    pg.wait_for_function("document.documentElement.classList.contains('skin-gold')", timeout=2000)
    pg.click('#skinsX')

    pg.click('#again')
    wait_round(pg)
    gold_style = tile_style(pg)
    assert gold_style['bg'] != ice_style['bg'] and gold_style['bg'] != classic_style['bg']
    assert not errors, errors
    pg.context.close()


def all_skins_and_fallback_flow(b):
    rich_extra = PAY_PERSIST_EXTRA + """
    window.Usion.wallet.getBalance = function () { return Promise.resolve(3000); };
    """
    pg, errors = new_page(b, {'width': 360, 'height': 640}, True, extra=rich_extra, setup=settle_setup)
    wait_round(pg)
    styles = {'classic': tile_style(pg)['bg']}

    pg.click('#chip')
    pg.click('#pkModes [data-mode="skins"]')
    pg.wait_for_selector('#skinsDlg:not([hidden])', timeout=2000)
    assert pg.evaluate(NO_HSCROLL)

    for sid, cls in [('skin_ice', 'skin-ice'), ('skin_sakura', 'skin-sakura'), ('skin_gold', 'skin-gold'), ('skin_retro', 'skin-retro'), ('skin_galaxy', 'skin-galaxy')]:
        pg.click('#skinsGrid [data-skin="%s"] .skins-btn' % sid)
        pg.wait_for_function("c => document.documentElement.classList.contains(c)", arg=cls, timeout=3000)
        styles[sid] = tile_style(pg)['bg']
        assert pg.evaluate(NO_HSCROLL)

    assert len(set(styles.values())) == 6, styles
    pg.click('#skinsX')

    pg.evaluate("""() => {
      delete window.__stub.store['ubm:shop'];
      delete window.__stub.store['ubm:skins:sel'];
      window.Usion.user.getId = () => 'u_other';
      window.Usion.getLanguage = () => 'en';
      window.__fireInit({ userId: 'u_other', language: 'en' });
    }""")
    pg.wait_for_function("![...document.documentElement.classList].some(c => c.startsWith('skin-'))", timeout=3000)
    pg.click('#chip')
    assert pg.text_content('#pkModes [data-mode="skins"] span') == 'Skins'
    pg.click('#pkX')
    assert not errors, errors
    pg.context.close()


def en_and_no_host_flow(b):
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, query='?lang=en')
    wait_round(pg)
    pg.click('#chip')
    assert pg.text_content('#pkModes [data-mode="skins"] span') == 'Skins'
    pg.click('#pkModes [data-mode="skins"]')
    pg.wait_for_selector('#skinsDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#skinsT') == 'Skins'
    assert pg.text_content('#skinsGrid [data-skin="classic"] .skins-btn') == 'Selected'
    assert pg.text_content('#skinsGrid [data-skin="skin_ice"] .skins-pv-tile >> nth=0') == 'song'
    pg.keyboard.press('Escape')
    assert pg.is_hidden('#skinsDlg')
    assert not errors, errors
    pg.context.close()

    pg2, errors2 = new_page(b, {'width': 360, 'height': 640}, False)
    wait_round(pg2)
    pg2.click('#chip')
    pg2.click('#pkModes [data-mode="skins"]')
    pg2.wait_for_selector('#skinsDlg:not([hidden])', timeout=2000)
    assert pg2.is_hidden('#skinsBal')
    pg2.click('#skinsGrid [data-skin="skin_ice"] .skins-btn')
    pg2.wait_for_function("document.getElementById('skinsNote').textContent.length > 0", timeout=2000)
    assert not pg2.evaluate("document.documentElement.classList.contains('skin-ice')")
    assert not errors2, errors2
    pg2.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    main_skins_flow(browser)
    all_skins_and_fallback_flow(browser)
    en_and_no_host_flow(browser)
    browser.close()
httpd.shutdown()
print('UBM SKINS SMOKE OK')
