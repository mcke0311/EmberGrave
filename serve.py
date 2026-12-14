#!/usr/bin/env python3
"""EMBERGRAVE dev server — serves the game with caching fully DISABLED so edits
to JS/CSS ALWAYS show up on reload. Plain `python -m http.server` caches files
(and returns 304 Not Modified), which makes code changes appear not to take
effect. This server is also threaded so the browser's many parallel script
requests all load reliably.  Run:  python serve.py   then open http://localhost:8741 """
import http.server
import json
import os
import re

PORT = 8741
ROOT = os.path.dirname(os.path.abspath(__file__))
os.chdir(ROOT)

# files the editor is allowed to write (kept inside js/, no path traversal)
SAVABLE = {"data_overrides": os.path.join(ROOT, "js", "data_overrides.js")}


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    # Reuse connections for sprite bundles, especially with multiple local clients.
    protocol_version = "HTTP/1.1"
    # ES modules require a JavaScript MIME type. Windows file associations and
    # alternate Python installs can otherwise label .mjs as plain text.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".mjs": "text/javascript",
        ".js": "text/javascript",
        ".mp3": "audio/mpeg",
        ".mp4": "video/mp4",
    }

    def do_GET(self):
        # Chrome seeks by requesting one byte interval. A 200 response to
        # that request makes the local scene reel and voice samples restart.
        request = self.headers.get("Range", "")
        match = re.fullmatch(r"bytes=(\d{0,18})-(\d{0,18})", request)
        if not match or not any(match.groups()) or "If-Range" in self.headers:
            return super().do_GET()
        path = self.translate_path(self.path)
        if not path.lower().endswith((".mp4", ".mp3")) or not os.path.isfile(path):
            return super().do_GET()
        try:
            media = open(path, "rb")
        except OSError:
            return self.send_error(404)
        with media:
            size = os.fstat(media.fileno()).st_size
            first, last = match.groups()
            start = int(first) if first else max(0, size - int(last))
            end = min(int(last), size - 1) if first and last else size - 1
            if start > end:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            remaining = end - start + 1
            self.send_response(206)
            self.send_header("Content-Type", self.guess_type(path))
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Content-Length", str(remaining))
            self.end_headers()
            media.seek(start)
            try:
                while remaining:
                    block = media.read(min(65536, remaining))
                    if not block:
                        self.close_connection = True
                        break
                    self.wfile.write(block)
                    remaining -= len(block)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                self.close_connection = True  # The player skipped or sought again.

    def do_POST(self):
        # Editor responses have no Content-Length; close to delimit their bodies.
        self.close_connection = True
        # editor.html saves generated override files here, e.g. POST /api/save/data_overrides
        if self.path.startswith("/api/save/"):
            key = self.path[len("/api/save/"):].strip("/")
            dest = SAVABLE.get(key)
            if not dest:
                self.send_response(404); self.end_headers()
                self.wfile.write(b'{"ok":false,"error":"unknown target"}')
                return
            try:
                length = int(self.headers.get("Content-Length", 0))
                body = self.rfile.read(length).decode("utf-8")
                with open(dest, "w", encoding="utf-8", newline="\n") as fh:
                    fh.write(body)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"ok": True, "bytes": len(body), "path": os.path.relpath(dest, ROOT)}).encode())
            except Exception as exc:  # noqa: BLE001 — report any write failure to the editor
                self.send_response(500); self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": str(exc)}).encode())
            return
        self.send_response(404); self.end_headers()

    def send_head(self):
        # Strip conditional-request headers so we NEVER answer 304 — always
        # send the current file. (Belt and suspenders with the no-store header.)
        for h in ("If-Modified-Since", "If-None-Match", "If-Range"):
            while h in self.headers:
                del self.headers[h]
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


if __name__ == "__main__":
    # ThreadingHTTPServer handles the browser's parallel <script> requests at once.
    httpd = http.server.ThreadingHTTPServer(("", PORT), NoCacheHandler)
    httpd.daemon_threads = True
    print(f"EMBERGRAVE serving (no-cache, threaded) at http://localhost:{PORT}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        httpd.shutdown()
