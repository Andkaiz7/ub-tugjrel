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

NO_HSCROLL = "document.getElementById('app').scrollWidth <= innerWidth && document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('*')].every(e => e.classList.contains('modes') || e.scrollLeft === 0)"
NO_DLG_HSCROLL = "(() => { const d = document.getElementById('remindDlg'); if (!d || d.hidden) return true; const s = d.querySelector('.sheet'); const b = d.querySelector('.remind-body'); return d.scrollWidth <= innerWidth && s.scrollWidth <= s.clientWidth + 1 && b.scrollWidth <= b.clientWidth + 1; })()"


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


def make_extra(grant_default=True):
    return """(() => {
      window.__remindPermLog = [];
      window.__remindGrant = %s;
      window.__remindToken = 'tok-remind-1';
      window.Usion.config = Object.assign({}, window.Usion.config || {}, {
        apiUrl: 'https://api.test',
        serviceId: 'service-test'
      });
      window.Usion.user.getToken = function () {
        return window.__remindToken;
      };
      window.Usion.permissions = {
        request: function (perms, opts) {
          window.__remindPermLog.push({ perms: perms, opts: opts });
          return Promise.resolve({
            granted: !!window.__remindGrant,
            permissions: { notifications: !!window.__remindGrant }
          });
        },
        query: function () {
          return Promise.resolve({ notifications: !!window.__remindGrant });
        }
      };
    })();""" % ('true' if grant_default else 'false')


def make_api_mock():
    state = {
        'sub': {
            'service_id': 'service-test',
            'enabled': False,
            'decided': False,
            'locale': 'mn',
            'permission_granted': True,
            'muted': False,
            'configured': True,
            'next_run_at': None,
            'schedule': {'hour_utc': 11, 'minute_utc': 0}
        },
        'requests': [],
        'mode': 'ok'
    }

    def attach(pg):
        def handler(route):
            req = route.request
            if req.method == 'OPTIONS':
                route.fulfill(
                    status=204,
                    headers={
                        'access-control-allow-origin': '*',
                        'access-control-allow-methods': 'GET, PUT, OPTIONS',
                        'access-control-allow-headers': 'authorization, content-type'
                    }
                )
                return

            auth = req.headers.get('authorization', '')
            body_raw = req.post_data or ''
            body = json.loads(body_raw) if body_raw else None
            state['requests'].append({'method': req.method, 'auth': auth, 'body': body})

            if not auth.startswith('Bearer ') or len(auth) <= 7:
                route.fulfill(
                    status=401,
                    body=json.dumps({'detail': {'code': 'NOT_AUTHENTICATED', 'message': 'Auth required'}}),
                    headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}
                )
                return

            if state['mode'] == 'not_configured':
                route.fulfill(
                    status=403,
                    body=json.dumps({'detail': {'code': 'NOT_CONFIGURED', 'message': 'Not configured'}}),
                    headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}
                )
                return

            if state['mode'] == 'unavailable':
                route.fulfill(
                    status=503,
                    body=json.dumps({'detail': {'code': 'UNAVAILABLE', 'message': 'Unavailable'}}),
                    headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}
                )
                return

            if req.method == 'PUT':
                if state['mode'] == 'conflict':
                    route.fulfill(
                        status=409,
                        body=json.dumps({'detail': {'code': 'CONFLICT', 'message': 'Conflict'}}),
                        headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}
                    )
                    return
                enabled = bool(body and body.get('enabled'))
                locale = (body and body.get('locale')) or 'mn'
                state['sub']['enabled'] = enabled
                state['sub']['decided'] = True
                state['sub']['locale'] = locale
                state['sub']['next_run_at'] = '2026-12-06T11:00:00Z' if enabled else None

            route.fulfill(
                status=200,
                body=json.dumps(state['sub']),
                headers={'access-control-allow-origin': '*', 'content-type': 'application/json'}
            )

        pg.route('https://api.test/services/service-test/reminders/daily', handler)

    return state, attach


def finish_round_to_end(pg):
    pg.evaluate('UBM.endRound()')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)


def main_remind_flow(b):
    api, attach = make_api_mock()
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=make_extra(True), setup=attach)
    wait_round(pg)

    finish_round_to_end(pg)
    pg.wait_for_timeout(150)
    assert pg.locator('#remindCard').count() == 0
    pg.wait_for_selector('#endModes [data-mode="remind"]', state='visible', timeout=3000)
    assert pg.evaluate("document.querySelector('#endModes [data-mode=\"remind\"]').getBoundingClientRect().height") >= 40

    pg.click('#again')
    wait_round(pg)
    finish_round_to_end(pg)

    pg.wait_for_selector('#remindCard', timeout=4000)
    card_text = pg.text_content('#remindCard')
    assert 'Streak-ээ хадгалахад туслах уу?' in card_text
    assert 'Өдөр бүр орой сануулна' in card_text
    assert pg.text_content('#remindCardOn') == 'Асаах'
    assert pg.text_content('#remindCardLater') == 'Дараа'
    assert pg.evaluate("document.getElementById('remindCardOn').getBoundingClientRect().height") >= 40
    assert pg.evaluate("document.getElementById('remindCardLater').getBoundingClientRect().height") >= 40
    assert pg.evaluate(NO_HSCROLL)
    assert pg.evaluate(NO_DLG_HSCROLL)

    pg.click('#remindCardLater')
    pg.wait_for_selector('#remindCard', state='detached', timeout=4000)
    put_reqs = [r for r in api['requests'] if r['method'] == 'PUT']
    assert len(put_reqs) == 1
    assert put_reqs[0]['auth'] == 'Bearer tok-remind-1'
    assert put_reqs[0]['body'] == {'enabled': False, 'locale': 'mn'}
    assert api['sub']['decided'] is True
    assert api['sub']['enabled'] is False

    pg.click('#again')
    wait_round(pg)
    finish_round_to_end(pg)
    pg.wait_for_timeout(150)
    assert pg.locator('#remindCard').count() == 0

    pg.reload()
    wait_round(pg)
    finish_round_to_end(pg)
    pg.wait_for_timeout(150)
    assert pg.locator('#remindCard').count() == 0

    pg.click('#endModes [data-mode="remind"]')
    pg.wait_for_selector('#remindDlg:not([hidden])', timeout=3000)
    pg.wait_for_selector('#remindToggleCard:not([hidden])', timeout=3000)
    assert 'Орой 19:00 цагт streak-ээ бүү мартаарай гэж нэг удаа сануулна' in pg.text_content('#remindDlg')
    assert pg.get_attribute('#remindToggle', 'aria-checked') == 'false'
    assert pg.is_hidden('#remindNext')
    assert pg.evaluate("document.getElementById('remindToggle').getBoundingClientRect().height") >= 40
    assert pg.evaluate(NO_HSCROLL)
    assert pg.evaluate(NO_DLG_HSCROLL)

    pg.evaluate("window.__remindToken = 'tok-remind-2'")
    pg.click('#remindToggle')
    pg.wait_for_function("document.getElementById('remindToggle').getAttribute('aria-checked') === 'true'", timeout=4000)
    assert pg.evaluate("window.__remindPermLog.length") == 1
    assert pg.evaluate("window.__remindPermLog[0].perms") == ['notifications']
    assert pg.is_visible('#remindNext')
    expected_local = pg.evaluate("""() => {
      const d = new Date('2026-12-06T11:00:00Z');
      const p = n => n < 10 ? '0' + n : String(n);
      return p(d.getHours()) + ':' + p(d.getMinutes());
    }""")
    assert expected_local in pg.text_content('#remindNext')
    put_reqs = [r for r in api['requests'] if r['method'] == 'PUT']
    assert put_reqs[-1]['auth'] == 'Bearer tok-remind-2'
    assert put_reqs[-1]['body'] == {'enabled': True, 'locale': 'mn'}

    pg.click('#remindToggle')
    pg.wait_for_function("document.getElementById('remindToggle').getAttribute('aria-checked') === 'false'", timeout=4000)
    assert pg.evaluate("window.__remindPermLog.length") == 1
    put_reqs = [r for r in api['requests'] if r['method'] == 'PUT']
    assert put_reqs[-1]['body'] == {'enabled': False, 'locale': 'mn'}
    assert pg.is_hidden('#remindNext')

    pg.click('#remindX')
    assert pg.is_hidden('#remindDlg')
    assert not errors, errors
    pg.context.close()


def denied_and_errors_flow(b):
    api, attach = make_api_mock()
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=make_extra(False), setup=attach)
    wait_round(pg)

    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    pg.wait_for_selector('#pkModes [data-mode="remind"]', state='visible', timeout=3000)
    pg.click('#pkModes [data-mode="remind"]')
    pg.wait_for_selector('#remindDlg:not([hidden])', timeout=3000)
    pg.wait_for_selector('#remindToggleCard:not([hidden])', timeout=3000)
    assert pg.locator('#remindDlg .backPk').count() == 1

    pg.click('#remindToggle')
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('зөвшөөрөл') >= 0", timeout=4000)
    assert pg.evaluate("window.__remindPermLog.length") == 1
    assert pg.get_attribute('#remindToggle', 'aria-checked') == 'false'
    assert [r for r in api['requests'] if r['method'] == 'PUT'] == []

    pg.evaluate("window.__remindGrant = true")
    api['mode'] = 'conflict'
    pg.click('#remindToggle')
    pg.wait_for_function("document.getElementById('remindNote').textContent.indexOf('давхацлаа') >= 0", timeout=4000)
    assert pg.get_attribute('#remindToggle', 'aria-checked') == 'false'

    api['mode'] = 'unavailable'
    pg.click('#remindX')
    pg.click('#chip')
    pg.click('#pkModes [data-mode="remind"]')
    pg.wait_for_selector('#remindState.is-error:not([hidden])', timeout=3000)
    assert 'түр ажиллахгүй' in pg.text_content('#remindStateTx')
    assert pg.is_visible('#remindRetry')
    assert pg.is_hidden('#remindToggleCard')

    api['mode'] = 'ok'
    pg.click('#remindRetry')
    pg.wait_for_selector('#remindToggleCard:not([hidden])', timeout=3000)
    assert pg.is_hidden('#remindState')

    api['mode'] = 'not_configured'
    pg.click('#remindX')
    pg.click('#chip')
    pg.click('#pkModes [data-mode="remind"]')
    pg.wait_for_selector('#remindDlg:not([hidden])', timeout=3000)
    pg.wait_for_selector('#remindState.is-unconfigured:not([hidden])', timeout=3000)
    assert 'тохируулаагүй' in pg.text_content('#remindStateTx')
    assert pg.is_hidden('#remindToggleCard')

    pg.click('#remindX')
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    assert pg.is_hidden('#pkModes [data-mode="remind"]')

    js_errors = [e for e in errors if not e.startswith('Failed to load resource: the server responded with a status of ')]
    assert not js_errors, js_errors
    pg.context.close()


def english_and_user_switch_flow(b):
    api, attach = make_api_mock()
    pg, errors = new_page(b, {'width': 360, 'height': 640}, True, query='?lang=en', extra=make_extra(True), setup=attach)
    wait_round(pg)
    finish_round_to_end(pg)
    pg.click('#again')
    wait_round(pg)
    finish_round_to_end(pg)

    pg.wait_for_selector('#remindCard', timeout=4000)
    assert 'Keep your streak alive?' in pg.text_content('#remindCard')
    assert pg.text_content('#remindCardOn') == 'Turn on'
    assert pg.text_content('#remindCardLater') == 'Later'

    pg.click('#endModes [data-mode="remind"]')
    pg.wait_for_selector('#remindDlg:not([hidden])', timeout=3000)
    pg.wait_for_selector('#remindToggleCard:not([hidden])', timeout=3000)
    assert 'Daily reminder' in pg.text_content('#remindDlg')
    pg.click('#remindX')

    assert not errors, errors
    pg.context.close()


def server_unconfigured_flow(b):
    api, attach = make_api_mock()
    api['mode'] = 'not_configured'
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=make_extra(False), setup=attach)
    wait_round(pg)
    pg.wait_for_function("window.__remindPermLog !== undefined", timeout=2000)
    pg.wait_for_timeout(600)
    assert any(r['method'] == 'GET' for r in api['requests'])
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    assert pg.is_hidden('#pkModes [data-mode="remind"]')
    js_errors = [e for e in errors if not e.startswith('Failed to load resource: the server responded with a status of ')]
    assert not js_errors, js_errors
    pg.context.close()


def missing_config_and_small_viewport_flow(b):
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True)
    wait_round(pg)
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=2000)
    assert pg.is_hidden('#pkModes [data-mode="remind"]')
    pg.click('#pkX')

    finish_round_to_end(pg)
    pg.wait_for_timeout(150)
    assert pg.is_hidden('#endModes [data-mode="remind"]')
    assert pg.locator('#remindCard').count() == 0
    assert not errors, errors
    pg.context.close()

    api2, attach2 = make_api_mock()
    pg2, errors2 = new_page(b, {'width': 360, 'height': 640}, True, extra=make_extra(True), setup=attach2)
    wait_round(pg2)
    finish_round_to_end(pg2)
    pg2.click('#again')
    wait_round(pg2)
    finish_round_to_end(pg2)
    pg2.wait_for_selector('#remindCard', timeout=4000)
    assert pg2.evaluate(NO_HSCROLL)
    assert pg2.evaluate(NO_DLG_HSCROLL)

    pg2.click('#endModes [data-mode="remind"]')
    pg2.wait_for_selector('#remindDlg:not([hidden])', timeout=3000)
    pg2.wait_for_selector('#remindToggleCard:not([hidden])', timeout=3000)
    assert pg2.evaluate(NO_HSCROLL)
    assert pg2.evaluate(NO_DLG_HSCROLL)

    pg2.click('#remindX')
    pg2.click('#remindCardOn')
    pg2.wait_for_selector('#remindCard', state='detached', timeout=4000)
    assert api2['sub']['enabled'] is True
    assert pg2.evaluate(NO_HSCROLL)
    assert pg2.evaluate(NO_DLG_HSCROLL)

    assert not errors2, errors2
    pg2.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    main_remind_flow(browser)
    denied_and_errors_flow(browser)
    server_unconfigured_flow(browser)
    missing_config_and_small_viewport_flow(browser)
    english_and_user_switch_flow(browser)
    browser.close()
httpd.shutdown()
print('UBM REMIND SMOKE OK')
