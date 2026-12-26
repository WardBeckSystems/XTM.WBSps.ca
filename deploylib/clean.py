"""Clears the previous build caches before each deploy.

Purpose   The user, 2026-12-25: clear the build and the failed builds on each deploy; there is no value in keeping them.
Removes   the scratch folders of earlier deploys (xtm-deploy-* in the temporary folder, kept when a deploy stops),
          the Vite cache of this repository and its module repositories, and their Cargo target folders.
Note      The latest failed deploy's logs stay readable until the next deploy starts.
"""
import shutil
import tempfile
from pathlib import Path


def cache_folders(repository: Path, temporary: Path) -> list[Path]:
    """Every folder a new deploy removes before it builds."""
    folders = list(temporary.glob("xtm-deploy-*"))
    for pattern in ("node_modules/.vite", "*/node_modules/.vite"):
        folders += repository.glob(pattern)
    for pattern in ("target", "*/target"):
        # CACHEDIR.TAG is the mark Cargo leaves: a source folder that happens to be named target stays
        folders += (folder for folder in repository.glob(pattern) if (folder / "CACHEDIR.TAG").is_file())
    return [folder for folder in folders if folder.is_dir() and not folder.is_symlink()]


def clear_previous_builds(repository: Path) -> None:
    folders = cache_folders(repository, Path(tempfile.gettempdir()))
    for folder in folders:
        shutil.rmtree(folder, ignore_errors=True)
    print(f"Cleared {len(folders)} folders of earlier builds and failed deploys", flush=True)
