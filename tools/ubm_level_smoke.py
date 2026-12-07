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


LEVEL_EXTRA = """(() => {
  window.__lvlListCalls = 0;
  const origList = window.Usion.cloud.friends.list.bind(window.Usion.cloud.friends);
  window.Usion.cloud.friends.list = function (k) {
    if (k === 'lvl') {
      window.__lvlListCalls++;
      return Promise.resolve([
        { userId: 'u2', name: 'Бат', avatar: '', value: { l: 12 }, updatedAt: 0 },
        { userId: 'u3', name: 'Сараа', avatar: '', value: { l: 9999 }, updatedAt: 0 }
      ]);
    }
    return origList(k);
  };
  const origNow = Date.now.bind(Date);
  Date.now = function () {
    return origNow() + Number(sessionStorage.getItem('__lvl_offset') || '0');
  };
})();"""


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


def main_flow(b):
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=LEVEL_EXTRA)
    wait_round(pg)

    pg.wait_for_selector('#levelHud', timeout=3000)
    assert pg.text_content('#levelHud .lvl-hud-num') == '1'
    assert pg.evaluate("document.getElementById('hud').scrollWidth <= document.getElementById('hud').clientWidth")
    assert pg.evaluate("document.getElementById('levelHud').getBoundingClientRect().height") >= 40
    assert pg.evaluate("document.getElementById('levelHud').getBoundingClientRect().width") >= 40
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#chip')
    assert pg.is_visible('#picker')
    lvl_mode = '#pkModes [data-mode="level"]'
    assert pg.is_visible(lvl_mode)
    assert pg.text_content(lvl_mode + ' span') == 'Түвшин'
    assert pg.evaluate("document.querySelector('%s').getBoundingClientRect().height" % lvl_mode) >= 40
    pg.click(lvl_mode)

    pg.wait_for_selector('#levelDlg:not([hidden])', timeout=2000)
    assert pg.text_content('#levelT') == 'Түвшин'
    assert pg.text_content('#levelSheetNum') == '1'
    assert pg.text_content('#levelSheetXp') == '0/100 XP'
    assert pg.locator('#levelDlg .lvl-rule').count() == 5
    assert pg.locator('#levelMilestones .lvl-ms-row').count() == 5
    assert pg.locator('#levelMilestones .lvl-ms-row.is-major').count() == 1
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#levelX')
    assert pg.is_hidden('#levelDlg')

    for _ in range(10):
        answer_line(pg)
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=5000)
    pg.wait_for_selector('#levelEnd', timeout=2000)
    pg.wait_for_function("document.getElementById('levelEndGain').textContent === '+75 XP'", timeout=3000)
    assert pg.text_content('#levelEndLbl') == 'Түвшин 1 · 75/100'
    assert pg.is_hidden('#levelUpCard')
    assert pg.evaluate("UBM.shopCount('hint')") == 0
    assert pg.evaluate("__stub.store['ubm:level'].xp") == 75

    pg.wait_for_function("document.querySelector('#end #lb [data-uid=\"u2\"] .lvl-row-chip') !== null", timeout=5000)
    assert pg.text_content('#end #lb [data-uid="u2"] .lvl-row-chip') == 'Lv 12'
    assert pg.text_content('#end #lb [data-uid="u_test"] .lvl-row-chip') == 'Lv 1'
    assert pg.locator('#end #lb [data-uid="u3"] .lvl-row-chip').count() == 0
    assert pg.evaluate('window.__lvlListCalls') == 1

    pg.click('#tabG')
    pg.wait_for_function("document.querySelector('#end #lb .row') !== null", timeout=4000)
    pg.click('#tabF')
    pg.wait_for_function("document.querySelector('#end #lb [data-uid=\"u2\"] .lvl-row-chip') !== null", timeout=4000)
    assert pg.evaluate('window.__lvlListCalls') == 1

    pg.evaluate("sessionStorage.setItem('__lvl_offset', '65000')")
    pg.click('#tabG')
    pg.wait_for_function("document.querySelector('#end #lb .row') !== null", timeout=4000)
    pg.click('#tabF')
    pg.wait_for_function("window.__lvlListCalls === 2", timeout=4000)
    pg.evaluate("sessionStorage.removeItem('__lvl_offset')")

    pg.click('#again')
    wait_round(pg)
    for _ in range(10):
        answer_line(pg)
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=5000)
    pg.wait_for_function("document.getElementById('levelEndGain').textContent === '+75 XP'", timeout=3000)
    assert pg.text_content('#levelEndLbl') == 'Түвшин 2 · 50/150'
    assert pg.is_visible('#levelUpCard')
    assert pg.text_content('#levelUpNum') == '2'
    assert 'Шагнал: +1 санамж' in pg.text_content('#levelUpRew')
    assert pg.evaluate("UBM.shopCount('hint')") == 1
    assert pg.evaluate("__stub.store['ubm:level'].xp") == 150
    assert pg.evaluate("__stub.store['ubm:level'].rew") == 2
    pg.wait_for_function("__stub.fcloud['lvl'] && __stub.fcloud['lvl'].l === 2", timeout=4000)
    assert pg.evaluate("document.getElementById('end').scrollTop === 0")
    assert pg.evaluate(NO_HSCROLL)

    pg.reload()
    wait_round(pg)
    pg.wait_for_function("document.querySelector('#levelHud .lvl-hud-num').textContent === '2'", timeout=4000)
    assert pg.evaluate("UBM.shopCount('hint')") == 1
    assert pg.evaluate("__stub.store['ubm:level'].xp") == 150
    assert pg.evaluate("__stub.store['ubm:level'].rew") == 2

    pg.click('#lbBtn')
    pg.wait_for_function("document.querySelector('#boardDlg #lb [data-uid=\"u2\"] .lvl-row-chip') !== null", timeout=4000)
    pg.click('#boardX')

    pg.evaluate("""() => UBM.store.set('ubm:level', { xp: 670, rew: 4 })""")
    pg.reload()
    wait_round(pg)
    pg.wait_for_function("document.querySelector('#levelHud .lvl-hud-num').textContent === '4'", timeout=4000)

    pg.evaluate("UBM.grant('x2', 1)")
    pg.click('#powers [data-pw="x2"]')
    assert st(pg)['x2'] is True
    for _ in range(5):
        answer_line(pg)
    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_function("document.getElementById('levelEndGain').textContent === '+50 XP'", timeout=3000)
    assert pg.text_content('#levelEndLbl') == 'Түвшин 5 · 20/300'
    assert pg.is_visible('#levelUpCard')
    assert pg.text_content('#levelUpNum') == '5'
    rew_tx = pg.text_content('#levelUpRew')
    assert '+1 санамж' in rew_tx and '+1 амь' in rew_tx and '+1 хамгаалалт' in rew_tx, rew_tx
    assert pg.evaluate("UBM.shopCount('hint')") == 2
    assert pg.evaluate("UBM.shopCount('heart')") == 1
    assert pg.evaluate("UBM.shopCount('freeze')") == 1
    pg.wait_for_function("__stub.fcloud['lvl'] && __stub.fcloud['lvl'].l === 5", timeout=4000)

    pg.evaluate("""() => {
      const g = UBM.groups()[0];
      const qs = UBMCore.round(g, UBMCore.pickRefs(g, [], 5, UBMCore.rng(42)), UBMCore.rng(42));
      UBM.startRound({ group: g, qs: qs, n: 5, mode: 'solo', tag: 'review', noPowers: true });
    }""")
    wait_round(pg)
    answer_line(pg)
    answer_line(pg)
    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_function("document.getElementById('levelEndGain').textContent === '+17 XP'", timeout=3000)
    assert pg.text_content('#levelEndLbl') == 'Түвшин 5 · 37/300'

    assert not errors, errors
    pg.context.close()


def narrow_and_guest(b):
    pg, errors = new_page(b, {'width': 360, 'height': 640}, True, extra=LEVEL_EXTRA)
    wait_round(pg)
    pg.wait_for_selector('#levelHud', timeout=3000)
    assert pg.evaluate("document.getElementById('hud').scrollWidth <= document.getElementById('hud').clientWidth")
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#levelHud')
    pg.wait_for_selector('#levelDlg:not([hidden])', timeout=2000)
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#levelX')

    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.evaluate(NO_HSCROLL)
    assert not errors, errors
    pg.context.close()

    pg2, errors2 = new_page(b, {'width': 390, 'height': 844}, False)
    wait_round(pg2)
    pg2.wait_for_selector('#levelHud', timeout=3000)
    answer_line(pg2)
    pg2.evaluate('UBM.endRound()')
    pg2.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg2.wait_for_function("document.getElementById('levelEndGain').textContent === '+30 XP'", timeout=3000)
    assert not errors2, errors2
    pg2.context.close()


def run():
    global BASE
    httpd = serve()
    BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            main_flow(b)
            narrow_and_guest(b)
            b.close()
    finally:
        httpd.shutdown()
    print('ok')


if __name__ == '__main__':
    run()
