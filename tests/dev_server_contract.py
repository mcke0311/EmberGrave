"""Exercise real HTTP responses with deliberately incorrect OS MIME mappings."""
import http.client
import importlib.util
import mimetypes
from pathlib import Path
import threading
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("game_server", ROOT / "serve.py")
game_server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(game_server)


class ServerContract(unittest.TestCase):
    def test_media_seek(self):
        server = game_server.http.server.ThreadingHTTPServer(
            ("127.0.0.1", 0), game_server.NoCacheHandler
        )
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        conn = http.client.HTTPConnection(*server.server_address, timeout=5)
        try:
            for path, mime in (
                (ROOT / "docs/roads/introductions.mp4", "video/mp4"),
                (next((ROOT / "assets/voices").glob("*.mp3")), "audio/mpeg"),
            ):
                size = path.stat().st_size
                url = "/" + path.relative_to(ROOT).as_posix() + "?preview=1"
                with path.open("rb") as media:
                    for interval, start, end in (
                        ("7-126", 7, 126),
                        ("-68", size - 68, size - 1),
                        (f"{size - 89}-", size - 89, size - 1),
                        (f"{size - 12}-{size + 99}", size - 12, size - 1),
                    ):
                        conn.request("GET", url, headers={"Range": "bytes=" + interval})
                        response = conn.getresponse()
                        self.assertEqual(response.status, 206)
                        self.assertEqual(response.getheader("Content-Type"), mime)
                        self.assertEqual(response.getheader("Accept-Ranges"), "bytes")
                        self.assertIn("no-store", response.getheader("Cache-Control"))
                        self.assertEqual(response.getheader("Content-Range"), f"bytes {start}-{end}/{size}")
                        media.seek(start)
                        self.assertEqual(response.read(), media.read(end - start + 1))
                    conn.request("GET", url, headers={"Range": f"bytes={size}-"})
                    response = conn.getresponse()
                    self.assertEqual(response.status, 416)
                    self.assertEqual(response.getheader("Content-Range"), f"bytes */{size}")
                    self.assertEqual(response.read(), b"")
        finally:
            conn.close()
            server.shutdown()
            server.server_close()
            worker.join(timeout=5)

    def test_browser_module_responses(self):
        mimetypes.init()
        original = {ext: mimetypes.types_map.get(ext) for ext in (".mjs", ".js")}
        for ext in original:
            mimetypes.types_map[ext] = "text/plain"
        server = game_server.http.server.ThreadingHTTPServer(
            ("127.0.0.1", 0), game_server.NoCacheHandler
        )
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            for path in (
                "/js/character_catalog3d.mjs",
                "/js/character3d.mjs?v=18",
                "/js/character_forms3d.mjs?v=9",
                "/js/player3d.js?v=19",
                "/js/vendor/three/three.module.min.js",
            ):
                with self.subTest(path=path):
                    conn = http.client.HTTPConnection(*server.server_address, timeout=5)
                    try:
                        conn.request("GET", path, headers={
                            "If-Modified-Since": "Wed, 01 Jan 2099 00:00:00 GMT"
                        })
                        response = conn.getresponse()
                        body = response.read()
                        self.assertEqual(response.status, 200)
                        self.assertEqual(response.getheader("Content-Type"), "text/javascript")
                        self.assertIn("no-store", response.getheader("Cache-Control"))
                        self.assertEqual(body, (ROOT / path[1:].split("?")[0]).read_bytes())
                    finally:
                        conn.close()
        finally:
            server.shutdown()
            server.server_close()
            worker.join(timeout=5)
            for ext, value in original.items():
                if value is None:
                    mimetypes.types_map.pop(ext, None)
                else:
                    mimetypes.types_map[ext] = value


if __name__ == "__main__":
    unittest.main()
