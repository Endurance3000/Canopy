"""
Local development server for Canopy/frontend.

Serves static files from ./frontend and forwards /api/* and /media/* requests
same-origin to the local Django backend, matching Vercel's vercel.json rewrites.
"""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import os

ROOT_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = ROOT_DIR / 'frontend'
BACKEND_URL = os.environ.get('BACKEND_URL', 'http://127.0.0.1:8000').rstrip('/')
FRONTEND_PORT = int(os.environ.get('FRONTEND_PORT', '5500'))

CLEAN_ROUTES = {
    '/explore': '/explore.html',
    '/upload': '/upload.html',
    '/login': '/login.html',
    '/signup': '/signup.html',
}


class CanopyDevHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND_DIR), **kwargs)

    def _should_proxy(self, raw_path):
        clean_path = urlsplit(raw_path).path
        return clean_path.startswith('/api/') or clean_path.startswith('/media/')

    def _proxy_request(self):
        target_url = f'{BACKEND_URL}{self.path}'
        content_length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(content_length) if content_length > 0 else None

        headers = {}
        for key, value in self.headers.items():
            if key.lower() in ('host', 'connection', 'content-length', 'accept-encoding'):
                continue
            headers[key] = value
        headers['X-Forwarded-Proto'] = 'http'

        req = Request(target_url, data=body, headers=headers, method=self.command)
        try:
            with urlopen(req) as resp:
                self._write_proxy_response(resp.status, resp.headers, resp.read())
        except HTTPError as err:
            self._write_proxy_response(err.code, err.headers, err.read())
        except Exception as exc:
            payload = f'{{"detail": "Backend proxy error: {exc}"}}'.encode('utf-8')
            self.send_response(502)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    def _write_proxy_response(self, status_code, resp_headers, content):
        self.send_response(status_code)
        for key, value in resp_headers.items():
            lower = key.lower()
            if lower in ('transfer-encoding', 'connection', 'content-length', 'server', 'date'):
                continue
            self.send_header(key, value)
        self.send_header('Content-Length', str(len(content)))
        self.end_headers()
        if content:
            self.wfile.write(content)

    def _rewrite_clean_path(self):
        parsed = urlsplit(self.path)
        clean_path = parsed.path.rstrip('/') or '/'
        target = CLEAN_ROUTES.get(clean_path)
        if not target:
            if clean_path.startswith('/photo/') and clean_path != '/photo.html':
                target = '/photo.html'
            elif clean_path.startswith('/profile/') and clean_path != '/profile.html':
                target = '/profile.html'
        if target:
            self.path = f'{target}?{parsed.query}' if parsed.query else target

    def do_GET(self):
        if self._should_proxy(self.path):
            return self._proxy_request()
        self._rewrite_clean_path()
        return super().do_GET()

    def do_POST(self):
        if self._should_proxy(self.path):
            return self._proxy_request()
        self.send_error(405, 'Method Not Allowed')

    def do_PUT(self):
        if self._should_proxy(self.path):
            return self._proxy_request()
        self.send_error(405, 'Method Not Allowed')

    def do_DELETE(self):
        if self._should_proxy(self.path):
            return self._proxy_request()
        self.send_error(405, 'Method Not Allowed')


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', FRONTEND_PORT), CanopyDevHandler)
    print(f'Canopy frontend running at http://127.0.0.1:{FRONTEND_PORT} (proxying /api/* -> {BACKEND_URL})')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nShutting down frontend server.')
        server.server_close()
