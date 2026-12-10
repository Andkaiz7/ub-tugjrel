import json
import pathlib
import re
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / 'tools' / 'helhee-cache' / 'mn_MN.dic'
URL = 'https://raw.githubusercontent.com/LibreOffice/dictionaries/master/mn_MN/mn_MN.dic'
WIKI = ROOT / 'tools' / 'helhee-cache' / 'kaikki-mn.jsonl'
WIKI_URL = 'https://kaikki.org/dictionary/Mongolian/kaikki.org-dictionary-Mongolian.jsonl'
OUT = ROOT / 'ugiin-helhee' / 'words.js'
STEM = re.compile(r'^[а-яөүё]{2,}$')
KEEP = set('ABCDEGJKL')
BOT = set('ABJL')


def parse(lines):
    all_w, bot_w = set(), set()
    for line in lines:
        line = line.strip()
        if not line or line.startswith('#') or line.isdigit():
            continue
        stem, _, flags = line.partition('/')
        if not STEM.match(stem) or '!!' in flags:
            continue
        heads = {flags[i] for i in range(0, len(flags), 2)}
        if flags and not heads & KEEP:
            continue
        all_w.add(stem)
        if heads & BOT and 3 <= len(stem) <= 8:
            bot_w.add(stem)
    return sorted(all_w), sorted(bot_w)


def common(lines):
    out = set()
    for line in lines:
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if d.get('pos') in ('noun', 'adj'):
            out.add(str(d.get('word', '')).lower())
    return out


def fetch(path, url):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(url, path)
    return path.read_text(encoding='utf-8').splitlines()


def main():
    all_w, bot_w = parse(fetch(CACHE, URL))
    top_w = sorted(set(bot_w) & common(fetch(WIKI, WIKI_URL)))
    data = json.dumps({'all': '\n'.join(all_w), 'bot': '\n'.join(bot_w), 'top': '\n'.join(top_w)}, ensure_ascii=False, separators=(',', ':'))
    OUT.write_text('window.HELHEE_WORDS=' + data + ';\n', encoding='utf-8')
    print(len(all_w), 'words,', len(bot_w), 'bot,', len(top_w), 'top ->', OUT.relative_to(ROOT))


if __name__ == '__main__':
    main()
