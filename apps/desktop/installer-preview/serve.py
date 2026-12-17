#!/usr/bin/env python3
"""Serve the installer concepts locally without stale browser/proxy caches."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PreviewHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        # Each preview refresh should retrieve the current files, even when a
        # proxy or browser sends a conditional request from an earlier design.
        for name in ("If-Modified-Since", "If-None-Match"):
            if name in self.headers:
                del self.headers[name]
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()


if __name__ == "__main__":
    handler = partial(PreviewHandler, directory=str(Path(__file__).resolve().parent))
    ThreadingHTTPServer(("0.0.0.0", 4175), handler).serve_forever()
