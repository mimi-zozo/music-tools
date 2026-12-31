#!/usr/bin/env python3
"""Serve the site locally with browser caching switched off.

The pages are plain files with no build step. Left to itself a browser keeps old copies of
the scripts, and a reload can then show the new page running old code: a button that is in
the markup but does nothing, say. This is `python3 -m http.server` with one header added
that tells the browser to keep nothing, so a plain reload always shows what is on disk.

    python3 serve.py          # http://localhost:8000/
    python3 serve.py 8080     # another port
"""

import functools
import http.server
import os
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    here = os.path.dirname(os.path.abspath(__file__))   # serve the site, wherever this is run from
    http.server.test(HandlerClass=functools.partial(NoCacheHandler, directory=here), port=port)
