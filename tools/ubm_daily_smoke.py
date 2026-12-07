import datetime
import functools
import http.server
import json
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
PICK = '70357a81'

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


def ub_today_and_offsets():
    now_ub = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))
    d0 = now_ub.date()
    d2 = d0 - datetime.timedelta(days=2)
    return d0.strftime('%Y%m%d'), d2.strftime('%Y%m%d')


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def st(pg):
    return pg.evaluate('UBM.state()')


def wait_round(pg, timeout=4000):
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


def new_page(b, viewport, stub, query='', extra=None, setup=None):
    ctx = b.new_context(viewport=viewport, device_scale_factor=2)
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


def setup_settle(pg):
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


def daily_main_flow(b):
    today, _ = ub_today_and_offsets()
    extra = """(() => {
      const origList = window.Usion.cloud.friends.list;
      window.Usion.cloud.friends.list = function (k) {
        if (k === 'daily-%s') {
          window.__stub.calls.cloud.push({ op: 'friends.list', key: k });
          return Promise.resolve([
            { userId: 'u2', name: 'Бат', avatar: '', value: { s: 1900, n: 10 }, updatedAt: 1 },
            { userId: 'u3', name: 'Сараа', avatar: '', value: { s: 900, n: 7 }, updatedAt: 2 }
          ]);
        }
        return origList(k);
      };
    })();""" % today

    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=extra, setup=setup_settle)
    wait_round(pg)
    assert pg.evaluate(NO_HSCROLL)

    for _ in range(3):
        wrong_tap(pg)
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=2000)
    pg.click('#reviveNo')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('Өнөөдрийн сорил хүлээж байна') >= 0", timeout=8000)
    assert pg.evaluate("document.querySelectorAll('#dailyPanel').length") == 0

    end_btn = pg.locator('#endModes [data-mode="daily"]')
    assert end_btn.is_visible()
    assert 'daily-new' in end_btn.get_attribute('class')
    assert end_btn.bounding_box()['height'] >= 40
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#endShop')
    pg.wait_for_selector('#shopDlg:not([hidden])', timeout=2000)
    df_row = pg.locator('#shopList .item[data-item="dfreeze"]')
    assert df_row.is_visible()
    assert 'Өдрийн streak хадгалагч' in df_row.text_content()
    pg.click('#shopList .item[data-item="dfreeze"] .buy')
    pg.wait_for_function("document.querySelector('#shopList .item[data-item=\"dfreeze\"] .itOwn').textContent === '×1'", timeout=3000)
    assert pg.evaluate("UBM.shopCount('dfreeze')") == 1
    pg.click('#shopX')

    pg.click('#again')
    wait_round(pg)
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    pk_btn = pg.locator('#pkModes [data-mode="daily"]')
    assert pk_btn.is_visible()
    assert 'daily-new' in pk_btn.get_attribute('class')
    assert pk_btn.bounding_box()['height'] >= 40
    pk_btn.click()

    wait_round(pg)
    s = st(pg)
    assert s['tag'] == 'daily' and s['mode'] == 'solo' and s['total'] == 10, s
    assert pg.is_hidden('#powers')
    assert pg.evaluate("""gid => {
      const top30 = UBM.groups().filter(g => !g.intl && !g.pack).slice(0, 30).map(g => g.id);
      return top30.indexOf(gid) >= 0;
    }""", s['groupId'])

    first_ids = []
    for _ in range(10):
        first_ids.append(pg.evaluate('UBM.current().id'))
        answer_line(pg)

    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    first_score = st(pg)['score']
    assert first_score > 0
    assert pg.is_hidden('#end .board')
    assert pg.is_hidden('#saveRow')
    pg.wait_for_selector('#dailyPanel', timeout=3000)
    assert pg.evaluate("""() => {
      const meta = document.getElementById('endMeta');
      const panel = document.getElementById('dailyPanel');
      return meta && panel && meta.nextElementSibling === panel;
    }""")
    pg.wait_for_function("document.querySelector('#dailyPanel .daily-streak-line').textContent.indexOf('🔥 1 өдөр дараалан') >= 0", timeout=4000)
    pg.wait_for_function("document.querySelectorAll('#dailyList .row').length === 3", timeout=4000)

    ranks = pg.evaluate("[...document.querySelectorAll('#dailyList .row')].map(r => ({ rk: r.querySelector('.rk').textContent, pts: Number(r.querySelector('.daily-pts').textContent), me: r.classList.contains('me') }))")
    assert len(ranks) == 3 and ranks[0]['pts'] >= ranks[1]['pts'] >= ranks[2]['pts'], ranks
    assert any(r['me'] and r['pts'] == first_score for r in ranks), ranks

    pg.click('#dailyList button.row >> nth=0')
    assert len(pg.evaluate('__stub.calls.profile')) == 1

    fset_calls = pg.evaluate("__stub.calls.cloud.filter(c => c.op === 'friends.set' && c.key === 'daily-%s')" % today)
    assert len(fset_calls) == 1 and fset_calls[0]['value'] == {'s': first_score, 'n': 10}, fset_calls
    assert pg.evaluate("__stub.store['ubm:daily:last']") == {'day': today, 'score': first_score, 'lines': 10}
    assert pg.evaluate("__stub.store['ubm:daily:streak']") == {'last': today, 'n': 1, 'best': 1}
    assert 'daily-new' not in pg.get_attribute('#endModes [data-mode="daily"]', 'class')
    assert '🔥1' in pg.text_content('#endModes [data-mode="daily"]')
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#again')
    wait_round(pg)
    assert st(pg)['tag'] == 'daily'
    assert pg.evaluate('UBM.current().id') == first_ids[0]
    for _ in range(3):
        wrong_tap(pg)
    assert pg.is_hidden('#reviveDlg')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=5000)
    pg.wait_for_selector('#dailyPanel', timeout=3000)
    pg.wait_for_function("!document.querySelector('#dailyPanel .daily-practice-badge').hidden", timeout=4000)
    assert 'Дадлага' in pg.text_content('#dailyPanel .daily-practice-badge')
    assert str(first_score) in pg.text_content('#dailyPanel .daily-practice-note')
    assert pg.evaluate("__stub.store['ubm:daily:last'].score") == first_score
    fset_after = pg.evaluate("__stub.calls.cloud.filter(c => c.op === 'friends.set' && c.key === 'daily-%s')" % today)
    assert len(fset_after) == 1

    pg.click('#endPk .sg[data-gid="%s"]' % PICK)
    wait_round(pg)
    for _ in range(3):
        wrong_tap(pg)
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=2000)
    pg.click('#reviveNo')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.evaluate("document.querySelectorAll('#dailyPanel').length") == 0
    pg.wait_for_timeout(200)
    assert pg.is_hidden('#toast')

    assert not errors, errors
    pg.context.close()


def daily_freeze_and_route_flow(b):
    today, two_days_ago = ub_today_and_offsets()
    extra = """(() => {
      const store = window.__stub.store;
      store['ubm:daily:streak'] = { last: '%s', n: 4, best: 6 };
      store['ubm:shop'] = { inv: { hint: 0, heart: 0, extra: 0, x2: 0, freeze: 0, dfreeze: 1 }, pend: [], done: [] };
      window.Usion.getLaunchParams = function () { return { path: '/daily', mode: 'single', roomId: null }; };
    })();""" % two_days_ago

    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=extra)
    wait_round(pg)
    assert st(pg)['tag'] == 'daily' and st(pg)['q'] == 0

    for _ in range(10):
        answer_line(pg)
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('Streak хадгалагдлаа') >= 0", timeout=8000)
    pg.wait_for_function("document.querySelector('#dailyPanel .daily-streak-line').textContent.indexOf('🔥 5 өдөр дараалан') >= 0", timeout=4000)
    assert 'Дээд: 6' in pg.text_content('#dailyPanel .daily-best')
    assert pg.evaluate("UBM.shopCount('dfreeze')") == 0
    assert pg.evaluate("__stub.store['ubm:daily:streak']") == {'last': today, 'n': 5, 'best': 6}
    assert not errors, errors
    pg.context.close()


def daily_empty_retry_en_and_nohost(b):
    today, _ = ub_today_and_offsets()
    extra_retry = """(() => {
      let calls = 0;
      window.Usion.cloud.friends.list = function (k) {
        if (k === 'daily-%s') {
          calls++;
          if (calls === 1) return Promise.reject({ code: 'NET' });
          return Promise.resolve([]);
        }
        return Promise.resolve([]);
      };
    })();""" % today

    pg, errors = new_page(b, {'width': 360, 'height': 640}, True, query='?lang=en', extra=extra_retry)
    wait_round(pg)
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    assert 'Daily' in pg.text_content('#pkModes [data-mode="daily"]')
    pg.click('#pkModes [data-mode="daily"]')
    wait_round(pg)
    for _ in range(10):
        answer_line(pg)
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_selector('#dailyPanel', timeout=3000)
    pg.wait_for_function("document.querySelector('#dailyPanel .daily-streak-line').textContent.indexOf('🔥 1 day streak') >= 0", timeout=4000)
    pg.wait_for_selector('#dailyList .msg button', timeout=4000)
    pg.click('#dailyList .msg button')
    pg.wait_for_selector('#dailyList .daily-empty', timeout=4000)
    assert 'No friends' in pg.text_content('#dailyList .daily-empty')
    assert pg.evaluate(NO_HSCROLL)
    assert not errors, errors
    pg.context.close()

    pg2, errors2 = new_page(b, {'width': 390, 'height': 844}, False)
    wait_round(pg2, timeout=6000)
    pg2.click('#chip')
    pg2.wait_for_selector('#picker:not([hidden])', timeout=2000)
    pg2.click('#pkModes [data-mode="daily"]')
    wait_round(pg2)
    for _ in range(3):
        wrong_tap(pg2)
    pg2.wait_for_function("UBM.state().screen === 'end'", timeout=5000)
    pg2.wait_for_selector('#dailyPanel', timeout=3000)
    pg2.wait_for_selector('#dailyList .msg button', timeout=4000)
    assert not errors2, errors2
    pg2.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    daily_main_flow(browser)
    daily_freeze_and_route_flow(browser)
    daily_empty_retry_en_and_nohost(browser)
    browser.close()
httpd.shutdown()
print('UBM DAILY SMOKE OK')
