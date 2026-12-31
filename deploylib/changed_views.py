# Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
"""The short check of a minor revision: which views did the change touch, and the chunks that look at them (XTM (Ward-Beck XTM console) #262).

Why: a minor revision skips the whole face and look checks and does not wait for CI (continuous integration), so a
visible fault could reach the site with no check having looked at the view.

Since the last FULL deploy (deploylib/minor.py):
- a changed module repository (one with test/module-test.json): its faces against their golden snapshots (the
  golden gate), and its views in every look (tools/check-looks.mjs);
- a changed file of shared code (anything else that goes into the build): every view opens, in wbs-ca and in each
  look whose css/themes/<look>.css changed;
- documents, tools and tests of the XTM itself: nothing to look at.
A doubt (no full deploy found, git fails, nothing seen to have changed): every view opens.

Usage:  python3 -m deploylib.changed_views [--self-test]   (without it: prints what would be checked now)
"""
from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path

from .chunks import Chunk
from .minor import changes, last_full

NOT_IN_THE_BUILD = ('docs/', 'tools/', 'test/', 'deploylib/', '.github/', 'dist/', 'deploy.py', 'deploy.sh')
EVERY_VIEW_PROCESSES = 3  # one look is one browser page at a time: the views are dealt to this many processes


@dataclass
class Plan:
    repositories: list[str]  # module repositories whose faces are compared with their golden snapshots
    module_views: list[str]  # their views: opened in every look
    every_view: bool         # shared code changed: every view opens
    looks: list[str]         # with every_view: the looks to open them in


def stage_views(repository: Path) -> list[str]:
    """The views with a stage, read from the switcher's STAGES, as tools/check-looks.mjs reads them."""
    source = (repository / 'src/app/switcher/view-table.ts').read_text(encoding='utf-8')
    block = re.search(r'const STAGES[^=]*= \{([\s\S]*?)\n\};', source)
    views = re.findall(r"^\s+(\w+): \{ ids: \['\w+'", block.group(1) if block else '', re.MULTILINE)
    # the same views check-looks.mjs leaves out: the private ones, and meterpanel (not a view of a window of one rack)
    return [view for view in views if view not in ('m4000', 'meinberg2', 'meterpanel')]


def module_repositories(repository: Path) -> dict[str, list[str]]:
    """Each module repository (a folder with test/module-test.json) and the views it lists."""
    out: dict[str, list[str]] = {}
    for parent in ('', 'SUB MODULE - Placements.WBSps.ca/'):
        modules_file = repository / parent / '.gitmodules'
        if not modules_file.is_file():
            continue
        for folder in re.findall(r'^\s*path\s*=\s*"?(.+?)"?\s*$', modules_file.read_text(encoding='utf-8'), re.MULTILINE):
            specification = repository / parent / folder / 'test' / 'module-test.json'
            if specification.is_file():
                views = json.loads(specification.read_text(encoding='utf-8')).get('views') or []
                out[parent + folder] = [view['view'] for view in views]
    return out


# a theme file whose name is not its look's name (src/core/looks.ts LOOK_ALIASES)
LOOK_OF_THEME_FILE = {'wbs-com': 'wbs-dark', 'mccurdy-ca': 'mccurdy-dark', 'mccurdy-com': 'mccurdy-light'}


def plan_for(paths: list[str], modules: dict[str, list[str]], views: list[str], removed: frozenset[str] = frozenset()) -> Plan:
    """What to check for these changed files. `removed`: those of them that are no longer there."""
    repositories: list[str] = []
    module_views: list[str] = []
    every_view, looks = False, ['wbs-ca']
    for path in paths:
        if path.endswith('.md') or path.startswith(NOT_IN_THE_BUILD):
            continue
        owner = max((folder for folder in modules if path == folder or path.startswith(folder + '/')), key=len, default=None)
        own_views = [view for view in modules.get(owner, []) if view in views]
        if owner and own_views:
            repositories.append(owner)
            module_views += own_views
            continue
        every_view = True
        theme = re.fullmatch(r'css/themes/([\w-]+)\.css', path)
        if theme and path not in removed:  # a look that was taken away cannot be opened
            looks.append(LOOK_OF_THEME_FILE.get(theme.group(1), theme.group(1)))
    return Plan(sorted(set(repositories)), sorted(set(module_views)), every_view, sorted(set(looks)))


def plan(repository: Path) -> Plan:
    """The plan for what changed since the last full deploy. Never raises: a doubt opens every view."""
    try:
        views = stage_views(repository)
        full = last_full(repository)
        if full:
            paths = [path for path, _ in changes(repository, full[0])]
            if paths:
                removed = frozenset(path for path in paths if not (repository / path).exists())
                return plan_for(paths, module_repositories(repository), views, removed)
    except Exception as plan_error:  # noqa: BLE001 — a doubt opens every view
        print(f"Changed views: could not tell ({type(plan_error).__name__}: {plan_error}); every view opens", flush=True)
    return Plan([], [], True, ['wbs-ca'])


def view_chunks(repository: Path, build: Path, chosen: Plan, proofs: str = '') -> list[Chunk]:
    """The look checks of the plan on `build` (the golden faces of chosen.repositories are deploy.py's own chunk)."""
    command = f'node tools/check-looks.mjs --dir {build}{proofs}'
    out = []
    if chosen.module_views:
        out.append(Chunk('changed views', [f"{command} --views {','.join(chosen.module_views)}"]))
    if chosen.every_view:
        views = stage_views(repository)
        for part in range(EVERY_VIEW_PROCESSES):
            share = views[part::EVERY_VIEW_PROCESSES]
            if share:
                out.append(Chunk(f'every view {part + 1}', [f"{command} --views {','.join(share)} --looks {','.join(chosen.looks)}"]))
    return out


def describe(chosen: Plan) -> str:
    """One line for the screen and the build's commit message."""
    parts = []
    if chosen.repositories:
        parts.append(f"faces and views of {', '.join(folder.split('/')[-1] for folder in chosen.repositories)}")
    if chosen.every_view:
        parts.append(f"every view opens ({', '.join(chosen.looks)})")
    return '; '.join(parts) or 'nothing that shows changed'


def self_test() -> None:
    modules = {'SUB MODULE - Trim.WBSps.ca': ['trim'], 'SUB MODULE - Placements.WBSps.ca': ['places'], 'SUB MODULE - Placements.WBSps.ca/Places/Arena': ['arena'], 'Quiet.WBSps.ca': []}
    views = ['trim', 'places', 'arena', 'data']
    assert plan_for(['SUB MODULE - Trim.WBSps.ca/src/face.ts'], modules, views) == Plan(['SUB MODULE - Trim.WBSps.ca'], ['trim'], False, ['wbs-ca'])
    assert plan_for(['SUB MODULE - Placements.WBSps.ca/Places/Arena/a.ts'], modules, views).module_views == ['arena']
    assert plan_for(['src/app/main.ts', 'css/themes/wbs-uk.css'], modules, views) == Plan([], [], True, ['wbs-ca', 'wbs-uk'])
    assert plan_for(['css/themes/mccurdy-ca.css'], modules, views).looks == ['mccurdy-dark', 'wbs-ca']
    assert plan_for(['Quiet.WBSps.ca/src/a.ts'], modules, views).every_view
    assert plan_for(['css/themes/gone.css'], modules, views, frozenset(['css/themes/gone.css'])) == Plan([], [], True, ['wbs-ca'])
    assert plan_for(['README.md', 'tools/x.mjs', 'SUB MODULE - Trim.WBSps.ca/README.md'], modules, views) == Plan([], [], False, ['wbs-ca'])
    repository = Path(__file__).resolve().parent.parent
    assert 'trim' in stage_views(repository)
    chunks = view_chunks(repository, Path('/build'), Plan([], [], True, ['wbs-ca']))
    opened = [view for chunk in chunks for view in chunk.commands[0].split('--views ')[1].split(' ')[0].split(',')]
    assert sorted(opened) == sorted(stage_views(repository))
    print('changed views: all tests pass')


if __name__ == '__main__':
    if '--self-test' in sys.argv:
        self_test()
    else:
        print(describe(plan(Path(__file__).resolve().parent.parent)))
