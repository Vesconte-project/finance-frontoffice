"""Copy-budget and colour check for every board (FV-35: checked by a test, not by eye).

Usage: python3 check_boards.py [project_dir] [--only Name,Name]   -> prints violations per board, exit 1 if any.
Budgets (playbook): titles <=4 words, sentences <=20 words, buttons 1-3 words,
<=40 words of prose per 900px viewport (approximated per board), text >=11px.
Colour (FV-35): family hues are marks; counts coloured text elements per board and
the number of distinct family hues on one board.
"""
import os, re, sys
from html.parser import HTMLParser

sys.path.insert(0, os.path.dirname(__file__))
import common
import shared

FAM = {h.lower(): k for th in common.THEMES for k, h in th.fam.items()}
WORD = re.compile(r"[A-Za-z][A-Za-z'’\-]*")


def style_of(attrs):
    return dict(attrs).get('style') or ''


def px(style, prop):
    m = re.search(rf'(?:^|;)\s*{prop}\s*:\s*([\d.]+)px', style)
    return float(m.group(1)) if m else None


def colour(style):
    m = re.search(r'(?:^|;)\s*color\s*:\s*(#[0-9A-Fa-f]{6})', style)
    return m.group(1).lower() if m else None


class Board(HTMLParser):
    VOID = {'br', 'img', 'input', 'meta', 'link', 'hr', 'path', 'circle', 'rect', 'line', 'polyline', 'stop'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.texts, self.skip = [], [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self.skip += 1
            return
        st = style_of(attrs)
        parent = self.stack[-1] if self.stack else {'size': 16, 'color': None, 'button': False, 'mono': False}
        node = dict(size=px(st, 'font-size') or parent['size'],
                    color=colour(st) or parent['color'],
                    button=parent['button'] or tag == 'button',
                    mono=parent['mono'] or 'mono' in (dict(attrs).get('class') or ''),
                    svg=parent.get('svg') or tag in ('svg', 'text'),
                    sentence=parent.get('sentence') or 'sentence' in (dict(attrs).get('class') or ''))
        if tag not in self.VOID:
            self.stack.append(node)

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.skip -= 1
            return
        if tag not in self.VOID and self.stack:
            self.stack.pop()

    def handle_data(self, data):
        if self.skip or not data.strip() or not self.stack:
            return
        self.texts.append((data.strip(), dict(self.stack[-1])))


def check(path):
    b = Board()
    b.feed(open(path, encoding='utf-8').read())
    h = re.search(r'"height"\s*:\s*(\d+)', open(path, encoding='utf-8').read())
    height = int(h.group(1)) if h else 2000
    issues, prose, hued, hues = [], 0, 0, set()
    for text, n in b.texts:
        words = WORD.findall(text)
        if n['color'] in FAM and not n['svg']:
            hued += 1
            hues.add(FAM[n['color']])
        if n['size'] < 11 and not n['svg']:
            issues.append(f'small {n["size"]:g}px: {text[:40]!r}')
        if n['button']:
            if len(words) > 3:
                issues.append(f'button {len(words)}w: {text[:50]!r}')
            continue
        if n['size'] >= 20 and not n['mono'] and not n.get('sentence') and len(words) > 4:
            issues.append(f'title {len(words)}w: {text[:60]!r}')
        for s in re.split(r'(?<=[.!?])\s+', text):
            sw = WORD.findall(s)
            if len(sw) > 20:
                issues.append(f'sentence {len(sw)}w: {s[:60]!r}')
        if not n['mono'] and n['size'] >= 13 and len(words) >= 6:
            prose += len(words)
    per_view = prose / max(height / 900, 1)
    if per_view > 40:
        issues.append(f'prose {per_view:.0f} words per viewport (>40)')
    phone = 'Phone' in os.path.basename(path)
    cap = shared.PAGE_MAX['phone' if phone else 'desktop']
    if height > cap:
        issues.append(f'height {height} > {cap} (one screen plus one fold)')
    if hued > shared.COLOUR_MAX['hued_text']:
        issues.append(f'colour: {hued} text elements in a family hue (> {shared.COLOUR_MAX["hued_text"]})')
    if len(hues) > shared.COLOUR_MAX['family_hues']:
        issues.append(f'colour: {len(hues)} family hues on one board (> {shared.COLOUR_MAX["family_hues"]})')
    return issues, dict(height=height, hued=hued, hues=len(hues), prose=round(per_view))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--only')]
    only = set()
    for a in sys.argv[1:]:
        if a.startswith('--only'):
            only = set(a.split('=', 1)[1].split(','))
    root = args[0] if args else os.path.join(os.path.dirname(__file__), '..', 'project')
    total = 0
    for f in sorted(os.listdir(root)):
        if not f.endswith('.dc.html'):
            continue
        if only and f.replace('-light', '').replace('.dc.html', '') not in only:
            continue
        issues, m = check(os.path.join(root, f))
        total += len(issues)
        print(f"{f:34} h={m['height']:5} hued-text={m['hued']:3} family-hues={m['hues']} prose/vp={m['prose']:3} issues={len(issues)}")
        for i in issues[:12]:
            print('   ', i)
        if len(issues) > 12:
            print(f'    … {len(issues) - 12} more')
    print('TOTAL issues', total)
    sys.exit(1 if total else 0)


if __name__ == '__main__':
    main()
