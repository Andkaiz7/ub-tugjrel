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

PICK = """() => {
  const d = Helhee.dict(), S = Helhee.mp.state(), C = HelheeCore;
  for (const dd of [d.top, d.bot, d.full]) {
    for (let i = 0; i < 40; i++) {
      const w = C.pick(dd, S.used, S.letter, Math.random);
      if (w && w.length <= 7) return w;
    }
  }
  return C.pick(d.full, S.used, S.letter, Math.random);
}"""

STALL = """() => {
  const g = Usion.game;
  window.__act = g.action;
  g.action = function (t, d) { return t === 'timeout' ? new Promise(() => {}) : window.__act.call(g, t, d); };
}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = type('Srv', (http.server.ThreadingHTTPServer,), {'request_queue_size': 128})(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def context(b):
    ctx = b.new_context(viewport=VIEW, device_scale_factor=2)
    ctx.add_init_script(SKEW)
    ctx.add_init_script(STUB)
    return ctx


def open_page(ctx, query, screen='hall'):
    pg = ctx.new_page()
    errors = []
    pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + '/ugiin-helhee/index.html' + query)
    if screen:
        wait_screen(pg, screen)
    return pg, errors


def wait_screen(pg, name, timeout=6000):
    pg.wait_for_function("n => window.Helhee && Helhee.state().screen === n", arg=name, timeout=timeout)


def wait_rows(pg, n):
    pg.wait_for_function("n => document.querySelectorAll('#hallList .pl[data-pid]').length === n", arg=n, timeout=6000)


def rows(pg):
    return pg.evaluate("[...document.querySelectorAll('#hallList .pl[data-pid]')].map(e => e.dataset.pid)")


def S(pg):
    return pg.evaluate('Helhee.mp.state()')


def same(pages):
    states = [json.dumps(S(p), sort_keys=True, ensure_ascii=False) for p in pages]
    assert all(s == states[0] for s in states), states


def by_id(pages):
    return {p.evaluate('Helhee.userId()'): p for p in pages}


def active(pages):
    s = S(pages[0])
    return by_id(pages)[s['seats'][s['turn']]]


def wait_chain(pages, n):
    for p in pages:
        p.wait_for_function("n => Helhee.mp.state() && Helhee.mp.state().chain.length === n", arg=n, timeout=6000)


def bump(pages, ms):
    for p in pages:
        p.evaluate('s => { window.__skew += s; }', ms)


def advance_until(pages, cond, arg=None, max_ms=40000):
    spent = 0
    while spent < max_ms:
        if pages[0].evaluate(cond, arg):
            return spent
        bump(pages, 1000)
        spent += 1000
        pages[0].wait_for_timeout(120)
    pages[0].wait_for_function(cond, arg=arg, timeout=3000)
    return spent


def play_word(pages):
    pg = active(pages)
    other = [p for p in pages if p is not pg][0]
    n = len(S(pg)['chain'])
    pg.wait_for_function('Helhee.view.canType()', timeout=4000)
    assert not other.evaluate('Helhee.view.canType()'), 'only the active player types'
    assert 'off' in other.get_attribute('#kb', 'class')
    w = pg.evaluate(PICK)
    assert pg.evaluate('Helhee.state().input') == ''
    for ch in w:
        pg.click('#kb .k[data-k="%s"]' % ch)
    pg.click('#kb .k[data-k="ok"]')
    wait_chain(pages, n + 1)
    return pg, w


def ready_both(p1, p2):
    p1.click('#readyBtn')
    assert p1.get_attribute('#readyBtn', 'aria-pressed') == 'true'
    p2.wait_for_function("document.querySelector('#hallList .pl[data-pid=\"u1\"]').classList.contains('ok')", timeout=5000)
    p1.wait_for_timeout(300)
    assert p1.is_disabled('#startBtn'), 'Start stays disabled until both are ready'
    p2.click('#readyBtn')
    p1.wait_for_function("!document.getElementById('startBtn').disabled", timeout=5000)


def main_match(b):
    ctx = context(b)
    p1, e1 = open_page(ctx, '?mode=multiplayer&uid=u1')
    wait_rows(p1, 1)
    assert p1.is_visible('#hallInvite') and p1.is_visible('#hallList .pl.empty')
    assert p1.text_content('#hallNote') == 'Найзаа урьж тоглоорой'
    p1.click('#hallInvite')
    p1.wait_for_function('__stub.calls.invite === 1', timeout=3000)
    p2, e2 = open_page(ctx, '?mode=multiplayer&uid=u2')
    pages = [p1, p2]
    wait_rows(p1, 2)
    wait_rows(p2, 2)
    assert rows(p1) == rows(p2) == ['u1', 'u2']
    p2.wait_for_function("document.querySelector('#hallList .pl[data-pid=\"u1\"] .nm').textContent.indexOf('Бат') === 0", timeout=5000)
    assert 'Хост' in p2.text_content('#hallList .pl[data-pid="u1"]') and 'Хост' not in p2.text_content('#hallList .pl[data-pid="u2"]')
    assert p1.text_content('#hallCount') == '2/2' and p1.is_hidden('#hallInvite')
    assert p1.is_visible('#startBtn') and p1.is_disabled('#startBtn')
    assert p2.is_hidden('#startBtn') and p2.text_content('#hallNote') == 'Хост эхлүүлэхийг хүлээж байна…'
    assert p1.is_visible('#botBtn') and p2.is_visible('#botBtn')
    assert p1.is_visible('#hall .chatBtn') and p2.is_visible('#hall .chatBtn')

    p1.click('#hall .chatBtn')
    assert p1.evaluate("document.querySelectorAll('#phrases .ph').length") == 8
    p1.click('#phrases .ph >> nth=1')
    assert p1.is_hidden('#chat')
    p2.wait_for_function("[...document.querySelectorAll('#bubbles .bubble')].some(b => b.textContent === 'Амжилт!')", timeout=3000)
    p2.wait_for_timeout(800)
    p2.click('#hall .chatBtn')
    msg = '<b>Сайн</b> уу'
    p2.fill('#chatIn', msg)
    p2.press('#chatIn', 'Enter')
    p1.wait_for_function("m => [...document.querySelectorAll('#bubbles .bubble')].some(b => b.textContent === m)", arg=msg, timeout=3000)
    assert p1.evaluate("!document.querySelector('#bubbles b')"), 'chat renders as text'

    p1.click('#readyBtn')
    p2.wait_for_function("document.querySelector('#hallList .pl[data-pid=\"u1\"]').classList.contains('ok')", timeout=5000)
    p1.wait_for_timeout(2600)
    p1.screenshot(path=str(OUT / 'hall.png'))
    p2.click('#readyBtn')
    p1.wait_for_function("!document.getElementById('startBtn').disabled", timeout=5000)
    p1.click('#startBtn')
    for p in pages:
        p.wait_for_function("Helhee.state().screen === 'game' && Helhee.state().mode === 'duel'", timeout=5000)
        assert p.is_hidden('#hudSolo') and p.is_visible('#hudDuel'), 'no shop, hint or heart in 1v1'
        assert p.is_hidden('#hintBtn') and p.is_hidden('#heartBtn')
    log = p1.evaluate('__stub.log()')
    starts = [a for a in log if a['action_type'] == 'start']
    assert len(starts) == 1 and starts[0]['player_id'] == 'u1'
    sd = starts[0]['action_data']
    assert sd['seats'] == ['u1', 'u2'] and sd['first'] == p1.evaluate('s => HelheeCore.rng(s)() < 0.5 ? 0 : 1', sd['seed'])
    s = S(p1)
    assert s['phase'] == 'play' and s['turn'] == sd['first'] and s['lives'] == {'u1': 3, 'u2': 3} and len(s['chain']) == 1
    assert p1.evaluate("w => !!Helhee.dict().top.set[w]", s['chain'][0]['w']), 'opening word comes from the common list'
    same(pages)

    pg = active(pages)
    pg.wait_for_function('Helhee.view.canType()', timeout=4000)
    n_log = len(p1.evaluate('__stub.log()'))
    pg.click('#kb .k[data-k="ъ"]')
    pg.click('#kb .k[data-k="ok"]')
    assert pg.text_content('#reason') == 'Толинд алга'
    assert len(p1.evaluate('__stub.log()')) == n_log, 'invalid words never reach the room'
    pg.click('#kb .k[data-k="del"]')
    pg.click('#kb .k[data-k="del"]')

    words = []
    for _ in range(4):
        who, w = play_word(pages)
        words.append((who.evaluate('Helhee.userId()'), w))
        same(pages)
    assert words[0][0] != words[1][0] and words[1][0] != words[2][0], 'turns alternate'
    s = S(p1)
    assert s['words'] == {'u1': 2, 'u2': 2}, s['words']
    for p in pages:
        p.wait_for_function("document.querySelectorAll('#chIn .cw.me').length === 2 && document.querySelectorAll('#chIn .cw.them').length === 2", timeout=3000)

    loser = active(pages)
    lid = loser.evaluate('Helhee.userId()')
    n = len(S(p1)['chain'])
    advance_until(pages, "() => Helhee.state().deadline - Date.now() < 4600")
    p1.wait_for_timeout(300)
    assert 'urgent' in p1.get_attribute('#hero', 'class')
    p1.screenshot(path=str(OUT / 'duel.png'))
    advance_until(pages, "n => Helhee.mp.state().chain.length === n + 1", n)
    wait_chain(pages, n + 1)
    same(pages)
    s = S(p1)
    assert s['lives'][lid] == 2 and s['seats'][s['turn']] != lid
    assert s['chain'][-1]['by'] is None
    t_act = [a for a in p1.evaluate('__stub.log()') if a['action_type'] == 'timeout'][-1]
    assert t_act['player_id'] == lid and not t_act['action_data'].get('auto'), t_act
    assert loser.text_content('#reason') == 'Хугацаа дууслаа'

    sleeper = active(pages)
    sid = sleeper.evaluate('Helhee.userId()')
    proxy = [p for p in pages if p is not sleeper][0]
    sleeper.evaluate(STALL)
    n = len(S(p1)['chain'])
    dl = S(p1)['deadline']
    spent = advance_until(pages, "d => Date.now() >= d + 3000", dl)
    p1.wait_for_timeout(600)
    assert len(S(p1)['chain']) == n, 'nobody proxies inside the grace window'
    advance_until(pages, "n => Helhee.mp.state().chain.length === n + 1", n)
    wait_chain(pages, n + 1)
    same(pages)
    t_act = [a for a in p1.evaluate('__stub.log()') if a['action_type'] == 'timeout'][-1]
    assert t_act['player_id'] != sid and t_act['action_data']['auto'] is True and t_act['action_data']['at'] >= dl + 10000, t_act
    assert S(p1)['lives'][sid] == (1 if sid == lid else 2)
    sleeper.evaluate('() => { Usion.game.action = window.__act; }')

    advance_until(pages, "Helhee.mp.state().phase === 'end'", max_ms=120000)
    for p in pages:
        wait_screen(p, 'result')
    same(pages)
    s = S(p1)
    winner = s['winner']
    assert s['lives'][[x for x in s['seats'] if x != winner][0]] == 0 and not s['forfeit']
    win_pg = by_id(pages)[winner]
    lose_pg = [p for p in pages if p is not win_pg][0]
    assert win_pg.text_content('#resHead') == 'Чи хожлоо!' and win_pg.is_visible('#trophy')
    assert lose_pg.text_content('#resHead').endswith('хожлоо') and lose_pg.is_hidden('#trophy')
    assert win_pg.evaluate("[...document.querySelectorAll('#resList .pl')].map(e => e.dataset.pid)")[0] == winner
    p1.wait_for_function('__stub.calls.report.length === 1', timeout=4000)
    p1.wait_for_timeout(1500)
    assert p1.evaluate('__stub.calls.report.length') == 1 and p2.evaluate('__stub.calls.report.length') == 0, 'host reports once, guest never'
    rep = p1.evaluate('__stub.calls.report[0]')
    assert rep['winnerId'] == winner and rep['scores'] == s['words'], rep
    win_pg.wait_for_timeout(300)
    win_pg.screenshot(path=str(OUT / 'result.png'))
    lose_pg.screenshot(path=str(OUT / 'result-lose.png'))

    p1.reload()
    wait_screen(p1, 'result')
    p1.wait_for_timeout(1500)
    assert p1.evaluate('__stub.calls.report.length') == 0, 'a resync never reports the same match twice'
    same(pages)

    for p in pages:
        p.click('#resAgain')
        wait_screen(p, 'hall')
    assert p1.is_hidden('#botBtn'), 'play with bot only before the first match'
    wait_rows(p1, 2)
    wait_rows(p2, 2)
    assert p1.get_attribute('#readyBtn', 'aria-pressed') == 'false'
    ready_both(p1, p2)
    p1.click('#startBtn')
    for p in pages:
        p.wait_for_function("Helhee.state().screen === 'game' && Helhee.mp.state().phase === 'play' && Helhee.mp.state().chain.length === 1", timeout=5000)
    starts = [a for a in p1.evaluate('__stub.log()') if a['action_type'] == 'start']
    assert len(starts) == 2 and starts[0]['action_data']['m'] != starts[1]['action_data']['m']
    s = S(p1)
    assert s['lives'] == {'u1': 3, 'u2': 3} and s['words'] == {'u1': 0, 'u2': 0} and s['turn'] == starts[1]['action_data']['first']
    same(pages)
    play_word(pages)
    same(pages)

    p2.close()
    p1.wait_for_selector('#banner:not([hidden])', timeout=4000)
    assert 'Сараа' in p1.text_content('#banner')
    advance_until([p1], "Helhee.mp.state().phase === 'end'", max_ms=26000)
    wait_screen(p1, 'result')
    s = S(p1)
    assert s['forfeit'] and s['winner'] == 'u1'
    assert p1.text_content('#resHead') == 'Чи хожлоо!' and p1.text_content('#resSub') == 'Өрсөлдөгч тоглолтоос гарсан'
    p1.wait_for_function('__stub.calls.report.length === 1', timeout=4000)
    assert p1.evaluate('__stub.calls.report[0].winnerId') == 'u1'
    p1.click('#resExit')
    assert p1.evaluate('__stub.calls.exit') == 1
    assert not e1 and not e2, (e1, e2)
    ctx.close()


def host_gone(b):
    ctx = context(b)
    p1, e1 = open_page(ctx, '?mode=multiplayer&uid=u1&room=r2')
    p2, e2 = open_page(ctx, '?mode=multiplayer&uid=u2&room=r2')
    wait_rows(p1, 2)
    wait_rows(p2, 2)
    ready_both(p1, p2)
    p1.click('#startBtn')
    p2.wait_for_function("Helhee.state().screen === 'game' && Helhee.state().mode === 'duel'", timeout=5000)
    p1.close()
    p2.wait_for_selector('#banner:not([hidden])', timeout=4000)
    advance_until([p2], "Helhee.state().screen === 'result'", max_ms=26000)
    assert p2.text_content('#resHead') == 'Хост гарлаа · чи хожлоо'
    assert p2.is_hidden('#resAgain') and p2.is_visible('#resExit')
    p2.wait_for_timeout(800)
    assert p2.evaluate('__stub.calls.report.length') == 0, 'guests never report'
    assert not [a for a in p2.evaluate('__stub.log()') if a['action_type'] == 'leave']
    assert not e1 and not e2, (e1, e2)
    ctx.close()


def bot_escape(b):
    ctx = context(b)
    p3, e3 = open_page(ctx, '?mode=multiplayer&uid=u3&room=r3')
    wait_rows(p3, 1)
    assert p3.text_content('#botBtn') == 'Ботоор тоглох'
    p3.click('#botBtn')
    p3.wait_for_function("Helhee.state().screen === 'game' && Helhee.state().mode === 'solo' && Helhee.state().phase === 'me'", timeout=5000)
    assert p3.evaluate('Helhee.mp.room().away') is True
    assert p3.is_hidden('#hudDuel .chatBtn')
    p3.click('#backBtn')
    wait_screen(p3, 'menu')
    p3.click('#duelBtn')
    wait_screen(p3, 'hall')
    assert p3.evaluate('Helhee.mp.room().away') is False
    assert not e3, e3
    ctx.close()

    ctx = context(b)
    p4, e4 = open_page(ctx, '?uid=u4', screen='menu')
    assert p4.is_visible('#duelBtn')
    p4.click('#duelBtn')
    wait_screen(p4, 'hall')
    r = p4.evaluate('Helhee.mp.room()')
    assert r['room'] == 'r-inv' and r['host'] == 'u4' and r['inRoom'] and p4.evaluate('__stub.calls.invite') == 1
    wait_rows(p4, 1)
    assert p4.is_visible('#startBtn') and p4.is_disabled('#startBtn')
    assert not e4, e4
    ctx.close()


httpd = serve()
BASE = 'http://127.0.0.1:%d' % httpd.server_address[1]
with sync_playwright() as p:
    browser = p.chromium.launch()
    main_match(browser)
    host_gone(browser)
    bot_escape(browser)
    browser.close()
httpd.shutdown()
print('HELHEE MP SMOKE OK', OUT)
