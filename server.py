#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Ward-Beck Systems XTM (Ward-Beck XTM console), model XTM-4: Standalone Local Server
Serves the built web app (the build output folder) to this computer only, and launches your default browser.
The source folder is never served: it can hold private clones, member builds and passwords.
"""

import functools
import http.server
import os
import sys
import webbrowser

# the loopback address: no other computer on the network can connect
HOST = '127.0.0.1'
PORT = 8080
DIRECTORY = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dist')


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # disable caching, so a new build shows at once; no header lets another website read the answers
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()


def create_server(port, directory=DIRECTORY):
    handler = functools.partial(Handler, directory=directory)
    return http.server.ThreadingHTTPServer((HOST, port), handler)


def run_server():
    if not os.path.isfile(os.path.join(DIRECTORY, 'index.html')):
        print(f"Error: there is no built application in {DIRECTORY}. Run: npm run build")
        sys.exit(1)

    port = PORT
    maximum_tries = 10
    local_server = None

    for _ in range(maximum_tries):
        try:
            local_server = create_server(port)
            break
        except OSError:
            port += 1

    if not local_server:
        print(f"Error: Could not bind to ports {PORT}-{PORT + maximum_tries - 1}")
        sys.exit(1)

    url = f"http://localhost:{port}"
    print("=" * 68)
    print("  Ward-Beck Systems — XTM-4 Precision Audio Test Meter")
    print(f"  Local Server Running at: {url}")
    print("=" * 68)
    print("  • Listening to Soundcard: Click 'Listen to Soundcard'")
    print("  • Listening to Computer Audio Output: Click 'Listen to Computer Output'")
    print("  • Press Ctrl+C to stop the server.")
    print("=" * 68)

    try:
        webbrowser.open(url)
    except Exception:
        pass

    try:
        local_server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        local_server.server_close()


if __name__ == '__main__':
    run_server()
