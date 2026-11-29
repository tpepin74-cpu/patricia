#!/usr/bin/env python3
"""Build the gallery and export a self-contained GitHub Pages project site."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
TEXT_SUFFIXES = {'.html', '.css', '.js', '.json', '.xml', '.webmanifest', '.ics', '.svg', '.txt'}


def deployment(origin: str, base_path: str) -> tuple[str, str]:
    origin = origin.rstrip('/')
    parsed = urlsplit(origin)
    if parsed.scheme not in {'https', 'http'} or not parsed.netloc or parsed.path or parsed.query or parsed.fragment or parsed.username or parsed.password:
        raise ValueError('origin must be an http(s) origin, without a path, credentials, query or fragment')
    if not base_path.startswith('/') or not base_path.endswith('/') or '//' in base_path or '..' in base_path or not re.fullmatch(r'/[A-Za-z0-9_./-]*', base_path):
        raise ValueError('basePath must begin and end with / and contain URL-safe path segments')
    return origin, base_path


def rooted_urls(dist: Path) -> re.Pattern:
    # Derive the accepted first segments from the real output, rather than a
    # hand-maintained list of gallery routes. This deliberately excludes bare
    # slash JS values, which are also used for splitting paths and validation.
    roots = '|'.join(re.escape(p.name) for p in sorted(dist.iterdir()) if p.name not in {'.nojekyll'})
    return re.compile(r'(?<![A-Za-z0-9_./:%\\-])/(?=(?:' + roots + r')(?:/|[?#\s\x22\x27`<>);,\]}]|$))')


def rewrite_text(text: str, origin: str, base_path: str, root_urls: re.Pattern) -> str:
    if base_path == '/':
        return text
    # Absolute canonical, OG, JSON-LD, calendar and sitemap URLs are authored
    # against origin during the root build. Only this site's origin changes.
    text = text.replace(origin + '/', origin + base_path)
    for quote in ('"', "'"):
        text = text.replace(quote + origin + quote, quote + origin + base_path + quote)
    text = root_urls.sub(base_path, text)
    # Bare home links (including /#creation) cannot use the general JS rewrite.
    text = re.sub(r'(\b(?:href|src|action|poster|data-[\w-]+)\s*=\s*[\x22\x27])/(?=[?#\x22\x27])', lambda match: match[1] + base_path, text)
    text = text.replace('<meta name="site-base-path" content="/">', '<meta name="site-base-path" content="' + base_path + '">')
    return text


def export_site(origin: str, base_path: str) -> None:
    dist, output = ROOT / 'dist', ROOT / 'docs'
    root_urls = rooted_urls(dist)
    source_match = re.search(r'<link rel="canonical" href="([^"]+)"', (dist / 'index.html').read_text())
    if not source_match:
        raise ValueError('dist/index.html must contain a canonical URL before export')
    source_origin = source_match[1].rstrip('/')
    if output.is_symlink():
        raise ValueError('Refusing to replace a symlink at docs/')
    if output.exists():
        shutil.rmtree(output)
    shutil.copytree(dist, output, ignore=shutil.ignore_patterns('qa', '.DS_Store'))
    for path in output.rglob('*'):
        if path.is_file() and path.suffix in TEXT_SUFFIXES:
            try:
                original = path.read_text(encoding='utf-8')
            except UnicodeDecodeError:
                continue
            updated = rewrite_text(original.replace(source_origin, origin), origin, base_path, root_urls)
            if path.suffix in {'.json', '.webmanifest'}:
                def home_urls(value):
                    if isinstance(value, dict):
                        return {key: home_urls(item) for key, item in value.items()}
                    if isinstance(value, list):
                        return [home_urls(item) for item in value]
                    if isinstance(value, str) and (value == '/' or value.startswith(('/#', '/?'))):
                        return base_path + value[1:]
                    return value
                updated = json.dumps(home_urls(json.loads(updated)), ensure_ascii=False, indent=2) + '\n'
            if updated != original:
                path.write_text(updated, encoding='utf-8')
    manifest = output / 'manifest.webmanifest'
    data = json.loads(manifest.read_text())
    for key in ('id', 'start_url', 'scope'):
        data[key] = base_path
    manifest.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    (output / '.nojekyll').write_text('')
    # Deliberately retained: this repository is a review / preproduction site.
    (output / 'robots.txt').write_text('User-agent: *\nDisallow: /\n')
    (output / 'deployment.json').write_text(json.dumps({'origin': origin, 'basePath': base_path, 'noindex': True}, indent=2) + '\n')
    print(f'GitHub Pages export: {output} → {origin}{base_path}')


def main() -> None:
    config = json.loads((ROOT / 'site.config.json').read_text())
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', default=config['origin'])
    parser.add_argument('--base-path', default=config['basePath'])
    parser.add_argument('--export-only', action='store_true', help='Export the existing dist; normal builds regenerate it first')
    args = parser.parse_args()
    origin, base_path = deployment(args.origin, args.base_path)
    if not args.export_only:
        env = {**os.environ, 'SITE_ORIGIN': origin}
        for command in ([sys.executable, 'generate.py'], [sys.executable, 'scripts/build-gallery-knowledge.py'], ['node', 'scripts/build-motion.mjs']):
            subprocess.run(command, cwd=ROOT, env=env, check=True)
    export_site(origin, base_path)
    subprocess.run([sys.executable, 'scripts/check-github-pages.py'], cwd=ROOT, check=True)


if __name__ == '__main__':
    main()
