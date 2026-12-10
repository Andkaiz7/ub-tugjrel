import functools
import http.server
import json
import pathlib
import sys
import threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / '.superpowers' / 'sdd' / '2026-12-10-ugiin-helhee' / 'task-4-shots'
OUT.mkdir(parents=True, exist_ok=True)
STUB = (ROOT / 'tools' / 'helhee-stub.js').read_text()
SKEW = "(function(){var n=Date.now.bind(Date);window.__skew=0;Date.now=function(){return n()+window.__skew;};})();"
VIEW = {'width': 390, 'height': 844}
SETTLE = 'https://mobile.mongolai.mn/wallet/receipt/settle'

FIND_WORD = """o => {
  const d = Helhee.dict(), R = Helhee.run(), L = R.letter;
  for (const w of d.full.by[L] || []) {
    if (R.used[w] || w.length > 7 || w.length < 3) continue;
    const r2 = HelheeCore.reqLetter(w);
    if (!r2 || r2 === L || (d.full.by[r2] || []).length < (o && o.min || 1)) continue;
    if (o && o.botless && !(d.full.by[r2] || []).some(x => !d.bot.set[x] && !d.top.set[x] && !R.used[x])) continue;
    return w;
  }
  return null;
}"""

NO_HSCROLL = "document.documentElement.scrollWidth <= innerWidth && document.getElementById('app').scrollWidth <= innerWidth"


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def settle_route(mode):
    def handle(route):
        if route.request.method == 'OPTIONS':
            route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type'})
            return
        if mode[0] == 'abort':
            route.abort()
            return
        mode.append(json.loads(route.request.post_data or '{}').get('receipt_token'))
        route.fulfill(status=200, body=json.dumps({'outcome': 'settled'}), headers={'access-control-allow-origin': '*', 'content-type': 'application/json'})
    return handle


def new_page(b, query='', viewport=VIEW, stub=True, settle=None, reduced=None):
    kw = {'viewport': viewport, 'device_scale_factor': 2}
    if reduced:
        kw['reduced_motion'] = reduced
    ctx = b.new_context(**kw)
    ctx.add_init_script(SKEW)
    if stub:
        ctx.add_init_script(STUB)
    pg = ctx.new_page()
    if settle is not None:
        pg.route(SETTLE, settle_route(settle))
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/ugiin-helhee/index.html' + query)
    pg.wait_for_function("window.Helhee && Helhee.state().screen === 'menu'", timeout=6000)
    return pg, errors


def st(pg):
    return pg.evaluate('Helhee.state()')


def play(pg):
    pg.click('#playBtn')
    my_turn(pg)


def my_turn(pg, timeout=5000):
    pg.wait_for_function("Helhee.state().screen === 'game' && Helhee.state().phase === 'me' && Helhee.view.canType()", timeout=timeout)


def type_word(pg, w):
    assert pg.evaluate('Helhee.state().input') == '', (pg.evaluate('Helhee.state().input'), w)
    for ch in w:
        pg.click('#kb .k[data-k="%s"]' % ch)
    assert pg.evaluate('Helhee.state().input') == w


def advance(pg, ms):
    left = ms
    while left > 0:
        step = min(2000, left)
        pg.evaluate('s => { window.__skew += s; }', step)
        pg.wait_for_timeout(140)
        left -= step


def main_flow(b):
    pg, errors = new_page(b, '?lb=fail')
    pg.wait_for_function("Helhee.state().hint === 3", timeout=4000)
    assert pg.evaluate("__stub.store['helhee:gift']") is True
    assert pg.evaluate("__stub.store['helhee:shop'].inv.hint") == 3
    assert pg.text_content('#playBtn').strip() == 'Тоглох'
    assert pg.text_content('#duelBtn').strip() == '1v1 Найзтай' and pg.is_visible('#duelBtn')
    assert pg.evaluate(NO_HSCROLL)
    pg.wait_for_timeout(1900)
    pg.screenshot(path=str(OUT / 'menu.png'))

    pg.click('#infoBtn')
    assert pg.is_visible('#infoDlg')
    info = pg.text_content('#infoDlg')
    assert 'Толь: mn_MN © Б. Доржготов, zuv.bichig.dev' in info and 'Түгээмэл үгс: Wiktionary (CC BY-SA)' in info
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(OUT / 'info.png'))
    pg.click('#infoX')
    assert pg.is_hidden('#infoDlg')

    play(pg)
    s = st(pg)
    assert s['mode'] == 'solo' and s['lives'] == 3 and s['score'] == 0 and s['chain'] == 1, s
    first = pg.evaluate('Helhee.run().chain[0].w')
    assert pg.evaluate('w => !!Helhee.dict().top.set[w]', first), 'bot opens with a common word'
    assert s['input'] == '' and s['letter'] == pg.evaluate('HelheeCore.reqLetter(Helhee.run().chain[0].w)')
    assert 'ghost' in pg.get_attribute('#inp .tile', 'class')
    assert pg.evaluate("Helhee.dict().full.by['ө'].length > 0 && Helhee.dict().full.by['ү'].length > 0")
    keys = pg.evaluate("[...document.querySelectorAll('#kb .k[data-k]')].map(k => k.dataset.k).filter(k => k.length === 1)")
    assert len(keys) == 35 and set(keys) == set(pg.evaluate('HelheeCore.LETTERS')), keys
    k = pg.query_selector('#kb .k')
    assert pg.evaluate("e => getComputedStyle(e).userSelect", k) == 'none'
    assert pg.evaluate("e => e.getBoundingClientRect().height", k) >= 40
    assert pg.evaluate("document.getElementById('kb').getBoundingClientRect().bottom <= innerHeight + 1")
    assert pg.evaluate("document.querySelector('meta[name=viewport]').content.indexOf('user-scalable=no') >= 0")

    letter = s['letter']
    pg.click('#kb .k[data-k="del"]')
    assert st(pg)['input'] == '', 'nothing to delete before typing'
    pg.click('#kb .k[data-k="%s"]' % letter)
    assert st(pg)['input'] == letter, 'typing the required letter is not doubled'
    pg.click('#kb .k[data-k="del"]')
    assert st(pg)['input'] == ''
    pg.click('#kb .k[data-k="ъ"]')
    pg.click('#kb .k[data-k="ъ"]')
    pg.click('#kb .k[data-k="ok"]')
    assert pg.text_content('#reason') == 'Толинд алга'
    assert 'shake' in pg.get_attribute('#inp', 'class')
    s = st(pg)
    assert s['lives'] == 3 and s['phase'] == 'me' and s['chain'] == 1, s
    used = pg.evaluate("() => { const R = Helhee.run(); const w = Helhee.dict().full.by[R.letter].find(x => !R.used[x] && x.length <= 6); R.used[w] = 1; return w; }")
    for _ in range(3):
        pg.click('#kb .k[data-k="del"]')
    type_word(pg, used)
    pg.click('#kb .k[data-k="ok"]')
    assert pg.text_content('#reason') == 'Аль хэдийн хэлсэн'
    assert st(pg)['lives'] == 3
    for _ in range(len(used) - 1):
        pg.click('#kb .k[data-k="del"]')

    w = pg.evaluate(FIND_WORD, {'min': 30})
    for ch in w[1:]:
        pg.evaluate("k => document.dispatchEvent(new KeyboardEvent('keydown', {key: k.toUpperCase(), bubbles: true}))", ch)
    assert st(pg)['input'] == w, 'physical Cyrillic keys type'
    pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}))")
    pg.wait_for_function("Helhee.state().words === 1", timeout=2000)
    s = st(pg)
    assert 22 <= s['score'] <= 25, s
    assert s['phase'] == 'bot' and pg.text_content('#turnLbl').startswith('Бот')
    my_turn(pg)
    assert st(pg)['chain'] == 3
    bot_w = pg.evaluate('Helhee.run().chain[2].w')
    assert bot_w[0] == HelheeReq(pg, w)

    w = pg.evaluate(FIND_WORD, {'min': 5, 'botless': True})
    r2 = pg.evaluate('w => HelheeCore.reqLetter(w)', w)
    pg.evaluate("""l => { const d = Helhee.dict(), R = Helhee.run();
      (d.top.by[l] || []).concat(d.bot.by[l] || []).forEach(x => { R.used[x] = 1; }); }""", r2)
    type_word(pg, w)
    pg.click('#kb .k[data-k="ok"]')
    my_turn(pg)
    fb = pg.evaluate('Helhee.run().chain[Helhee.run().chain.length - 1].w')
    assert fb[0] == r2 and pg.evaluate("w => !!Helhee.dict().full.set[w] && !Helhee.dict().bot.set[w] && !Helhee.dict().top.set[w]", fb), fb

    score0 = st(pg)['score']
    w = pg.evaluate(FIND_WORD, {'min': 1})
    r3 = pg.evaluate('w => HelheeCore.reqLetter(w)', w)
    pg.evaluate("l => { const R = Helhee.run(); (Helhee.dict().full.by[l] || []).forEach(x => { R.used[x] = 1; }); }", r3)
    type_word(pg, w)
    pg.click('#kb .k[data-k="ok"]')
    pg.wait_for_selector('#toast:not([hidden])', timeout=4000)
    my_turn(pg)
    assert 'Бот бууж өглөө' in pg.text_content('#toast')
    s = st(pg)
    assert s['score'] - score0 >= 60, (score0, s)
    last = pg.evaluate('Helhee.run().chain[Helhee.run().chain.length - 1]')
    assert last['fresh'] and last['by'] == 'bot', last
    assert pg.evaluate("document.querySelectorAll('#chIn .sep').length") >= 1

    chain0 = st(pg)['chain']
    pg.click('#hintBtn')
    pg.wait_for_function("Helhee.state().hint === 2", timeout=2000)
    hinted = pg.evaluate('Helhee.run().chain[Helhee.run().chain.length - 1]')
    assert hinted['by'] == 'me' and st(pg)['chain'] == chain0 + 1
    assert st(pg)['score'] == s['score'] + 5, 'a hinted word scores 5'
    assert pg.evaluate("__stub.store['helhee:shop'].inv.hint") == 2
    my_turn(pg)

    advance(pg, 10600)
    pg.wait_for_function("Helhee.state().deadline - Date.now() < 5000", timeout=2000)
    assert 'urgent' in pg.get_attribute('#hero', 'class')
    assert int(pg.text_content('#secs')) <= 5
    pg.wait_for_timeout(150)
    pg.screenshot(path=str(OUT / 'game.png'))
    advance(pg, 5200)
    pg.wait_for_function("Helhee.state().lives === 2", timeout=3000)
    assert pg.text_content('#reason') == 'Хугацаа дууслаа'
    my_turn(pg)
    assert pg.evaluate('Helhee.run().chain[Helhee.run().chain.length - 1].fresh')

    pg.click('#heartBtn')
    pg.wait_for_selector('#shopDlg:not([hidden])', timeout=2000)
    assert st(pg)['shopOpen']
    pg.wait_for_function("document.getElementById('shopBal').textContent.indexOf('1000') >= 0", timeout=2000)
    assert pg.is_visible('#shopList .item[data-item="heart"]') and pg.is_visible('#shopList .item[data-item="hint"]')
    pg.wait_for_timeout(2500)
    pg.screenshot(path=str(OUT / 'buy-sheet.png'))
    assert 'Usion' not in pg.text_content('#shopNote')
    pg.wait_for_timeout(1200)
    pg.close()
    assert not [e for e in errors if 'ERR_FAILED' not in e], errors


def HelheeReq(pg, w):
    return pg.evaluate('w => HelheeCore.reqLetter(w)', w)


def shop_flow(b):
    settle = ['ok']
    pg, errors = new_page(b, '?pay=failfirst', settle=settle)
    pg.wait_for_function("Helhee.state().hint === 3", timeout=4000)
    play(pg)
    pg.click('#heartBtn')
    pg.wait_for_selector('#shopDlg:not([hidden])', timeout=2000)
    d0 = st(pg)['deadline']
    pg.wait_for_timeout(1200)
    pg.click('#shopList .item[data-item="heart"] .buy')
    pg.wait_for_function("document.getElementById('shopNote').textContent === 'Төлбөр хийгдсэнгүй'", timeout=3000)
    assert pg.evaluate("__stub.store['helhee:shop'].inv.heart") == 0, 'cancelled payment grants nothing'
    assert len(pg.evaluate("__stub.store['helhee:shop'].pend")) == 0
    assert len(pg.evaluate('__stub.calls.pay')) == 1
    pg.click('#shopList .item[data-item="heart"] .buy')
    pg.wait_for_function("document.querySelector('#shopList .item[data-item=\"heart\"] .itOwn').textContent === '×1'", timeout=3000)
    assert pg.evaluate("__stub.store['helhee:shop'].inv.heart") == 1
    assert len(settle) == 2 and settle[1].startswith('rt-')
    pay = pg.evaluate('__stub.calls.pay[1]')
    assert pay['amount'] == 150 and pay['opts']['idempotencyKey']
    pg.click('#shopX')
    assert pg.is_hidden('#shopDlg')
    assert st(pg)['deadline'] >= d0 + 1000, 'the turn clock pauses while the shop is open'
    assert pg.text_content('#heartN') == '1'
    assert pg.is_disabled('#heartBtn'), 'full lives: heart waits'
    advance(pg, 15400)
    pg.wait_for_function("Helhee.state().lives === 2", timeout=3000)
    my_turn(pg)
    pg.click('#heartBtn')
    assert st(pg)['lives'] == 3 and st(pg)['heart'] == 0
    assert pg.evaluate("__stub.store['helhee:shop'].inv.heart") == 0

    settle[0] = 'abort'
    while st(pg)['hint'] > 0:
        my_turn(pg)
        h = st(pg)['hint']
        pg.click('#hintBtn')
        pg.wait_for_function("h => Helhee.state().hint === h - 1", arg=h, timeout=3000)
    my_turn(pg)
    assert st(pg)['hint'] == 0
    pg.click('#hintBtn')
    pg.wait_for_selector('#shopDlg:not([hidden])', timeout=2000)
    pg.click('#shopList .item[data-item="hint"] .buy')
    pg.wait_for_function("document.getElementById('shopNote').textContent.indexOf('баталгаажаагүй') >= 0", timeout=4000)
    assert pg.evaluate("__stub.store['helhee:shop'].inv.hint") == 0, 'failed settle grants nothing'
    pend = pg.evaluate("__stub.store['helhee:shop'].pend")
    assert len(pend) == 1 and pend[0]['item'] == 'hint' and pend[0]['qty'] == 3, pend

    settle[0] = 'ok'
    pg.reload()
    pg.wait_for_function("window.Helhee && Helhee.state().screen === 'menu'", timeout=6000)
    pg.wait_for_function("(__stub.store['helhee:shop'] || {inv: {}}).inv.hint === 3", timeout=5000)
    assert len(pg.evaluate("__stub.store['helhee:shop'].pend")) == 0, 'pending receipt retried on launch'
    assert pg.evaluate("__stub.store['helhee:shop'].done").count(pend[0]['tok']) == 1
    pg.reload()
    pg.wait_for_function("window.Helhee && Helhee.state().screen === 'menu'", timeout=6000)
    pg.wait_for_timeout(600)
    assert pg.evaluate("__stub.store['helhee:shop'].inv.hint") == 3, 'grant is idempotent and the gift is once'
    pg.close()
    assert not [e for e in errors if 'ERR_FAILED' not in e], errors


def game_over_flow(b):
    pg, errors = new_page(b, '?lb=fail', settle=['ok'])
    play(pg)
    w = pg.evaluate(FIND_WORD, {'min': 30})
    type_word(pg, w)
    pg.click('#kb .k[data-k="ok"]')
    my_turn(pg)
    assert pg.evaluate("__stub.calls.back.indexOf('claim') >= 0")
    for lives in (2, 1):
        advance(pg, 15400)
        pg.wait_for_function("n => Helhee.state().lives === n", arg=lives, timeout=3000)
        my_turn(pg)
    advance(pg, 15400)
    pg.wait_for_selector('#reviveDlg:not([hidden])', timeout=3000)
    assert '150' in pg.text_content('#reviveGo')
    pg.click('#reviveGo')
    pg.wait_for_function("document.getElementById('reviveDlg').hidden", timeout=4000)
    my_turn(pg)
    assert st(pg)['lives'] == 3 and st(pg)['heart'] == 0
    score = st(pg)['score']
    for lives in (2, 1):
        advance(pg, 15400)
        pg.wait_for_function("n => Helhee.state().lives === n", arg=lives, timeout=3000)
        my_turn(pg)
    advance(pg, 15400)
    pg.wait_for_function("Helhee.state().screen === 'end'", timeout=4000)
    assert pg.is_hidden('#reviveDlg'), 'revive is offered once per game'
    assert pg.text_content('#endHead') == 'Амь дууслаа'
    pg.wait_for_function("document.getElementById('saveText').textContent === 'Хадгалагдаагүй'", timeout=4000)
    assert pg.evaluate('__stub.calls.submit.length') == 1
    sub = pg.evaluate('__stub.calls.submit[0]')
    assert sub['score'] == score and sub['meta']['chain'] >= 3, sub
    assert pg.evaluate("__stub.store['helhee:pend'].score") == score
    pg.click('#retry')
    pg.wait_for_function("document.getElementById('saveText').textContent === 'Хадгалагдлаа'", timeout=4000)
    assert pg.evaluate('__stub.calls.submit.length') == 2
    assert pg.evaluate("__stub.store['helhee:pend']") is None
    pg.wait_for_function("document.querySelectorAll('#endBoard .lbList .row').length === 3", timeout=4000)
    assert pg.is_hidden('#retry')
    assert pg.text_content('#endChain') == str(pg.evaluate('Helhee.run().chain.length'))
    assert pg.evaluate("document.querySelectorAll('#endLong .tile').length") == len(w)
    pg.click('#endBoard .lbList button.row')
    assert pg.evaluate('__stub.calls.profile') == ['u2']
    pg.click('#endBoard .tabs [data-tab="global"]')
    pg.wait_for_function("document.querySelector('#endBoard .lbList').textContent.indexOf('Номин') >= 0", timeout=3000)
    pg.click('#endBoard .tabs [data-tab="friends"]')
    pg.wait_for_function("document.querySelectorAll('#endBoard .lbList .row').length === 3", timeout=3000)
    assert pg.evaluate(NO_HSCROLL)
    pg.wait_for_timeout(900)
    pg.screenshot(path=str(OUT / 'end.png'))
    assert pg.evaluate("__stub.store['helhee:best'].score") == score
    pg.click('#endMenu')
    assert st(pg)['screen'] == 'menu'
    assert pg.text_content('#bestScore') == str(score)
    pg.click('#menuBoard')
    pg.wait_for_function("document.querySelectorAll('#sheetBoard .lbList .row').length === 3", timeout=3000)
    pg.click('#boardX')

    play(pg)
    w = pg.evaluate(FIND_WORD, {'min': 30})
    type_word(pg, w)
    pg.click('#kb .k[data-k="ok"]')
    my_turn(pg)
    pg.click('#backBtn')
    pg.wait_for_function("Helhee.state().screen === 'end'", timeout=3000)
    assert pg.text_content('#endHead') == 'Тоглоом дууслаа'
    pg.wait_for_function('__stub.calls.submit.length === 3', timeout=3000)
    pg.close()
    assert not errors, errors


def guest_flow(b):
    pg, errors = new_page(b, '?uid=guest_ab12', settle=['ok'])
    pg.wait_for_function("Helhee.state().hint === 3", timeout=4000)
    pg.click('#menuShop')
    pg.click('#shopList .item[data-item="heart"] .buy')
    assert pg.text_content('#shopNote') == 'Usion-д нэвтэрч байж худалдан авна'
    assert pg.evaluate('__stub.calls.pay.length') == 0, 'guests never reach requestPayment'
    assert pg.evaluate("__stub.store['helhee:shop'].inv.heart") == 0
    pg.click('#shopX')
    play(pg)
    w = pg.evaluate(FIND_WORD, {'min': 30})
    type_word(pg, w)
    pg.click('#kb .k[data-k="ok"]')
    my_turn(pg)
    pg.click('#backBtn')
    pg.wait_for_function("document.getElementById('saveText').textContent === 'Нэвтэрч байж хадгална'", timeout=4000)
    pg.close()
    assert not errors, errors


def no_host(b):
    pg, errors = new_page(b, stub=False)
    assert pg.is_hidden('#duelBtn')
    play(pg)
    w = pg.evaluate(FIND_WORD, {'min': 30})
    type_word(pg, w)
    pg.click('#kb .k[data-k="ok"]')
    my_turn(pg)
    assert st(pg)['words'] == 1
    pg.click('#hintBtn')
    pg.wait_for_function("Helhee.state().hint === 2", timeout=2000)
    my_turn(pg)
    pg.click('#heartBtn')
    pg.click('#shopList .item[data-item="heart"] .buy')
    assert pg.text_content('#shopNote') == 'Usion-д нэвтэрч байж худалдан авна'
    pg.close()
    assert not errors, errors


def english_small(b):
    pg, errors = new_page(b, '?lang=en', viewport={'width': 360, 'height': 640}, reduced='reduce')
    assert pg.text_content('#playBtn').strip() == 'Play'
    assert pg.evaluate("getComputedStyle(document.querySelector('#sky i')).animationName") == 'none'
    assert pg.evaluate(NO_HSCROLL)
    assert pg.evaluate("document.getElementById('menuBoard').getBoundingClientRect().bottom <= innerHeight")
    play(pg)
    assert pg.text_content('#turnLbl') == 'Your turn'
    assert pg.evaluate("document.getElementById('kb').getBoundingClientRect().bottom <= innerHeight + 1")
    assert pg.evaluate("document.getElementById('chain').getBoundingClientRect().height >= 100")
    assert pg.evaluate("document.getElementById('heartBtn').getBoundingClientRect().right <= innerWidth")
    assert pg.evaluate(NO_HSCROLL)
    pg.click('#kb .k[data-k="ъ"]')
    pg.click('#kb .k[data-k="ok"]')
    assert pg.text_content('#reason') == 'Not in the dictionary'
    assert 'flash' in pg.get_attribute('#inp', 'class'), 'reduced motion: flash instead of shake'
    pg.screenshot(path=str(OUT / 'game-en-small.png'))
    pg.close()
    assert not errors, errors


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch()
    main_flow(browser)
    shop_flow(browser)
    game_over_flow(browser)
    guest_flow(browser)
    no_host(browser)
    english_small(browser)
    browser.close()
httpd.shutdown()
print('HELHEE SMOKE OK', OUT)
