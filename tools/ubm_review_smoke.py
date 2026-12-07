import functools
import http.server
import io
import json
import pathlib
import threading
import wave
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
LYRICS = json.loads(
    (ROOT / 'ugee-buu-mart' / 'lyrics-data.js').read_text().split('window.LYRICS=', 1)[1].rstrip(';\n ')
)
START_GID = '2ca00e15'
URL_A = 'https://audio-ssl.itunes.apple.com/fake/review-a.wav'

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

NO_HSCROLL = "document.documentElement.scrollWidth <= innerWidth && document.getElementById('app').scrollWidth <= innerWidth && [...document.querySelectorAll('*')].filter(e => !e.classList.contains('modes')).every(e => e.scrollLeft === 0) && (!document.getElementById('reviewDlg') || document.getElementById('reviewDlg').hidden || [...document.querySelectorAll('#reviewDlg, #reviewDlg *')].every(e => e.scrollWidth <= innerWidth && e.scrollLeft === 0))"


def tiny_wav():
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(8000)
        w.writeframes(b'\x00\x00' * 4000)
    return buf.getvalue()


WAV_BYTES = tiny_wav()


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(
        ('127.0.0.1', 0),
        functools.partial(Quiet, directory=str(ROOT)),
    )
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
        arg=before,
        timeout=4000,
    )


def wrong_tap(pg):
    pg.wait_for_function('(' + WRONG_TILE + ')() >= 0', timeout=2000)
    i = pg.evaluate(WRONG_TILE)
    assert i >= 0
    tap(pg, i)
    return i


def new_page(b, viewport, stub=True, query='', extra=None, media_js=''):
    ctx = b.new_context(viewport=viewport, device_scale_factor=2)
    ctx.add_init_script(AUTOSTART)
    if stub:
        ctx.add_init_script(STUB)
    if extra:
        ctx.add_init_script(extra)
    pg = ctx.new_page()
    pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body=media_js, content_type='application/javascript'))
    pg.route(URL_A, lambda r: r.fulfill(status=200, body=WAV_BYTES, content_type='audio/wav'))
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/ugee-buu-mart/index.html' + query)
    return pg, errors


SPY_AUDIO = """(() => {
  window.__revSpy = { musicStops: 0, plays: 0, pauses: 0 };
  const origPlay = HTMLMediaElement.prototype.play;
  const origPause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.play = function () {
    if (this.id !== 'bgm') window.__revSpy.plays++;
    return origPlay.apply(this, arguments);
  };
  HTMLMediaElement.prototype.pause = function () {
    if (this.id !== 'bgm') window.__revSpy.pauses++;
    return origPause.apply(this, arguments);
  };
  window.addEventListener('DOMContentLoaded', () => {
    if (window.UBM && typeof UBM.musicStop === 'function') {
      const origStop = UBM.musicStop;
      UBM.musicStop = function () {
        window.__revSpy.musicStops++;
        return origStop.apply(this, arguments);
      };
    }
  });
})();"""


def check_main_flow(b):
    start_group = next(g for g in LYRICS['groups'] if g['id'] == START_GID)
    songs_with_x = [s for s in start_group['songs'] if s.get('x')]
    song0 = songs_with_x[0]['t']
    ex0 = songs_with_x[0]['x'][0]
    song1 = songs_with_x[1]['t'] if len(songs_with_x) > 1 else songs_with_x[0]['t']
    ex1 = songs_with_x[1]['x'][0] if len(songs_with_x) > 1 else songs_with_x[0]['x'][1]

    media_js = 'window.MEDIA=' + json.dumps({'img': {}, 'pre': {START_GID: {song0: URL_A}}}) + ';'

    pg, errors = new_page(b, {'width': 390, 'height': 844}, extra=SPY_AUDIO, media_js=media_js)
    wait_round(pg)

    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=3000)
    mode_btn = pg.locator('#pkModes [data-mode="review"]')
    assert mode_btn.is_visible()
    assert mode_btn.text_content().strip() == 'Алдаанууд'
    mode_btn.click()

    pg.wait_for_selector('#reviewDlg:not([hidden])', timeout=3000)
    assert pg.text_content('#reviewT') == 'Алдаанууд'
    assert pg.text_content('#reviewList .review-empty') == 'Алдаа алга — гайхалтай!'
    assert pg.is_hidden('.review-foot')
    assert pg.evaluate(NO_HSCROLL)
    pg.wait_for_selector('#reviewDlg .sh .backPk', timeout=1000)
    pg.click('#reviewX')
    assert pg.is_hidden('#reviewDlg')

    pg.evaluate("""(args) => {
      const g = UBM.groupById(args.gid);
      const qs = UBM.roundFromIds(g, args.ids, 11);
      UBM.startRound({ group: g, qs: qs, n: 5, mode: 'solo' });
    }""", {'gid': START_GID, 'ids': [ex0[0], ex1[0]]})
    wait_round(pg)

    q0 = pg.evaluate('UBM.current()')
    assert q0['id'] == ex0[0]
    pg.click('#skipBtn')
    pg.wait_for_function("() => UBM.state().q === 1", timeout=4000)

    q1 = pg.evaluate('UBM.current()')
    assert q1['id'] == ex1[0]
    wrong_tap(pg)
    assert st(pg)['lives'] == 2
    wrong_tap(pg)
    assert st(pg)['lives'] == 1
    wrong_tap(pg)
    assert st(pg)['lives'] == 0
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=2000)
    pg.click('#reviveNo')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=5000)

    pg.wait_for_selector('#endActs [data-act="review"]', timeout=3000)
    act_text = pg.text_content('#endActs [data-act="review"]')
    assert act_text == 'Алдаагаа давтах (2)', act_text

    persisted = pg.evaluate("__stub.store['ubm:review']")
    assert [x['id'] for x in persisted] == [q1['id'], q0['id']], persisted

    pg.click('#endActs [data-act="review"]')
    pg.wait_for_selector('#reviewDlg:not([hidden])', timeout=3000)
    assert pg.text_content('#reviewT') == 'Алдаагаа давтах'
    assert pg.evaluate(NO_HSCROLL)

    cards = pg.evaluate("""() => [...document.querySelectorAll('#reviewList .review-card')].map(c => ({
      id: c.getAttribute('data-id'),
      song: c.querySelector('.review-song').textContent,
      singer: c.querySelector('.review-singer').textContent,
      prev: c.querySelector('.review-prev') ? c.querySelector('.review-prev').textContent : '',
      line: c.querySelector('.review-line').textContent,
      ans: [...c.querySelectorAll('.review-ans')].map(a => a.textContent),
      playHidden: c.querySelector('.review-play').hidden,
      playRect: c.querySelector('.review-play').getBoundingClientRect()
    }))""")
    assert len(cards) == 2, cards
    assert cards[0]['id'] == q0['id']
    assert cards[0]['song'] == q0['song']
    assert cards[0]['singer'] == start_group['name']
    assert cards[0]['prev'] == q0['prev']
    assert cards[0]['line'] == ' '.join(q0['shown'] + q0['answer'])
    assert cards[0]['ans'] == q0['answer']
    assert cards[0]['playHidden'] is False
    assert cards[0]['playRect']['width'] >= 40 and cards[0]['playRect']['height'] >= 40

    assert cards[1]['id'] == q1['id']
    assert cards[1]['line'] == ' '.join(q1['shown'] + q1['answer'])
    assert cards[1]['ans'] == q1['answer']
    if song1 != song0:
        assert cards[1]['playHidden'] is True

    pg.evaluate("window.__revSpy.musicStops = 0; window.__revSpy.plays = 0; window.__revSpy.pauses = 0;")
    pg.click('#reviewList .review-card[data-id="%s"] .review-play' % q0['id'])
    pg.wait_for_function("window.__revSpy.plays >= 1", timeout=2000)
    assert pg.evaluate("window.__revSpy.musicStops >= 1")
    assert 'is-playing' in pg.get_attribute('#reviewList .review-card[data-id="%s"] .review-play' % q0['id'], 'class')

    pg.click('#reviewX')
    assert pg.is_hidden('#reviewDlg')
    assert pg.evaluate("window.__revSpy.pauses >= 1")

    pg.click('#endActs [data-act="review"]')
    pg.wait_for_selector('#reviewDlg:not([hidden])', timeout=3000)
    assert pg.text_content('#reviewGo') == 'Эдгээрийг дахин тоглох'
    pg.click('#reviewGo')
    wait_round(pg)
    assert pg.is_hidden('#reviewDlg')
    s = st(pg)
    assert s['tag'] == 'review' and s['total'] == 2 and s['mode'] == 'solo', s
    assert pg.evaluate('UBM.current().id') == q0['id']

    answer_line(pg)
    pg.wait_for_function("() => (__stub.store['ubm:review'] || []).length === 1", timeout=3000)
    rem = pg.evaluate("__stub.store['ubm:review']")
    assert [x['id'] for x in rem] == [q1['id']], rem
    assert pg.evaluate('UBM.current().id') == q1['id']

    answer_line(pg)
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_function("() => (__stub.store['ubm:review'] || []).length === 0", timeout=3000)
    assert pg.locator('#endActs [data-act="review"]').count() == 0

    pg.click('#endModes [data-mode="review"]')
    pg.wait_for_selector('#reviewDlg:not([hidden])', timeout=3000)
    assert pg.text_content('#reviewList .review-empty') == 'Алдаа алга — гайхалтай!'
    assert pg.is_hidden('.review-foot')
    pg.click('#reviewX')

    assert not errors, errors
    pg.context.close()


def check_review_miss_stays_and_en_360(b):
    pg, errors = new_page(b, {'width': 360, 'height': 640}, query='?lang=en')
    wait_round(pg)

    assert pg.evaluate(NO_HSCROLL)
    pg.click('#chip')
    pg.wait_for_selector('#picker:not([hidden])', timeout=3000)
    mode_btn = pg.locator('#pkModes [data-mode="review"]')
    assert mode_btn.text_content().strip() == 'My mistakes'
    mode_btn.click()
    pg.wait_for_selector('#reviewDlg:not([hidden])', timeout=3000)
    assert pg.text_content('#reviewT') == 'My mistakes'
    assert pg.text_content('#reviewList .review-empty') == 'No mistakes yet — great job!'
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#reviewX')

    missed_id = pg.evaluate('UBM.current().id')
    wrong_tap(pg)
    wrong_tap(pg)
    wrong_tap(pg)
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=2000)
    pg.click('#reviveNo')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=5000)

    assert pg.text_content('#endActs [data-act="review"]') == 'Review mistakes (1)'
    pg.click('#endActs [data-act="review"]')
    pg.wait_for_selector('#reviewDlg:not([hidden])', timeout=3000)
    assert pg.text_content('#reviewT') == 'Review mistakes'
    assert pg.text_content('#reviewGo') == 'Practice these'
    assert pg.evaluate(NO_HSCROLL)
    assert pg.evaluate("document.getElementById('reviewX').getBoundingClientRect().height >= 40")
    assert pg.evaluate("document.getElementById('reviewGo').getBoundingClientRect().height >= 40")

    pg.click('#reviewGo')
    wait_round(pg)
    assert st(pg)['tag'] == 'review' and st(pg)['total'] == 1
    assert pg.evaluate('UBM.current().id') == missed_id

    wrong_tap(pg)
    wrong_tap(pg)
    wrong_tap(pg)
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=2000)
    pg.click('#reviveNo')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=5000)

    persisted = pg.evaluate("__stub.store['ubm:review']")
    assert len(persisted) == 1 and persisted[0]['id'] == missed_id, persisted

    pg.click('#endModes [data-mode="review"]')
    pg.wait_for_selector('#reviewDlg:not([hidden])', timeout=3000)
    assert pg.evaluate("document.querySelectorAll('#reviewList .review-card').length === 1")
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#reviewGo')
    wait_round(pg)
    answer_line(pg)
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    assert pg.evaluate("__stub.store['ubm:review']") == []

    assert not errors, errors
    pg.context.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    check_main_flow(browser)
    check_review_miss_stays_and_en_360(browser)
    browser.close()
httpd.shutdown()
print('UBM REVIEW SMOKE OK')
