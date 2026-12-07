import functools
import http.server
import json
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
LYRICS = json.loads(
    (ROOT / 'ugee-buu-mart' / 'lyrics-data.js').read_text().split('window.LYRICS=', 1)[1].rstrip(';\n ')
)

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

SFX_SPY = """(() => {
  const origToast = [];
  window.__colSpy = { osc: [], toasts: origToast };
  const OrigAC = window.AudioContext || window.webkitAudioContext;
  if (OrigAC) {
    class SpyAC extends OrigAC {
      createOscillator() {
        const o = super.createOscillator();
        const origSet = o.frequency.setValueAtTime.bind(o.frequency);
        o.frequency.setValueAtTime = (v, t) => {
          window.__colSpy.osc.push(Math.round(v));
          return origSet(v, t);
        };
        return o;
      }
    }
    window.AudioContext = SpyAC;
    window.webkitAudioContext = SpyAC;
  }
})();"""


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


def new_page(b, viewport, query='', extra=None):
    ctx = b.new_context(viewport=viewport, device_scale_factor=2)
    ctx.add_init_script(AUTOSTART)
    ctx.add_init_script(STUB)
    if extra:
        ctx.add_init_script(extra)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body='', content_type='application/javascript'))
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/ugee-buu-mart/index.html' + query)
    return pg, errors


def check_collection_flow(b):
    non_pack = [g for g in LYRICS['groups'] if not g.get('pack')]
    mn_count = sum(1 for g in non_pack if not g.get('intl'))
    intl_count = sum(1 for g in non_pack if g.get('intl'))
    small_singer = '8fffeafa'
    mix_other = 'ede6f4fe'

    pg, errors = new_page(b, {'width': 390, 'height': 844}, extra=SFX_SPY)
    wait_round(pg)
    assert st(pg)['mode'] == 'solo' and st(pg)['q'] == 0

    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=3000)
    mode_btn = pg.locator('#pkModes [data-mode="collection"]')
    assert mode_btn.is_visible()
    assert mode_btn.text_content().strip() == 'Цуглуулга'
    mode_btn.click()

    pg.wait_for_selector('#colDlg:not([hidden])', timeout=3000)
    assert pg.is_hidden('#picker')
    assert pg.text_content('#colT') == 'Цуглуулга'
    assert pg.evaluate(NO_HSCROLL)

    tab_texts = pg.evaluate("[...document.querySelectorAll('#colTabs .colTab')].map(e => ({t: e.textContent, h: e.getBoundingClientRect().height}))")
    assert [x['t'] for x in tab_texts] == ['Бүгд', 'Монгол', 'Гадаад', 'Эхэлсэн'], tab_texts
    assert all(x['h'] >= 40 for x in tab_texts), tab_texts
    assert pg.evaluate("document.getElementById('colQ').getBoundingClientRect().height >= 40")
    assert pg.evaluate("document.getElementById('colX').getBoundingClientRect().height >= 40")

    pg.wait_for_function("document.querySelectorAll('#colList .colRow[data-loaded=\"1\"]').length >= 1", timeout=3000)
    total_rows = pg.evaluate("document.querySelectorAll('#colList .colRow').length")
    loaded_initial = pg.evaluate("document.querySelectorAll('#colList .colRow[data-loaded=\"1\"]').length")
    assert total_rows == len(non_pack), (total_rows, len(non_pack))
    assert 1 <= loaded_initial < 40, loaded_initial

    pg.evaluate("document.getElementById('colList').scrollTop = 2500")
    pg.wait_for_function("n => document.querySelectorAll('#colList .colRow[data-loaded=\"1\"]').length > n", arg=loaded_initial, timeout=3000)

    pg.click('#colTabs [data-tab="mn"]')
    assert pg.evaluate("document.querySelectorAll('#colList .colRow').length") == mn_count
    pg.click('#colTabs [data-tab="intl"]')
    assert pg.evaluate("document.querySelectorAll('#colList .colRow').length") == intl_count
    pg.click('#colTabs [data-tab="started"]')
    assert pg.evaluate("document.querySelectorAll('#colList .colRow').length") >= 1
    pg.click('#colTabs [data-tab="all"]')

    pg.fill('#colQ', 'Blah')
    pg.wait_for_function("document.querySelectorAll('#colList .colRow').length === 1", timeout=3000)
    row_rect = pg.evaluate("document.querySelector('#colList .colRow').getBoundingClientRect()")
    assert row_rect['height'] >= 40, row_rect
    pg.click('#colList .colRow[data-gid="%s"]' % small_singer)

    pg.wait_for_function("gid => UBM.state().screen === 'round' && UBM.state().groupId === gid", arg=small_singer, timeout=4000)
    assert pg.is_hidden('#colDlg')
    assert st(pg)['total'] == 10

    for _ in range(3):
        answer_line(pg)
    pg.wait_for_function("id => (__stub.store['ubm:seen:' + id] || []).length >= 4", arg=small_singer, timeout=3000)

    pg.evaluate("window.__colSpy.osc.length = 0; UBM.endRound();")
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('🥉 Хүрэл: Blah') >= 0", timeout=3000)
    pg.wait_for_function("(__stub.store['ubm:collection:badges'] || {})['%s'] === 'bronze'" % small_singer, timeout=3000)
    assert 1760 in pg.evaluate("window.__colSpy.osc") or 880 in pg.evaluate("window.__colSpy.osc")

    end_mode = pg.locator('#endModes [data-mode="collection"]')
    assert end_mode.is_visible()
    end_mode.click()
    pg.wait_for_selector('#colDlg:not([hidden])', timeout=3000)
    pg.fill('#colQ', 'Blah')
    pg.wait_for_function("document.querySelector('#colList .colRow[data-gid=\"%s\"]').getAttribute('data-loaded') === '1'" % small_singer, timeout=3000)
    row_info = pg.evaluate("""gid => {
      const r = document.querySelector('#colList .colRow[data-gid="' + gid + '"]');
      return {
        badge: r.getAttribute('data-badge'),
        badgeText: r.querySelector('.colBadge').textContent,
        count: r.querySelector('.colCount').textContent,
        pct: r.querySelector('.colPct').textContent,
        pillBronze: document.querySelector('#colSum .colPill[data-badge="bronze"] .colPillN').textContent
      };
    }""", small_singer)
    assert row_info['badge'] == 'bronze' and row_info['badgeText'] == '🥉', row_info
    assert row_info['count'] == '4/13' and row_info['pct'] == '30%', row_info
    assert row_info['pillBronze'] == '1', row_info

    pg.click('#colX')
    assert pg.is_hidden('#colDlg')

    pg.evaluate("""gid => {
      const g = UBM.groupById(gid);
      const qs = UBM.roundFromIds(g, g.songs[0].x.slice(0, 1).map(x => x[0]), 1);
      UBM.startRound({ group: g, qs: qs, n: 5, mode: 'solo' });
    }""", small_singer)
    wait_round(pg)
    pg.evaluate("""() => {
      const t = document.getElementById('toast');
      t.classList.remove('show');
      t.textContent = '';
      t.hidden = true;
      UBM.endRound();
    }""")
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=3000)
    pg.wait_for_timeout(300)
    assert 'Хүрэл' not in (pg.text_content('#toast') or '')

    pg.evaluate("""(ids) => {
      const g = UBM.groupById(ids.a + '+' + ids.b);
      const r = UBMCore.rng(7);
      const qs = UBMCore.round(g, UBMCore.pickRefs(g, [], 10, r), r);
      UBM.startRound({ group: g, qs: qs, n: 10, mode: 'solo' });
    }""", {'a': small_singer, 'b': mix_other})
    wait_round(pg)
    for _ in range(9):
        answer_line(pg)
    pg.wait_for_function("() => UBM.state().q === 9", timeout=3000)
    pg.evaluate("UBM.endRound()")
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=3000)
    pg.wait_for_function("() => { const b = __stub.store['ubm:collection:badges'] || {}; return !!b['%s'] && !!b['%s']; }" % (small_singer, mix_other), timeout=4000)
    badges = pg.evaluate("__stub.store['ubm:collection:badges']")
    assert badges[small_singer] in ('silver', 'gold', 'crown'), badges
    assert badges[mix_other] in ('bronze', 'silver', 'gold', 'crown'), badges

    assert not errors, errors
    pg.context.close()


def check_responsive_and_en(b):
    pg, errors = new_page(b, {'width': 360, 'height': 640}, query='?lang=en')
    wait_round(pg)
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=3000)
    btn = pg.locator('#pkModes [data-mode="collection"]')
    assert btn.text_content().strip() == 'Collection'
    btn.click()
    pg.wait_for_selector('#colDlg:not([hidden])', timeout=3000)
    assert pg.text_content('#colT') == 'Collection'
    tabs = pg.evaluate("[...document.querySelectorAll('#colTabs .colTab')].map(e => e.textContent)")
    assert tabs == ['All', 'Mongolian', 'International', 'Started'], tabs
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#colTabs [data-tab="started"]')
    assert pg.evaluate(NO_HSCROLL)
    pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))")
    assert pg.is_hidden('#colDlg')
    assert not errors, errors
    pg.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    check_collection_flow(browser)
    check_responsive_and_en(browser)
    browser.close()
httpd.shutdown()
print('UBM COLLECTION SMOKE OK')
