# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The checks of .github/workflows/ci.yml as chunks, run on this machine on the deploy's own build.

Why: the deploy waited up to 30 minutes for GitHub's CI (continuous integration) run of HEAD before the upload (user, 2026-12-19: "more
modular but local so threads do the chunks"). The same checks run here, side by side, on the build that goes up.

  source chunks  (need no build; start with the build)   api-types, types, themes, languages
  build chunks   (on the build)                          looks, boards, pages, cards, and each test of
                                                         package.json's test:units, one chunk each
  alone chunks   (on the build, after all the others)    the launch performance against its baseline, and the
                                                         performance budget
The module faces (the golden gate) and the performance budget are deploy.py's own chunks: they say more than pass or fail.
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
        Chunk('languages', ['node "SUB MODULE - Rosetta.WBSps.ca/tools/check-rosetta.mjs"']),
    ]


def unit_tests(repository: Path) -> list[str]:
    """The npm scripts that package.json's test:units runs, in order. Why: each its own chunk."""
    scripts = json.loads((repository / 'package.json').read_text(encoding='utf-8'))['scripts']
    return re.findall(r'npm run (test:[\w-]+)', scripts.get('test:units', ''))


def build_chunks(repository: Path, build: Path, proofs: str = '') -> list[Chunk]:
    """The checks of ci.yml's faces and cards jobs, on `build`; the module faces are deploy.py's golden gate.

    proofs: the options of the stored test results (tools/proofs.mjs), for the checks that reuse them."""
    build_folder = str(build)
    out = [
        Chunk('looks', [f'node tools/check-looks.mjs --dir {build_folder}{proofs}', f'node tools/check-looks.mjs --dir {build_folder} --check refit --reduced-motion{proofs}']),
        Chunk('boards', [f'npm run -s test:module-pcb -- --dir {build_folder} --looks wbs-ca']),
        Chunk('set-labels', [f'npm run -s test:set-labels -- --dir {build_folder}']),
        Chunk('monitoring-key', [f'npm run -s test:monitoring-key -- --dir {build_folder}']),
        Chunk('view-wait', [f'npm run -s test:view-wait -- --dir {build_folder}']),
        Chunk('cards', ['npm run -s test:module-cards', f'node tools/check-module-cards.mjs --dir {build_folder}{proofs}']),
    ]
    out += [Chunk(script.removeprefix('test:'), [f'npm run -s {script}']) for script in unit_tests(repository)]
    return out


def alone_chunks(build: Path) -> list[Chunk]:
    """The checks that time the launch: run alone, after every other chunk. Why: beside ten headless pages the launch's
    long tasks double, and the baseline is a quiet machine's (the first threaded deploy failed it on load alone)."""
    launch_check = ('for try in 1 2 3; do node tools/perf-launch.mjs --dir {build_folder} --baseline docs/perf-baseline.json --top 5 && exit 0; '
            'code=$?; [ "$code" -ne 1 ] && exit "$code"; echo "launch $try of 3 over the baseline"; done; exit 1').format(build_folder=str(build))
    return [Chunk('perf-baseline', [launch_check])]
