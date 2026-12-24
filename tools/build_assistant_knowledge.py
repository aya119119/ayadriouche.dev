"""Build the portfolio assistant's knowledge from the site itself.

Reads the visible text of index.html (About, Experience, Projects and every
case study, Achievements, Contact) and the toolkit data, and writes
assistant/worker/src/knowledge.js. The assistant answers ONLY from this text,
so it can never know more than the site says.

Unfinished "[To add: ...]" placeholders are left out.

It also adds Aya's own answers from assistant/about-me.md (not shown on the
site): only questions she has answered are included.

Run after changing the site's content, then redeploy the worker:
    python tools/build_assistant_knowledge.py
    cd assistant/worker && npx wrangler deploy
"""
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / 'index.html'
OUT = ROOT / 'assistant' / 'worker' / 'src' / 'knowledge.js'
ABOUT_ME = ROOT / 'assistant' / 'about-me.md'

SECTIONS = ['about', 'experiences', 'projects', 'community', 'contact']
SKIP_TAGS = {'script', 'style', 'svg', 'canvas', 'button', 'form', 'template', 'noscript'}
BLOCK_TAGS = {'p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'dt', 'dd', 'figcaption', 'blockquote', 'tr', 'div', 'section', 'article', 'header'}
PLACEHOLDER = re.compile(r'\[To add[^\]]*\]', re.I)


class SiteText(HTMLParser):
    """Collects readable text per top-level section, skipping decoration."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []          # (tag, skip) for open elements
        self.section = None      # id of the section being read
        self.section_depth = 0
        self.out = {}            # section id -> list of lines
        self.line = []

    def skipping(self):
        return any(skip for _, skip in self.stack)

    def flush(self):
        text = ' '.join(''.join(self.line).split())
        text = PLACEHOLDER.sub('', text).strip(' ·—-')
        if text and self.section:
            self.out.setdefault(self.section, []).append(text)
        self.line = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = (a.get('class') or '').split()
        skip = (
            tag in SKIP_TAGS
            or a.get('aria-hidden') == 'true'
            or a.get('hidden') is not None
            or 'placeholder' in classes
            or 'cs-placeholder' in classes
            or 'cs-media' in classes
            or 'cs-toc' in classes
            or 'cs-pager' in classes
            or 'cs-top' in classes
        )
        if tag == 'section' and a.get('id'):
            sid = a['id']
            is_case = 'case-study' in classes
            if self.section is None and (sid in SECTIONS or is_case):
                self.flush()
                self.section = sid
                self.section_depth = len(self.stack) + 1
        if tag in BLOCK_TAGS or tag == 'br':
            self.flush()
        elif tag in ('span', 'a', 'strong', 'em', 'b') and self.line:
            self.line.append(' ')
        if tag in ('h1', 'h2', 'h3', 'h4') and not self.skipping() and not skip:
            self.line.append('#' * int(tag[1]) + ' ')
        if tag not in ('br', 'img', 'input', 'meta', 'link', 'wbr', 'hr', 'source'):
            self.stack.append((tag, skip))

    def handle_endtag(self, tag):
        if tag in BLOCK_TAGS:
            self.flush()
        # Pop to the matching tag (tolerant of sloppy HTML).
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break
        if self.section and len(self.stack) < self.section_depth:
            self.flush()
            self.section = None

    def handle_data(self, data):
        if self.section and not self.skipping():
            self.line.append(data)


def toolkit_text():
    """The toolkit lives in toolkit/data.js; read it through Node."""
    script = "import('./toolkit/data.js').then(m => console.log(JSON.stringify(m.categories)))"
    try:
        raw = subprocess.run(['node', '--input-type=module', '-e', script], cwd=ROOT, capture_output=True, check=True).stdout.decode('utf-8')
    except (OSError, subprocess.CalledProcessError) as error:
        sys.exit(f'Could not read toolkit/data.js with Node: {error}')
    lines = ['## Toolkit (technologies, and where Aya used them)']
    for cat in json.loads(raw):
        lines.append(f"### {cat['name']}")
        for t in cat['techs']:
            uses = '' if PLACEHOLDER.search(t.get('uses', '')) else t.get('uses', '')
            lines.append(f"- {t['name']}: {t['what']}" + (f' Where: {uses}' if uses else ''))
    return '\n'.join(lines)


def about_me_text():
    """Aya's answers from about-me.md: '### question' then the answer lines.
    Hints ('>' lines), the instructions at the top and empty answers are skipped."""
    if not ABOUT_ME.exists():
        return None
    pairs, question, answer = [], None, []

    def close():
        text = ' '.join(a for a in answer if a).strip()
        if question and text:
            pairs.append(f'- {question} {text}')

    for raw in ABOUT_ME.read_text(encoding='utf-8').splitlines():
        line = raw.strip()
        if line.startswith('### '):
            close()
            question, answer = line[4:].strip(), []
        elif line.startswith('## ') or line.startswith('# '):
            close()
            question, answer = None, []
        elif question and line and not line.startswith('>'):
            answer.append(line)
    close()
    if not pairs:
        return None
    return ('## Section: personal\n'
            'In Aya\'s own words (answers she wrote herself; "I" means Aya):\n' + '\n'.join(pairs))


def main():
    parser = SiteText()
    parser.feed(INDEX.read_text(encoding='utf-8'))
    parser.flush()
    parts = []
    for sid, lines in parser.out.items():
        # Drop consecutive duplicates (titles repeated by the layout).
        clean = [l for i, l in enumerate(lines) if l and (i == 0 or l != lines[i - 1])]
        if sid.startswith('project-'):
            parts.append(f'## Case study ({sid.removeprefix("project-")}, link: #projects/{sid.removeprefix("project-")})\n' + '\n'.join(clean))
        else:
            parts.append(f'## Section: {sid}\n' + '\n'.join(clean))
    parts.append(toolkit_text())
    personal = about_me_text()
    if personal:
        parts.append(personal)
    knowledge = '\n\n'.join(parts)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        '// Generated by tools/build_assistant_knowledge.py from the site. Do not edit by hand.\n'
        f'export const KNOWLEDGE = {json.dumps(knowledge, ensure_ascii=False)};\n',
        encoding='utf-8', newline='\n')
    print(f'Wrote {OUT.relative_to(ROOT)}: {len(knowledge):,} characters, {len(parts)} parts')


if __name__ == '__main__':
    main()
