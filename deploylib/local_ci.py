# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The checks of .github/workflows/ci.yml as chunks, run on this machine on the deploy's own build.

Why: the deploy waited up to 30 minutes for GitHub's CI run of HEAD before the upload (user, 2026-12-19: "more
modular but local so threads do the chunks"). The same checks run here, side by side, on the build that goes up.

  source chunks  (need no build; start with the build)   api-types, types, themes, languages
  build chunks   (on the build)                          looks, boards, pages, cards, and each test of
                                                         package.json's test:units, one chunk each
  alone chunks   (on the build, after all the others)    the launch perf against its baseline, and the perf budget
The module faces (the golden gate) and the perf budget are deploy.py's own chunks: they say more than pass or fail.
Keep this list in step with ci.yml: a check added there is added here.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from .chunks import Chunk


def source_chunks() -> list[Chunk]:
    """The checks of ci.yml's check job that read the source only."""
    return [
        Chunk('api-types', ['node tools/gen-types.mjs --check']),
        Chunk('types', ['node_modules/.bin/tsc --noEmit']),
        Chunk('themes', ['npm run -s check:themes']),
        Chunk('languages', ['node Rosetta.WBSps.ca/tools/check-rosetta.mjs']),
    ]


def unit_tests(repo: Path) -> list[str]:
    """The npm scripts that package.json's test:units runs, in order. Why: each its own chunk."""
    scripts = json.loads((repo / 'package.json').read_text(encoding='utf-8'))['scripts']
    return re.findall(r'npm run (test:[\w-]+)', scripts.get('test:units', ''))


def build_chunks(repo: Path, build: Path) -> list[Chunk]:
    """The checks of ci.yml's faces and cards jobs, on `build`; the module faces are deploy.py's golden gate."""
    b = str(build)
    out = [
        Chunk('looks', [f'node tools/check-looks.mjs --dir {b}', f'node tools/check-looks.mjs --dir {b} --check refit --reduced-motion']),
        Chunk('boards', [f'npm run -s test:module-pcb -- --dir {b} --looks wbs-ca']),
        Chunk('set-labels', [f'npm run -s test:set-labels -- --dir {b}']),
        Chunk('monitoring-key', [f'npm run -s test:monitoring-key -- --dir {b}']),
        Chunk('no-input', [f'npm run -s test:no-input -- --dir {b}']),
        Chunk('view-wait', [f'npm run -s test:view-wait -- --dir {b}']),
        Chunk('cards', ['npm run -s test:module-cards', f'node tools/check-module-cards.mjs --dir {b}']),
    ]
    out += [Chunk(t.removeprefix('test:'), [f'npm run -s {t}']) for t in unit_tests(repo)]
    return out


def alone_chunks(build: Path) -> list[Chunk]:
    """The checks that time the launch: run alone, after every other chunk. Why: beside ten headless pages the launch's
    long tasks double, and the baseline is a quiet machine's (the first threaded deploy failed it on load alone)."""
    perf = ('for try in 1 2 3; do node tools/perf-launch.mjs --dir {b} --baseline docs/perf-baseline.json --top 5 && exit 0; '
            'code=$?; [ "$code" -ne 1 ] && exit "$code"; echo "launch $try of 3 over the baseline"; done; exit 1').format(b=str(build))
    return [Chunk('perf-baseline', [perf])]
