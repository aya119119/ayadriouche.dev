"""Serve the site at http://localhost:8765 and tell the browser never to cache,
so every reload shows the latest files."""
import functools
import http.server
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()


if __name__ == '__main__':
    handler = functools.partial(NoCache, directory=str(ROOT))
    print('Site running at http://localhost:8765  (close this window to stop)')
    http.server.ThreadingHTTPServer(('', 8765), handler).serve_forever()
