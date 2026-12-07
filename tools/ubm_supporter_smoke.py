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


SUPPORTER_EXTRA = """(() => {
  const SHARED_KEY = '__sup_shared_mem';
  if (!sessionStorage.getItem(SHARED_KEY)) {
    sessionStorage.setItem(SHARED_KEY, JSON.stringify({
      'top:10': [{ u: 'u9', n: 'Top', s: 1500 }, { u: 'u8', n: 'Номин', s: 1462 }],
      sup: {
        m: {
          u2: { t: 'legend', n: 'Бат' },
          u9: { t: 'gold', n: 'Top' },
          '': { t: 'sup', n: 'BadEmpty' },
          bad_tier: { t: 'admin', n: 'Hacker' },
          bad_null: null,
          bad_name: { t: 'sup', n: 999 }
        },
        f: [
          null,
          { n: 'BadAmt', t: 'sup', a: 123, ts: 100 },
          { n: 'BadTier', t: 'hacker', a: 500, ts: 200 },
          { n: 'Бат', t: 'legend', a: 5000, ts: 1000 }
        ]
      }
    }));
  }
  function loadMem() {
    try { return JSON.parse(sessionStorage.getItem(SHARED_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveMem(obj) {
    sessionStorage.setItem(SHARED_KEY, JSON.stringify(obj));
  }

  let bal = Number(sessionStorage.getItem('__sup_bal') || '10000');
  const origPay = window.Usion.wallet.requestPayment.bind(window.Usion.wallet);
  window.Usion.wallet.getBalance = function () {
    return Promise.resolve(bal);
  };
  window.Usion.wallet.requestPayment = function (amount, reason, opts) {
    return origPay(amount, reason, opts).then(() => {
      bal = Math.max(0, bal - (Number(amount) || 0));
      sessionStorage.setItem('__sup_bal', String(bal));
      const n = Number(sessionStorage.getItem('__sup_pay_n') || '0') + 1;
      sessionStorage.setItem('__sup_pay_n', String(n));
      return { success: true, receiptToken: 'rt-sup-' + n, newBalance: bal };
    });
  };

  window.__supSharedGets = 0;
  window.__supSharedSets = 0;
  window.Usion.cloud.shared.get = function (k) {
    if (k === 'sup') window.__supSharedGets++;
    const mem = loadMem();
    return Promise.resolve(k in mem ? JSON.parse(JSON.stringify(mem[k])) : null);
  };
  window.Usion.cloud.shared.set = function (k, v) {
    if (k === 'sup') window.__supSharedSets++;
    const mem = loadMem();
    mem[k] = v == null ? null : JSON.parse(JSON.stringify(v));
    saveMem(mem);
    return Promise.resolve(true);
  };
  window.__getSupShared = function () {
    return loadMem().sup || null;
  };
})();"""


def main_supporter_flow(b):
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=SUPPORTER_EXTRA, setup=settle_setup)
    wait_round(pg)

    pg.wait_for_function("document.querySelectorAll('#supFeed .sup-kf-bar').length === 1", timeout=4000)
    assert 'Бат' in pg.text_content('#supFeed .sup-kf-bar')
    assert '5000' in pg.text_content('#supFeed .sup-kf-bar')
    assert 'Домогт дэмжигч' in pg.text_content('#supFeed .sup-kf-bar')
    assert pg.evaluate('window.__supSharedGets') == 1

    pg.click('#shopBtn')
    assert pg.is_visible('#shopDlg')
    for amt in (100, 500, 1000, 5000):
        assert pg.locator('#shopList .item[data-item="donate_%d"]' % amt).count() == 0
    pg.click('#shopX')

    pg.click('#lbBtn')
    assert pg.is_visible('#boardDlg')
    pg.wait_for_function("document.querySelector('#boardDlg #lb [data-uid=\"u2\"]') !== null", timeout=5000)
    u2_nm_cls = pg.get_attribute('#boardDlg #lb [data-uid="u2"] .nm', 'class')
    assert 'sup-name' in u2_nm_cls and 'sup-t-legend' in u2_nm_cls, u2_nm_cls
    assert 'Домогт дэмжигч' in pg.text_content('#boardDlg #lb [data-uid="u2"] .sup-chip')
    pg.click('#tabG')
    pg.wait_for_function("document.querySelector('#boardDlg #lb [data-uid=\"u9\"]') !== null", timeout=5000)
    u9_nm_cls = pg.get_attribute('#boardDlg #lb [data-uid="u9"] .nm', 'class')
    assert 'sup-name' in u9_nm_cls and 'sup-t-gold' in u9_nm_cls, u9_nm_cls
    assert 'Алтан дэмжигч' in pg.text_content('#boardDlg #lb [data-uid="u9"] .sup-chip')
    pg.click('#boardX')

    pg.click('#chip')
    assert pg.is_visible('#picker')
    donate_mode = '#pkModes [data-mode="donate"]'
    assert pg.is_visible(donate_mode)
    assert pg.text_content(donate_mode + ' span') == 'Хандив'
    assert pg.evaluate("document.querySelector('%s').getBoundingClientRect().height" % donate_mode) >= 40
    pg.click(donate_mode)

    pg.wait_for_selector('#supDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#supT') == 'Хандив'
    assert pg.text_content('#supTierChip') == 'Дэмжигч болоогүй'
    assert pg.locator('#supThanks:not([hidden])').count() == 0
    assert pg.locator('#supPreview .sup-t-sup').count() == 1
    assert pg.locator('#supPreview .sup-t-gold').count() == 1
    assert pg.locator('#supPreview .sup-t-legend').count() == 1
    assert pg.evaluate("document.querySelector('#supAmts [data-amt=\"500\"]').getBoundingClientRect().height") >= 44
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#supAmts [data-amt="500"]')
    pg.wait_for_function("document.getElementById('supTierChip').textContent === 'Дэмжигч'", timeout=4000)
    assert '500' in pg.text_content('#supTotal')
    assert pg.text_content('#supProgTx') == 'Алтан дэмжигч хүртэл 1500'
    assert pg.is_visible('#supThanks')
    assert 'Баярлалаа!' in pg.text_content('#supThanks')
    assert pg.evaluate("UBM.shopCount('donate_500')") == 0
    assert pg.evaluate("__stub.store['ubm:supporter'].total") == 500
    assert pg.evaluate("__stub.fcloud.sup.t") == 'sup'
    pg.wait_for_function("[...document.querySelectorAll('#supFeed .sup-kf-bar')].some(e => e.textContent.indexOf('500') >= 0 && e.textContent.indexOf('Дэмжигч') >= 0)", timeout=3000)

    pg.click('#supAmts [data-amt="1000"]')
    pg.wait_for_function("document.getElementById('supTotal').textContent.indexOf('1500') >= 0", timeout=4000)
    assert pg.text_content('#supProgTx') == 'Алтан дэмжигч хүртэл 500'

    pg.click('#supAmts [data-amt="500"]')
    pg.wait_for_function("document.getElementById('supTierChip').textContent.indexOf('Алтан дэмжигч') >= 0", timeout=4000)
    assert '2000' in pg.text_content('#supTotal')
    assert pg.evaluate("__stub.fcloud.sup.t") == 'gold'
    pg.wait_for_function("window.__supSharedSets >= 3", timeout=4000)
    shared_sup = pg.evaluate('window.__getSupShared()')
    assert shared_sup['m']['u_test']['t'] == 'gold', shared_sup
    assert shared_sup['m']['u2']['t'] == 'legend', shared_sup
    assert 'bad_tier' not in shared_sup['m']
    assert 'bad_null' not in shared_sup['m']
    assert pg.evaluate("document.querySelectorAll('#supFeed .sup-kf-bar').length") <= 3
    pg.click('#supX')
    assert pg.is_hidden('#supDlg')

    answer_line(pg)
    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_selector('#supEndChip:not([hidden])', timeout=2000)
    assert 'Алтан дэмжигч' in pg.text_content('#supEndChip')
    assert 'sup-t-gold' in pg.get_attribute('#supEndChip .sup-name', 'class')
    assert pg.is_visible('#endActs [data-act="donate"]')
    assert 'Хандив өгөх' in pg.text_content('#endActs [data-act="donate"]')

    pg.wait_for_function("document.querySelector('#lb .row.me') !== null", timeout=5000)
    me_cls = pg.get_attribute('#lb .row.me .nm', 'class')
    assert 'sup-name' in me_cls and 'sup-t-gold' in me_cls, me_cls
    assert 'Алтан дэмжигч' in pg.text_content('#lb .row.me .sup-chip')

    pg.click('#endActs [data-act="donate"]')
    pg.wait_for_selector('#supDlg:not([hidden])', timeout=2000)
    pg.click('#supX')

    pg.evaluate("""() => {
      const hall = document.getElementById('hallList');
      const r1 = document.createElement('div');
      r1.className = 'pl';
      r1.setAttribute('data-pid', 'u2');
      const nm1 = document.createElement('span');
      nm1.className = 'nm';
      nm1.textContent = 'Бат';
      const tag1 = document.createElement('span');
      tag1.className = 'tag';
      tag1.textContent = 'Хост';
      nm1.appendChild(tag1);
      r1.appendChild(document.createElement('span'));
      r1.appendChild(nm1);
      r1.appendChild(document.createElement('span'));
      hall.appendChild(r1);

      const strip = document.getElementById('strip');
      const pc = document.createElement('div');
      pc.className = 'pc';
      pc.setAttribute('data-pid', 'u2');
      const av = document.createElement('span');
      av.className = 'av';
      pc.appendChild(av);
      pc.appendChild(document.createElement('span'));
      pc.appendChild(document.createElement('span'));
      strip.appendChild(pc);

      const res = document.getElementById('resList');
      const rr = document.createElement('div');
      rr.className = 'pl rr';
      rr.setAttribute('data-pid', 'u_test');
      const nm2 = document.createElement('span');
      nm2.className = 'nm';
      nm2.textContent = 'Би';
      rr.appendChild(document.createElement('span'));
      rr.appendChild(document.createElement('span'));
      rr.appendChild(nm2);
      rr.appendChild(document.createElement('span'));
      res.appendChild(rr);
    }""")
    pg.wait_for_function("document.querySelector('#hallList .pl[data-pid=\"u2\"] .nm.sup-t-legend') !== null", timeout=2000)
    assert pg.locator('#hallList .pl[data-pid="u2"] .sup-chip-legend').count() == 1
    assert pg.locator('#strip .pc[data-pid="u2"].sup-pc-legend .sup-strip-ic').count() == 1
    assert pg.locator('#resList .pl[data-pid="u_test"] .nm.sup-t-gold').count() == 1
    assert pg.locator('#resList .pl[data-pid="u_test"] .sup-chip-gold').count() == 1

    pg.reload()
    wait_round(pg)
    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_selector('#supEndChip:not([hidden])', timeout=2000)
    assert 'Алтан дэмжигч' in pg.text_content('#supEndChip')
    assert pg.evaluate(NO_HSCROLL)

    assert not errors, errors
    pg.context.close()


def small_en_and_no_host_flow(b):
    pg, errors = new_page(b, {'width': 360, 'height': 640}, True, query='?lang=en', extra=SUPPORTER_EXTRA, setup=settle_setup)
    wait_round(pg)
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#chip')
    pg.click('#pkModes [data-mode="donate"]')
    pg.wait_for_selector('#supDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#supT') == 'Donate'
    assert pg.text_content('#supTierChip') == 'No tier yet'
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#supAmts [data-amt="5000"]')
    pg.wait_for_function("document.getElementById('supTierChip').textContent.indexOf('Legend Supporter') >= 0", timeout=4000)
    assert pg.text_content('#supProgTx') == 'Highest tier unlocked!'
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#supX')

    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_selector('#supEndChip:not([hidden])', timeout=2000)
    assert 'Legend Supporter' in pg.text_content('#supEndChip')
    assert pg.evaluate(NO_HSCROLL)
    assert not errors, errors
    pg.context.close()

    pg2, errors2 = new_page(b, {'width': 360, 'height': 640}, False)
    wait_round(pg2)
    pg2.click('#chip')
    pg2.click('#pkModes [data-mode="donate"]')
    pg2.wait_for_selector('#supDlg:not([hidden])', timeout=2000)
    assert pg2.is_hidden('#supBal')
    pg2.click('#supAmts [data-amt="500"]')
    pg2.wait_for_function("document.getElementById('supNote').textContent.length > 0", timeout=2000)
    assert pg2.evaluate(NO_HSCROLL)
    assert not errors2, errors2
    pg2.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    main_supporter_flow(browser)
    small_en_and_no_host_flow(browser)
    browser.close()
httpd.shutdown()
print('UBM SUPPORTER SMOKE OK')
