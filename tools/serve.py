"""Serve the site at http://localhost:8765 and tell the browser never to cache,
so every reload shows the latest files.

It also answers "Range" requests (a piece of a file instead of all of it).
Browsers need these to jump around in a video; Python's plain file server
always sends the whole file, so the demo videos could not be skipped."""
import functools
import http.server
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RANGE = re.compile(r'bytes=(\d*)-(\d*)$')


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def send_head(self):
        self._range = None
        header = self.headers.get('Range')
        path = self.translate_path(self.path)
        if not header or not os.path.isfile(path):
            return super().send_head()
        match = RANGE.match(header.strip())
        size = os.path.getsize(path)
        if not match or not (match.group(1) or match.group(2)):
            return super().send_head()
        start, end = match.group(1), match.group(2)
        if start:
            start = int(start)
            end = min(int(end), size - 1) if end else size - 1
        else:  # "bytes=-500" means the last 500 bytes
            start = max(size - int(end), 0)
            end = size - 1
        if start >= size or start > end:
            self.send_response(416)
            self.send_header('Content-Range', f'bytes */{size}')
            self.send_header('Content-Length', '0')
            self.end_headers()
            return None
        f = open(path, 'rb')
        f.seek(start)
        self._range = end - start + 1
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(self._range))
        self.end_headers()
        return f

    def copyfile(self, source, outputfile):
        left = getattr(self, '_range', None)
        if left is None:
            return super().copyfile(source, outputfile)
        while left > 0:
            chunk = source.read(min(64 * 1024, left))
            if not chunk:
                break
            outputfile.write(chunk)
            left -= len(chunk)


if __name__ == '__main__':
    handler = functools.partial(NoCache, directory=str(ROOT))
    print('Site running at http://localhost:8765  (close this window to stop)')
    http.server.ThreadingHTTPServer(('', 8765), handler).serve_forever()
