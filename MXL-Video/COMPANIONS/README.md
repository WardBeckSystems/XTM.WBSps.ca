# COMPANIONS (under PROTOCOLS)

The connection plugins written for [Bitfocus Companion](https://github.com/bitfocus/companion), run by the Ward-Beck Audio
Tap with no Companion (`apps/x-companions`, `POST /api/companions`). Needs Node 22 or later on the Tap's computer.

1. SEARCH, then press a plugin.
2. IMPORT: downloads it from Bitfocus, checks its SHA-256, unpacks it.
3. START, then set its SETTINGS.
4. Pick an ACTION, set its OPTIONS, push RUN.

CAPTURE ALL (or `install.sh --companions`) downloads every plugin to this computer and writes `CREDITS.md`.

Index and credits: `docs/companions/INDEX.md`. The audit and business case: `docs/companions/BUSINESS-CASE.md`.
