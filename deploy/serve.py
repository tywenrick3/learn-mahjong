#!/usr/bin/env python3
"""Static file server for the game on the Pi.

Tells browsers and Cloudflare to check for a newer copy on every visit
(Cache-Control: no-cache), so an update shows up without a hard refresh.
Usage: serve.py <folder> [port]
"""
import functools
import http.server
import sys

folder = sys.argv[1]
port = int(sys.argv[2]) if len(sys.argv) > 2 else 8765


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


http.server.ThreadingHTTPServer.daemon_threads = True
http.server.ThreadingHTTPServer(
    ('0.0.0.0', port), functools.partial(Handler, directory=folder)
).serve_forever()
