#!/usr/bin/env python3
"""Serve docs under its actual configured prefix without moving or copying it."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs'
BASE = json.loads((OUT / 'deployment.json').read_text())['basePath']


class ProjectHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        self.route(super().do_GET)

    def do_HEAD(self):
        self.route(super().do_HEAD)

    def route(self, method):
        request = urlsplit(self.path)
        if request.path == '/' and BASE != '/':
            self.send_response(302)
            self.send_header('Location', BASE)
            self.end_headers()
            return
        if not request.path.startswith(BASE):
            self.send_error(404, 'Outside the project base path')
            return
        self.path = '/' + self.path[len(BASE):]
        method()


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--port', type=int, default=8000)
args = parser.parse_args()
server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(ProjectHandler, directory=OUT))
print(f'Preview: http://127.0.0.1:{args.port}{BASE}', flush=True)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
