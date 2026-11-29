#!/usr/bin/env python3
"""Validate every generated page, local URL, anchor and deploy path in docs/."""
from __future__ import annotations

from collections import Counter
from html.parser import HTMLParser
import importlib.util
import json
from pathlib import Path
import re
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs'
config = json.loads((OUT / 'deployment.json').read_text())
ORIGIN, BASE = config['origin'], config['basePath']
issues, references = [], []
page_ids = {}


def check(condition, message):
    if not condition:
        issues.append(message)


def page_url(path):
    relative = path.relative_to(OUT).as_posix()
    return ORIGIN + BASE + (relative[:-10] if relative.endswith('index.html') else relative)


def json_urls(value, owner):
    if isinstance(value, dict):
        for item in value.values():
            json_urls(item, owner)
    elif isinstance(value, list):
        for item in value:
            json_urls(item, owner)
    elif isinstance(value, str) and (value.startswith('/') and not value.startswith('//') or value.startswith(ORIGIN)):
        references.append((owner, value))


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.path, self.ids, self.h1, self.robots, self.base = path, [], 0, None, None
        self.json_type, self.json_body = None, []

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if attrs.get('id'):
            self.ids.append(attrs['id'])
        if tag == 'h1':
            self.h1 += 1
        if tag == 'meta' and attrs.get('name') == 'robots':
            self.robots = attrs.get('content', '')
        if tag == 'meta' and attrs.get('name') == 'site-base-path':
            self.base = attrs.get('content')
        for key, value in attrs.items():
            if not value:
                continue
            if key in {'href', 'src', 'poster', 'action'} or key.startswith('data-') and value.startswith(('/', ORIGIN)) or tag == 'meta' and key == 'content' and value.startswith(ORIGIN):
                references.append((self.path, value))
            if key == 'srcset':
                references.extend((self.path, candidate.strip().split()[0]) for candidate in value.split(',') if candidate.strip())
        if tag == 'script' and attrs.get('type') in {'application/json', 'application/ld+json'}:
            self.json_type, self.json_body = attrs['type'], []

    def handle_endtag(self, tag):
        if tag == 'script' and self.json_type:
            try:
                json_urls(json.loads(''.join(self.json_body)), self.path)
            except json.JSONDecodeError as error:
                issues.append(f'{self.path.relative_to(OUT)}: invalid embedded JSON: {error}')
            self.json_type = None

    def handle_data(self, data):
        if self.json_type:
            self.json_body.append(data)


pages = sorted(OUT.rglob('*.html'))
for path in pages:
    parser = Page(path)
    parser.feed(path.read_text())
    page_ids[path] = set(parser.ids)
    label = path.relative_to(OUT)
    check(parser.h1 == 1, f'{label}: expected one H1, found {parser.h1}')
    check(not [key for key, count in Counter(parser.ids).items() if count > 1], f'{label}: duplicate IDs')
    check(parser.robots == 'noindex, nofollow', f'{label}: preproduction noindex missing')
    check(parser.base == BASE, f'{label}: incorrect site-base-path metadata')

spec = importlib.util.spec_from_file_location('pages_export', ROOT / 'scripts/build-github-pages.py')
export = importlib.util.module_from_spec(spec)
spec.loader.exec_module(export)
root_urls = export.rooted_urls(ROOT / 'dist')

for path in OUT.rglob('*'):
    if not path.is_file() or path.suffix not in export.TEXT_SUFFIXES:
        continue
    text = path.read_text()
    if BASE != '/':
        check(not root_urls.search(text), f'{path.relative_to(OUT)}: unprefixed root URL remains')
    if path.suffix in {'.json', '.webmanifest'} and path.name != 'deployment.json':
        json_urls(json.loads(text), path)
    elif path.suffix == '.css':
        references.extend((path, match[1].strip(' \"\'')) for match in re.finditer(r'url\(([^)]+)\)', text))
    elif path.suffix == '.xml':
        references.extend((path, match[1]) for match in re.finditer(r'<loc>([^<]+)</loc>', text))
    elif path.suffix == '.ics':
        references.extend((path, line[4:]) for line in text.splitlines() if line.startswith('URL:'))
    elif path.suffix == '.js':
        for match in re.finditer(r'([\x22\x27`])(/[^\x22\x27`\s]*)\1', text):
            value = match[2]
            # Template expressions and concatenated slug prefixes are checked
            # against their real containing route; complete literals are exact.
            if value.startswith(BASE) and value != '/' and (BASE != '/' or root_urls.match(value)):
                references.append((path, value.split('${', 1)[0]))

for owner, value in references:
    if value.startswith(('mailto:', 'tel:', 'data:', 'javascript:')):
        continue
    absolute = urlsplit(urljoin(page_url(owner), value))
    if absolute.scheme + '://' + absolute.netloc != ORIGIN:
        continue
    absolute_path = absolute.path or '/'
    check(absolute_path.startswith(BASE), f'{owner.relative_to(OUT)}: URL escapes mount path: {value}')
    if not absolute_path.startswith(BASE):
        continue
    relative = unquote(absolute_path[len(BASE):])
    target = OUT / relative
    if target.is_dir() or absolute_path.endswith('/'):
        target = target / 'index.html'
    # Prefix literals /assets/ and /oeuvres/ used in JS validation/construction
    # refer to a real directory even when it has no directory index.
    if not target.exists() and owner.suffix == '.js' and (OUT / relative).is_dir():
        continue
    check(target.is_file(), f'{owner.relative_to(OUT)}: missing target: {value}')
    if absolute.fragment and target in page_ids:
        check(unquote(absolute.fragment) in page_ids[target], f'{owner.relative_to(OUT)}: missing anchor: {value}')

manifest = json.loads((OUT / 'manifest.webmanifest').read_text())
check(all(manifest[key] == BASE for key in ('id', 'start_url', 'scope')), 'Manifest id/start_url/scope escape base path')
check((OUT / '.nojekyll').is_file(), 'Missing .nojekyll')
check('Disallow: /' in (OUT / 'robots.txt').read_text(), 'robots.txt must retain preproduction disallow')
check(len(pages) == 57, f'Expected 57 HTML outputs, found {len(pages)}')
check(len(json.loads((OUT / 'assets/gallery-knowledge.json').read_text())['works']) == 40, 'Guide must cover all 40 works')
check((OUT / 'assets/video/patricia-hero-22s.mp4').read_bytes() == (ROOT / 'dist/assets/video/patricia-hero-22s.mp4').read_bytes(), 'Landscape film bytes changed')
check((OUT / 'assets/video/patricia-hero-22s-mobile.mp4').read_bytes() == (ROOT / 'dist/assets/video/patricia-hero-22s-mobile.mp4').read_bytes(), 'Portrait film bytes changed')

if issues:
    raise SystemExit('\n'.join(dict.fromkeys(issues)))
print(f'Pages export verified: {len(pages)} HTML, {len(references)} local/reference checks, 40 works; no broken path, anchor or media.')
