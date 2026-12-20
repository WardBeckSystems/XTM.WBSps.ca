#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Ward-Beck Systems XTM (Ward-Beck XTM console), model XTM-4: Standalone Local Server
Serves the XTM standalone web app and launches your default browser.
"""

import http.server
import socketserver
import webbrowser
import os
import sys

PORT = 8080
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *positional_arguments, **keyword_arguments):
        super().__init__(*positional_arguments, directory=DIRECTORY, **keyword_arguments)

    def end_headers(self):
        # Enable CORS (Cross-Origin Resource Sharing) and disable caching during local development
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

def run_server():
    os.chdir(DIRECTORY)
    port = PORT
    maximum_tries = 10
    httpd = None

    for _ in range(maximum_tries):
        try:
            socketserver.TCPServer.allow_reuse_address = True
            httpd = socketserver.TCPServer(("", port), Handler)
            break
        except OSError:
            port += 1

    if not httpd:
        print(f"Error: Could not bind to ports {PORT}-{PORT + maximum_tries}")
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
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        httpd.server_close()

if __name__ == '__main__':
    run_server()
