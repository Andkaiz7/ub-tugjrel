import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import build_helhee_dict as b

SAMPLE = """# header
606
тагтаа/A00A
агаар/D0
радио/J11J
явах/F0
далай/F0A00A
гэр/D3A33D3A
амьсгаа/
хориг/!!
ааав/--
кг/a0
Улаанбаатар/A0
кофе-шоп/B0
мөнгөтөөдөө/B0
"""

all_w, bot_w = b.parse(SAMPLE.splitlines())
assert all_w == sorted(['тагтаа', 'агаар', 'радио', 'далай', 'гэр', 'амьсгаа', 'мөнгөтөөдөө']), all_w
assert bot_w == sorted(['тагтаа', 'радио', 'далай', 'гэр']), bot_w

js = (b.ROOT / 'ugiin-helhee' / 'words.js').read_text(encoding='utf-8')
assert js.startswith('window.HELHEE_WORDS=')
data = json.loads(js[len('window.HELHEE_WORDS='):].rstrip(';\n'))
words = data['all'].split('\n')
bot = data['bot'].split('\n')
assert 30000 <= len(words) <= 45000, len(words)
ws = set(words)
for w in ['тагтаа', 'агаар', 'радио', 'цай', 'далай', 'хүн', 'гэр', 'ээж', 'сургууль', 'компьютер', 'морь', 'ус', 'ном']:
    assert w in ws, w
assert set(bot) <= ws
assert all(3 <= len(w) <= 8 for w in bot)
assert len(bot) > 5000, len(bot)
top = data['top'].split('\n')
assert set(top) <= set(bot)
assert len(top) > 1000, len(top)
for w in ['машин', 'сургууль', 'гэр', 'хоол']:
    assert w in top, w
assert b.common(['{"word": "Ном", "pos": "noun"}', '{"word": "явах", "pos": "verb"}', 'bad']) == {'ном'}
print('ok')
