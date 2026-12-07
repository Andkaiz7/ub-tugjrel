import functools
import http.server
import io
import json
import pathlib
import struct
import threading
import wave
import zlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
LYRICS = json.loads(
    (ROOT / 'ugee-buu-mart' / 'lyrics-data.js').read_text().split('window.LYRICS=', 1)[1].rstrip(';\n ')
)
START_GID = '2ca00e15'
PICK = '70357a81'
CHIP_PICK = '548ce743'
GUARANTEED_GID = '547916ab'
URL_IMG = 'https://is1-ssl.mzstatic.com/fake/a.jpg'
URL_A = 'https://audio-ssl.itunes.apple.com/fake/a.m4a'
URL_B = 'https://audio-ssl.itunes.apple.com/fake/b.m4a'
URL_C = 'https://audio-ssl.itunes.apple.com/fake/c.m4a'
PNG_BYTES = None
WAV_BYTES = None
BASE = ''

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

NO_HSCROLL = "document.getElementById('app').scrollWidth <= innerWidth && document.getElementById('guess').scrollWidth <= innerWidth && [...document.querySelectorAll('*')].every(e => e.scrollLeft === 0)"

HIDE = """h => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' });
  document.dispatchEvent(new Event('visibilitychange'));
}"""

EXTRA_STUB = """
(function () {
  var f = window.Usion && window.Usion.cloud && window.Usion.cloud.friends;
  if (!f) return;
  var origList = f.list;
  f.list = function (k) {
    if (k === 'guess') {
      window.__stub.calls.cloud.push({ op: 'friends.list', key: k });
      return Promise.resolve([
        { userId: 'u2', name: 'Бат', avatar: '', value: { s: 1320 }, updatedAt: 0 },
        { userId: 'u3', name: 'Сараа', avatar: '', value: { s: 640 }, updatedAt: 0 }
      ]);
    }
    return origList(k);
  };
})();
"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def wait_round(pg, timeout=3000):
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


def fake_png():
    global PNG_BYTES
    if PNG_BYTES is None:
        def chunk(tag, data):
            body = tag + data
            return struct.pack('!I', len(data)) + body + struct.pack('!I', zlib.crc32(body) & 0xffffffff)
        ihdr = struct.pack('!IIBBBBB', 1, 1, 8, 2, 0, 0, 0)
        idat = zlib.compress(b'\x00\x00\x00\x00')
        PNG_BYTES = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', idat) + chunk(b'IEND', b'')
    return PNG_BYTES


def fake_wav(sec=60):
    global WAV_BYTES
    if WAV_BYTES is None:
        buf = io.BytesIO()
        with wave.open(buf, 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(1)
            w.setframerate(8000)
            w.writeframes(b'\x80' * (8000 * sec))
        WAV_BYTES = buf.getvalue()
    return WAV_BYTES


def media_fixture(start_gid, all_pre=False):
    g_start = next(g for g in LYRICS['groups'] if g['id'] == start_gid)
    g_pick = next(g for g in LYRICS['groups'] if g['id'] == CHIP_PICK)
    g_other = next(g for g in LYRICS['groups'] if g['id'] == PICK)
    g_guar = next(g for g in LYRICS['groups'] if g['id'] == GUARANTEED_GID)
    start_titles = list(dict.fromkeys(s['t'] for s in g_start['songs']))
    no_pre_start = None if all_pre else start_titles[-1]
    pre_start = {t: URL_A for t in (start_titles if all_pre else start_titles[:-1])}
    pre_pick = {s['t']: URL_B for s in g_pick['songs']}
    pre_other = {s['t']: URL_C for s in g_other['songs']}
    guar_titles = list(dict.fromkeys(s['t'] for s in g_guar['songs']))
    no_pre_guar = guar_titles[-1]
    pre_guar = {t: URL_A for t in guar_titles[:-1]}
    data = {
        'img': {start_gid: URL_IMG},
        'pre': {start_gid: pre_start, CHIP_PICK: pre_pick, PICK: pre_other, GUARANTEED_GID: pre_guar},
    }
    js = 'window.MEDIA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';'
    return js, no_pre_start, no_pre_guar


def media_setup(js):
    png = fake_png()
    wav = fake_wav()
    def setup(pg):
        pg.route('**/ugee-buu-mart/media-data.js', lambda r: r.fulfill(status=200, body=js, content_type='application/javascript'))
        pg.route('https://is1-ssl.mzstatic.com/**', lambda r: r.fulfill(status=200, body=png, content_type='image/png'))
        pg.route(
            'https://audio-ssl.itunes.apple.com/**',
            lambda r: r.fulfill(
                status=200,
                body=wav,
                headers={'access-control-allow-origin': '*', 'content-type': 'audio/wav'},
            ),
        )
    return setup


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


def check_targets(pg, sel):
    ok = pg.evaluate("""s => [...document.querySelectorAll(s)].every(e => {
      const r = e.getBoundingClientRect();
      return r.width >= 40 && r.height >= 40;
    })""", sel)
    assert ok, 'tap target < 40px for ' + sel


def main_flow(b):
    js, _, _ = media_fixture(START_GID, all_pre=True)
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, extra=EXTRA_STUB, setup=media_setup(js))
    wait_round(pg)
    assert pg.evaluate("UBM.state().groupId") == START_GID

    pg.click('#chip')
    pg.wait_for_selector('#pkModes [data-mode="guess"]', timeout=3000)
    assert pg.text_content('#pkModes [data-mode="guess"]').strip() == 'Дуу таах'
    pg.click('#pkModes [data-mode="guess"]')

    pg.wait_for_selector('#guess:not([hidden])', timeout=3000)
    assert pg.is_visible('#guessStart')
    assert pg.text_content('.guess-intro-nm') == 'Хурд'
    assert pg.evaluate(NO_HSCROLL)
    check_targets(pg, '#guessIntroX, #guessStart')

    pg.click('#guessStart')
    pg.wait_for_selector('#guessOpts .guess-opt', timeout=3000)
    assert pg.evaluate("!UBM.music().playing")
    st = pg.evaluate('UBMGuess.state()')
    assert st['q'] == 0 and st['total'] == 10 and st['lives'] == 3 and st['score'] == 0, st
    assert pg.text_content('#guessProg') == '1/10'
    assert pg.evaluate("document.querySelectorAll('#guessOpts .guess-opt').length") == 4
    check_targets(pg, '#guessPlayX, #guessReplay, #guessOpts .guess-opt')
    assert pg.evaluate(NO_HSCROLL)

    pg.wait_for_function("document.querySelector('.guess-eq.on') !== null", timeout=3000)
    pg.evaluate(HIDE, True)
    pg.wait_for_function("document.querySelector('.guess-eq.on') === null", timeout=2000)
    pg.evaluate(HIDE, False)
    pg.wait_for_function("document.querySelector('.guess-eq.on') !== null", timeout=3000)

    pg.click('#guessReplay')
    pg.wait_for_function("document.querySelector('.guess-eq.on') !== null", timeout=3000)

    prev_score = 0
    for idx in range(10):
        pg.wait_for_function("i => UBMGuess.state().q === i", arg=idx, timeout=4000)
        assert pg.text_content('#guessProg') == ('%d/10' % (idx + 1))
        ans = pg.evaluate('UBMGuess.state().answer')
        assert ans
        opt_idx = pg.evaluate("""a => {
          const btns = [...document.querySelectorAll('#guessOpts .guess-opt')];
          return btns.findIndex(b => b.querySelector('.guess-opt-t').textContent === a);
        }""", ans)
        assert opt_idx >= 0, ans
        pg.click('#guessOpts .guess-opt[data-idx="%d"]' % opt_idx)
        pg.wait_for_function("p => UBMGuess.state().score > p", arg=prev_score, timeout=2000)
        prev_score = pg.evaluate('UBMGuess.state().score')

    pg.wait_for_selector('#guessResScore:not([hidden])', timeout=4000)
    assert pg.is_visible('#guessAgain') and pg.is_visible('#guessBack')
    assert pg.text_content('#guessResScore') == str(prev_score)
    assert pg.text_content('#guessResCorrect').startswith('10/10')
    assert pg.evaluate("__stub.store['ubm:guess:best']") == prev_score
    pg.wait_for_function("__stub.fcloud['guess'] && __stub.fcloud['guess'].s === %d" % prev_score, timeout=3000)
    pg.wait_for_function("document.querySelector('#guessFriends .guess-flist').textContent.indexOf('Бат') >= 0", timeout=3000)
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#guessAgain')
    pg.wait_for_selector('#guessOpts .guess-opt', timeout=3000)
    st = pg.evaluate('UBMGuess.state()')
    assert st['q'] == 0 and st['score'] == 0 and st['lives'] == 3, st

    for lose_i in range(3):
        pg.wait_for_function("i => UBMGuess.state().q === i", arg=lose_i, timeout=4000)
        ans = pg.evaluate('UBMGuess.state().answer')
        wrong_idx = pg.evaluate("""a => {
          const btns = [...document.querySelectorAll('#guessOpts .guess-opt')];
          return btns.findIndex(b => b.querySelector('.guess-opt-t').textContent !== a);
        }""", ans)
        assert wrong_idx >= 0
        pg.click('#guessOpts .guess-opt[data-idx="%d"]' % wrong_idx)
        pg.wait_for_function("l => UBMGuess.state().lives === l", arg=2 - lose_i, timeout=2000)
        assert pg.evaluate("document.querySelectorAll('#guessOpts .guess-opt.ok').length") == 1
        assert pg.evaluate("document.querySelectorAll('#guessOpts .guess-opt.bad').length") == 1

    pg.wait_for_selector('#guessResScore:not([hidden])', timeout=4000)
    assert pg.evaluate('UBMGuess.state().lives') == 0

    pg.click('#guessBack')
    pg.wait_for_function("document.getElementById('guess').hidden === true", timeout=3000)
    assert pg.evaluate("UBM.state().screen === 'round' && !UBM.state().over")

    assert not errors, errors


def compact_and_error_flow(b):
    js, _, _ = media_fixture(START_GID, all_pre=True)
    pg, errors = new_page(b, {'width': 360, 'height': 640}, True, setup=media_setup(js))
    wait_round(pg)

    pg.unroute('https://audio-ssl.itunes.apple.com/**')
    pg.route('https://audio-ssl.itunes.apple.com/**', lambda r: r.fulfill(status=500, body=b''))

    pg.click('#chip')
    pg.wait_for_selector('#pkModes [data-mode="guess"]', timeout=3000)
    pg.click('#pkModes [data-mode="guess"]')
    pg.wait_for_selector('#guessStart:not([hidden])', timeout=3000)
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#guessStart')
    pg.wait_for_selector('#guessErr:not([hidden])', timeout=5000)
    assert pg.is_visible('#guessRetry')
    assert pg.evaluate(NO_HSCROLL)

    pg.click('#guessErrX')
    pg.wait_for_function("document.getElementById('guess').hidden === true", timeout=2000)

    filtered = [e for e in errors if '500' not in e and 'Failed to load resource' not in e]
    assert not filtered, filtered


def end_mode_and_en_flow(b):
    js, _, _ = media_fixture(START_GID, all_pre=True)
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, query='?lang=en', extra=EXTRA_STUB, setup=media_setup(js))
    wait_round(pg)
    for _ in range(3):
        wrong_tap(pg)
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=2000)
    pg.click('#reviveNo')
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=4000)
    pg.wait_for_selector('#endModes [data-mode="guess"]', timeout=3000)
    assert pg.text_content('#endModes [data-mode="guess"]').strip() == 'Guess the song'
    pg.click('#endModes [data-mode="guess"]')
    pg.wait_for_selector('#guessStart:not([hidden])', timeout=3000)
    assert pg.text_content('#guessStart') == 'Start'
    pg.click('#guessIntroX')
    wait_round(pg)
    assert pg.evaluate("!UBM.state().over")
    assert not errors, errors


if __name__ == '__main__':
    srv = serve()
    BASE = 'http://127.0.0.1:%d' % srv.server_address[1]
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            main_flow(browser)
            compact_and_error_flow(browser)
            end_mode_and_en_flow(browser)
            browser.close()
        print('ubm_guess_smoke ok')
    finally:
        srv.shutdown()
