import functools
import http.server
import json
import pathlib
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
STUB = (ROOT / 'tools' / 'ubm-stub.js').read_text()
AUTOSTART = (ROOT / 'tools' / 'ubm-autostart.js').read_text()
BASE = ''

WRONG_TILE = """() => {
  const q = UBM.current();
  const want = UBMCore.norm(q.answer[document.querySelectorAll('#line .slot.on').length]);
  const b = [...document.querySelectorAll('#tray .tile')].find(x => !x.classList.contains('used') && !x.classList.contains('bad') && UBMCore.norm(x.textContent) !== want);
  return b ? +b.dataset.i : -1;
}"""

TILE_FOR = """w => {
  const b = [...document.querySelectorAll('#tray .tile')].find(x => !x.classList.contains('used') && x.textContent === w);
  return b ? +b.dataset.i : -1;
}"""

NO_HSCROLL = "document.getElementById('app').scrollWidth <= innerWidth && [...document.querySelectorAll('*')].every(e => e.scrollLeft === 0)"

SOCIAL_PATCH = """(() => {
  const calls = window.__stub.calls;
  calls.socialShare = [];
  calls.feedShare = [];
  let navCb = null;
  const qp = new URLSearchParams(location.search);
  const cpath = qp.get('cpath') || '';
  const noFeed = qp.get('nofeed') === '1';
  const noShare = qp.get('noshare') === '1';
  window.__socialMock = { shareMode: 'ok', feedMode: 'ok' };
  const origLp = Usion.getLaunchParams;
  Usion.getLaunchParams = function () {
    const lp = origLp ? origLp() : { path: '', mode: 'single', roomId: null };
    if (cpath) lp.path = cpath;
    return lp;
  };
  Usion.onHostNavigate = function (cb) {
    navCb = cb;
    return function () { if (navCb === cb) navCb = null; };
  };
  window.__fireHostNav = function (p) {
    if (navCb) navCb(typeof p === 'string' ? { path: p } : p);
  };
  if (!noShare) {
    Usion.share = function (type, data) {
      calls.socialShare.push({ type: type, data: data });
      const m = window.__socialMock.shareMode;
      if (m === 'cancel') return Promise.reject({ code: 'CANCELLED' });
      if (m === 'err') return Promise.reject({ code: 'UNKNOWN' });
      return Promise.resolve({ success: true });
    };
  }
  if (!noFeed) {
    const noFeedImg = qp.get('nofeedimg') === '1';
    Usion.canShareToFeed = function (kind) {
      return !kind || (!noFeedImg && kind === 'image');
    };
    Usion.shareToFeed = function (type, data) {
      calls.feedShare.push({ type: type, data: data });
      const m = window.__socialMock.feedMode;
      if (m === 'cancel') return Promise.reject({ code: 'CANCELLED' });
      if (m === 'rate') return Promise.reject({ code: 'RATE_LIMITED' });
      if (m === 'err') return Promise.reject({ code: 'UNKNOWN' });
      return Promise.resolve({ success: true, postId: 'p_1' });
    };
  }
})();"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    class Server(http.server.ThreadingHTTPServer):
        request_queue_size = 64
    httpd = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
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


def new_page(b, viewport, stub=True, query='', extra=None):
    ctx = b.new_context(viewport=viewport, device_scale_factor=2)
    ctx.add_init_script(AUTOSTART)
    if stub:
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


def finish_by_wrong_taps(pg, revive_dismiss=True):
    while st(pg)['screen'] == 'round':
        if revive_dismiss and pg.is_visible('#reviveDlg'):
            pg.click('#reviveNo')
            break
        if st(pg)['lives'] <= 0:
            break
        wrong_tap(pg)
        pg.wait_for_timeout(120)
        if revive_dismiss and pg.is_visible('#reviveDlg'):
            pg.click('#reviveNo')
            break
    pg.wait_for_function("UBM.state().screen === 'end'", timeout=5000)


def test_solo_share_and_feed(b):
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, '', SOCIAL_PATCH)
    wait_round(pg)
    assert pg.evaluate(NO_HSCROLL), 'no horizontal scroll on round'

    first_id = pg.evaluate('UBM.current().id')
    gid = st(pg)['groupId']
    answer_line(pg)
    finish_by_wrong_taps(pg, revive_dismiss=True)

    pg.wait_for_selector('#endActs [data-act="challenge"]', timeout=3000)
    pg.wait_for_selector('#endActs [data-act="feed"]', timeout=3000)
    assert pg.query_selector('#endActs [data-act="rematch"]') is None
    assert pg.query_selector('#socialChallengeResult') is None
    assert pg.text_content('#endActs [data-act="challenge"]').strip() == 'Найзаа сорих'
    assert pg.text_content('#endActs [data-act="feed"]').strip() == 'Мэдээнд хуваалцах'
    assert pg.evaluate(NO_HSCROLL), 'no horizontal scroll on end'

    ch_rect = pg.evaluate("document.querySelector('#endActs [data-act=\"challenge\"]').getBoundingClientRect().height")
    assert ch_rect >= 40, ch_rect

    pg.click('#endActs [data-act="challenge"]')
    pg.wait_for_function("__stub.calls.socialShare.length === 1", timeout=3000)
    share_call = pg.evaluate("__stub.calls.socialShare[0]")
    assert share_call['type'] == 'text', share_call
    path = share_call['data']['path']
    assert path.startswith('/c/') and len(path) < 1500, path

    pg.evaluate("window.__socialMock.shareMode = 'cancel'; document.getElementById('toast').classList.remove('show'); document.getElementById('toast').hidden = true;")
    pg.click('#endActs [data-act="challenge"]')
    pg.wait_for_function("__stub.calls.socialShare.length === 2", timeout=3000)
    pg.wait_for_timeout(100)
    assert pg.is_hidden('#toast'), 'cancelled share must be silent'

    pg.evaluate("window.__socialMock.shareMode = 'err'")
    pg.click('#endActs [data-act="challenge"]')
    pg.wait_for_selector('#toast.show', timeout=3000)

    pg.click('#endActs [data-act="feed"]')
    pg.wait_for_function("__stub.calls.feedShare.length === 1", timeout=3000)
    feed_call = pg.evaluate("__stub.calls.feedShare[0]")
    assert feed_call['type'] == 'text', feed_call
    fdata = feed_call['data']
    assert fdata['path'] == path
    assert fdata['card']['title'] == pg.evaluate('UBM.groupById(UBM.state().groupId || "%s").name' % gid)
    assert 'оноо' in fdata['card']['subtitle']
    img = fdata.get('image', '')
    assert img.startswith('data:image/png;base64,'), img[:40]
    assert len(img) * 0.75 < 5 * 1024 * 1024

    dims = pg.evaluate("""url => new Promise(res => {
      const im = new Image();
      im.onload = () => res([im.width, im.height]);
      im.src = url;
    })""", img)
    assert dims == [1080, 1080], dims

    pg.evaluate("window.__socialMock.feedMode = 'cancel'; document.getElementById('toast').classList.remove('show'); document.getElementById('toast').hidden = true;")
    pg.click('#endActs [data-act="feed"]')
    pg.wait_for_function("__stub.calls.feedShare.length === 2", timeout=3000)
    pg.wait_for_timeout(100)
    assert pg.is_hidden('#toast'), 'cancelled feed share must be silent'

    pg.evaluate("window.__socialMock.feedMode = 'rate'")
    pg.click('#endActs [data-act="feed"]')
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('Түр хүлээгээд') >= 0", timeout=8000)

    assert not errors, errors
    pg.context.close()
    return gid, first_id, path


def test_challenge_route_and_end(b, gid, first_id):
    pg, errors = new_page(b, {'width': 390, 'height': 844}, True, '', SOCIAL_PATCH)
    wait_round(pg)
    sample_ids = pg.evaluate("""gid => {
      const g = UBM.groupById(gid);
      const out = [];
      for (const s of g.songs) {
        for (const x of s.x) {
          out.push(x[0]);
          if (out.length >= 5) return out;
        }
      }
      return out;
    }""", gid)
    ch_path = pg.evaluate("""([gid, ids]) => {
      const enc = btoa(unescape(encodeURIComponent(JSON.stringify({ g: gid, i: ids, s: 50, u: 'u2', nm: 'Бат' }))))
        .replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
      return '/c/' + enc;
    }""", [gid, sample_ids])
    pg.context.close()

    from urllib.parse import quote
    pg2, errors2 = new_page(b, {'width': 390, 'height': 844}, True, '?cpath=' + quote(ch_path, safe=''), SOCIAL_PATCH)
    wait_round(pg2)
    s = st(pg2)
    assert s['tag'] == 'challenge', s
    assert pg2.is_hidden('#powers'), 'noPowers hides power bar'
    assert pg2.is_visible('#socialBanner')
    assert 'Бат-ийн сорил: 50 оноо' in pg2.text_content('#socialBanner')
    assert pg2.evaluate('UBM.current().id') == sample_ids[0]
    assert pg2.evaluate(NO_HSCROLL), 'no horizontal scroll on challenge round'

    answer_line(pg2)
    my_score = st(pg2)['score']
    assert my_score > 50, my_score
    finish_by_wrong_taps(pg2, revive_dismiss=False)

    assert not pg2.is_visible('#end.noBoard'), 'challenge end keeps normal leaderboard'
    pg2.wait_for_selector('#socialChallengeResult', timeout=3000)
    res_txt = pg2.text_content('#socialChallengeResult')
    assert res_txt == 'Та %d — Бат 50 · Та яллаа!' % my_score, res_txt
    assert pg2.evaluate("document.getElementById('endMeta').nextElementSibling.id === 'socialChallengeResult'")

    pg2.wait_for_selector('#endActs [data-act="rematch"]', timeout=3000)
    assert pg2.text_content('#endActs [data-act="rematch"]').strip() == 'Хариу сорих'
    pg2.click('#endActs [data-act="rematch"]')
    pg2.wait_for_function("__stub.calls.socialShare.length === 1", timeout=3000)
    rematch_path = pg2.evaluate("__stub.calls.socialShare[0].data.path")
    assert rematch_path.startswith('/c/')

    decoded = pg2.evaluate("""p => {
      let b = p.slice(3).replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      return JSON.parse(decodeURIComponent(escape(atob(b))));
    }""", rematch_path)
    assert decoded['g'] == gid and decoded['i'] == sample_ids and decoded['s'] == my_score, decoded

    pg2.click('#again')
    wait_round(pg2)
    assert st(pg2)['tag'] == 'challenge'
    assert pg2.evaluate('UBM.current().id') == sample_ids[0]
    assert pg2.is_visible('#socialBanner')

    pg2.evaluate("window.__fireHostNav('/c/not_valid_token')")
    pg2.wait_for_timeout(150)
    assert st(pg2)['tag'] == 'challenge'

    lose_path = pg2.evaluate("""([gid, ids]) => {
      const enc = btoa(unescape(encodeURIComponent(JSON.stringify({ g: gid, i: ids, s: 99999, u: 'u2', nm: 'Сараа' }))))
        .replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
      return '/c/' + enc;
    }""", [gid, sample_ids])
    pg2.evaluate("p => window.__fireHostNav(p)", lose_path)
    wait_round(pg2)
    assert st(pg2)['tag'] == 'challenge'
    assert 'Сараа-ийн сорил: 99999 оноо' in pg2.text_content('#socialBanner')
    finish_by_wrong_taps(pg2, revive_dismiss=False)
    assert pg2.text_content('#socialChallengeResult') == 'Та 0 — Сараа 99999 · Та хожигдлоо'

    draw_path = pg2.evaluate("""([gid, ids]) => {
      const enc = btoa(unescape(encodeURIComponent(JSON.stringify({ g: gid, i: ids, s: 0, u: 'u2', nm: 'Дорж' }))))
        .replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
      return '/c/' + enc;
    }""", [gid, sample_ids])
    pg2.evaluate("p => window.__fireHostNav(p)", draw_path)
    wait_round(pg2)
    finish_by_wrong_taps(pg2, revive_dismiss=False)
    assert pg2.text_content('#socialChallengeResult') == 'Та 0 — Дорж 0 · Тэнцлээ!'

    pg2.click('#endPk .sg >> nth=0')
    wait_round(pg2)
    assert st(pg2)['tag'] == ''
    assert pg2.is_hidden('#socialBanner')
    finish_by_wrong_taps(pg2, revive_dismiss=True)
    assert pg2.query_selector('#socialChallengeResult') is None
    assert pg2.query_selector('#endActs [data-act="rematch"]') is None

    assert not errors2, errors2
    pg2.context.close()


def test_unavailable_sdk_and_360_viewport(b):
    pg, errors = new_page(b, {'width': 360, 'height': 640}, True, '?nofeed=1&noshare=1', SOCIAL_PATCH)
    wait_round(pg)
    assert pg.evaluate(NO_HSCROLL), 'no horizontal scroll at 360x640 round'
    answer_line(pg)
    finish_by_wrong_taps(pg, revive_dismiss=True)
    assert pg.evaluate(NO_HSCROLL), 'no horizontal scroll at 360x640 end'
    assert pg.query_selector('#endActs [data-act="feed"]') is None
    pg.wait_for_selector('#endActs [data-act="challenge"]', timeout=3000)
    pg.click('#endActs [data-act="challenge"]')
    pg.wait_for_function("document.getElementById('toast').textContent.indexOf('боломжгүй') >= 0", timeout=8000)
    assert not errors, errors
    pg.context.close()

    pg3, errors3 = new_page(b, {'width': 390, 'height': 844}, True, '?nofeedimg=1', SOCIAL_PATCH)
    wait_round(pg3)
    answer_line(pg3)
    finish_by_wrong_taps(pg3, revive_dismiss=True)
    pg3.wait_for_selector('#endActs [data-act="feed"]', timeout=3000)
    pg3.click('#endActs [data-act="feed"]')
    pg3.wait_for_function("__stub.calls.feedShare.length === 1", timeout=3000)
    assert 'image' not in pg3.evaluate("__stub.calls.feedShare[0].data")
    assert not errors3, errors3
    pg3.context.close()


def main():
    global BASE
    httpd = serve()
    BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
    with sync_playwright() as p:
        b = p.chromium.launch()
        gid, first_id, _ = test_solo_share_and_feed(b)
        test_challenge_route_and_end(b, gid, first_id)
        test_unavailable_sdk_and_360_viewport(b)
        b.close()
    httpd.shutdown()
    print('ubm_social_smoke ok')


if __name__ == '__main__':
    main()
