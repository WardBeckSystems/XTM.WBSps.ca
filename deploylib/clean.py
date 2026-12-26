"""Clears the previous build caches before each deploy.

Purpose   The user, 2026-12-25: clear the build and the failed builds on each deploy; there is no value in keeping them.
Removes   the scratch folders of earlier deploys (xtm-deploy-* in the temporary folder, kept when a deploy stops),
          the Vite cache of this repository and its module repositories, and their Cargo target folders.
Note      The latest failed deploy's logs stay readable until the next deploy starts.
Keeps     the stored test results (tools/proofs.mjs): the store (~/.local/state/xtm-proofs, or XTM_PROOFS_DIR) and
          each repository's test/results/. --self-test proves it.
"""
import os
import shutil
import sys
import tempfile
from pathlib import Path


def proofs_store() -> Path:
    """Where the test results are kept between deploys: the same place as tools/proofs.mjs storeDirectory()."""
    return Path(os.environ.get('XTM_PROOFS_DIR') or Path.home() / '.local' / 'state' / 'xtm-proofs').resolve()


def cache_folders(repository: Path, temporary: Path) -> list[Path]:
    """Every folder a new deploy removes before it builds."""
    folders = list(temporary.glob("xtm-deploy-*"))
    for pattern in ("node_modules/.vite", "*/node_modules/.vite"):
        folders += repository.glob(pattern)
    for pattern in ("target", "*/target"):
        # CACHEDIR.TAG is the mark Cargo leaves: a source folder that happens to be named target stays
        folders += (folder for folder in repository.glob(pattern) if (folder / "CACHEDIR.TAG").is_file())
    # never the stored test results, nor a folder that holds them
    store = proofs_store()
    return [folder for folder in folders if folder.is_dir() and not folder.is_symlink() and not store.is_relative_to(folder.resolve())]


def clear_previous_builds(repository: Path) -> None:
    folders = cache_folders(repository, Path(tempfile.gettempdir()))
    for folder in folders:
        shutil.rmtree(folder, ignore_errors=True)
    print(f"Cleared {len(folders)} folders of earlier builds and failed deploys", flush=True)


def self_test() -> None:
    """Fails when a deploy's clean-up would remove a stored test result."""
    with tempfile.TemporaryDirectory() as scratch:
        root = Path(scratch)
        repository, temporary = root / 'repository', root / 'temporary'
        kept = [repository / 'test' / 'results' / 'proof.json', repository / 'Module' / 'test' / 'results' / 'proof.json',
                temporary / 'xtm-deploy-kept' / 'store' / 'unit.json', root / 'store' / 'unit.json']
        removed = repository / 'Module' / 'target'
        for file in kept + [removed / 'CACHEDIR.TAG', temporary / 'xtm-deploy-old' / 'log']:
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text('x', encoding='utf-8')
        before = os.environ.get('XTM_PROOFS_DIR')
        try:
            # the hard case: a store that was put inside a folder that the clean-up takes
            for store in (root / 'store', temporary / 'xtm-deploy-kept' / 'store'):
                os.environ['XTM_PROOFS_DIR'] = str(store)
                folders = cache_folders(repository, temporary)
                assert removed in folders, folders
                for folder in folders:
                    assert not any(file.is_relative_to(folder) for file in kept[:2]), f'{folder} holds committed results'
                    assert not store.resolve().is_relative_to(folder.resolve()), f'{folder} holds the store'
        finally:
            os.environ.pop('XTM_PROOFS_DIR', None)
            if before is not None:
                os.environ['XTM_PROOFS_DIR'] = before
    real = Path(__file__).resolve().parent.parent
    for folder in cache_folders(real, Path(tempfile.gettempdir())):
        assert 'results' not in folder.parts and not proofs_store().is_relative_to(folder.resolve()), folder
    print('clean: the stored test results are never removed')


if __name__ == '__main__' and '--self-test' in sys.argv:
    self_test()
