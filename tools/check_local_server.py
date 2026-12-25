#!/usr/bin/env python3
# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""
Checks that the local server (server.py) serves the built application only, to this computer only.

Reads:   server.py
Writes:  nothing outside a temporary folder
Usage:   python3 tools/check_local_server.py
"""

import os
import sys
import tempfile
import threading
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.dont_write_bytecode = True

import server  # noqa: E402


def status_of(url):
    try:
        with urllib.request.urlopen(url, timeout=5) as response:
            return response.status, response.headers
    except urllib.error.HTTPError as error:
        return error.code, error.headers


def main():
    assert server.DIRECTORY == os.path.join(ROOT, 'dist'), 'the server must serve dist/ only'

    with tempfile.TemporaryDirectory() as folder:
        served = os.path.join(folder, 'dist')
        os.mkdir(served)
        for path in (os.path.join(served, 'index.html'), os.path.join(folder, '.env')):
            with open(path, 'w', encoding='utf-8') as file:
                file.write('test\n')

        local_server = server.create_server(0, served)
        thread = threading.Thread(target=local_server.serve_forever, daemon=True)
        thread.start()
        try:
            host, port = local_server.server_address[:2]
            assert host == '127.0.0.1', f'the server listens on {host}, not on this computer only'
            base = f'http://127.0.0.1:{port}'

            status, headers = status_of(f'{base}/index.html')
            assert status == 200, f'index.html answered {status}'
            assert headers.get('Access-Control-Allow-Origin') is None, 'another website can read the answers'

            for path in ('/.env', '/../.env', '/%2e%2e/.env', '/%2e%2e%2f.env'):
                status, _ = status_of(base + path)
                assert status == 404, f'{path} answered {status}: a file outside the served folder'
        finally:
            local_server.shutdown()
            local_server.server_close()

    print('check_local_server: the local server serves dist/ only, on 127.0.0.1, with no cross-origin header')


if __name__ == '__main__':
    main()
