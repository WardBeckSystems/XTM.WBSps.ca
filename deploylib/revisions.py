# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The module revisions of a deploy (XTM (Ward-Beck XTM console) #396): tools/module-revisions.mjs does the work, this file
says when.

- before the build: every module whose own files changed gets its next revision, carried by this version;
- after the checks: a module that changed and has no new revision stops the deploy (also with --ignore-ci), then what the
  checks proved goes into the ledger, and the build gets that ledger;
- a deploy that does not finish its upload, and a dry run, put the ledger back: a revision counts only when it went up.

Used by: deploy.py. Test: tools/check_deploy_revisions.py.
"""
from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

LEDGER = Path('public/module-revisions.json')


class Revisions:
    """The ledger during one deploy: `with Revisions(folder) as revisions`. Set `uploaded` when the build is on the server."""

    def __init__(self, repository: Path):
        self.repository = repository
        self.ledger = repository / LEDGER
        self.uploaded = False
        self.before: bytes | None = None

    def __enter__(self) -> 'Revisions':
        self.before = self.ledger.read_bytes() if self.ledger.is_file() else None
        return self

    def __exit__(self, *_failure) -> None:
        now = self.ledger.read_bytes() if self.ledger.is_file() else None
        if self.uploaded or now == self.before:
            return
        if self.before is None:
            self.ledger.unlink(missing_ok=True)
        else:
            self.ledger.write_bytes(self.before)

    def _run(self, action: str, version: str) -> None:
        tool = subprocess.run(['node', str(self.repository / 'tools' / 'module-revisions.mjs'), action, '--site', version],
                              cwd=self.repository, capture_output=True, text=True)
        print(tool.stdout.strip(), flush=True)
        if tool.returncode != 0:
            print(tool.stderr.strip(), file=sys.stderr)
            sys.exit('❌ Stopped, nothing uploaded: the module revisions are not right (tools/module-revisions.mjs).')

    def assign(self, version: str) -> None:
        """New revisions for the modules that changed, before the build."""
        self._run('assign', version)

    def settle(self, version: str, stage: Path) -> None:
        """The check and the proofs, after the checks of the build in `stage`; the build gets the ledger."""
        self._run('settle', version)
        shutil.copy(self.ledger, stage / LEDGER.name)
