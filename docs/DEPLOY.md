# Install, build and deploy

This page gives the shortest path to install and run the application. The application has two parts:

- **Audio Tap**: a program on your computer. It does the audio work and answers on port 8467.
- **XTM**: the console page in your browser.

Status (2026-12-24): these steps come from the scripts and workflows. The author of this page did not run them on a
clean computer. The download links and the two container images answered on that date.

## 1. Which system

| System | Status | Go to |
|---|---|---|
| Linux, x86_64 or ARM64 (PipeWire or PulseAudio) | Ready | §2 |
| Linux with Docker | Ready, according to the Tap's deployment guide | §3 |
| macOS 14.2 or higher | Preview: computer audio not tested | §4 |
| Windows 10 or higher, x64 | Preview: computer audio not tested | §5 |

Each download has two forms. The `-site` form includes the XTM and works with no network. The other form is the Tap
only, and you use the XTM from the web. Use the `-site` form.

All downloads are on the [releases page](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases).

## 2. Linux

1. Download, unpack and install. Do not run the installer with `sudo`. It asks for your password when it needs it.

   ```sh
   curl -LO https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest/download/ward-beck-audio-tap-linux-site.tar.gz
   tar xzf ward-beck-audio-tap-linux-site.tar.gz
   cd ward-beck-audio-tap-linux
   bash install.sh
   ```

2. Select a profile. The profile sets what the Tap can do on the network. There is no default.

   | Profile | What the Tap does |
   |---|---|
   | Listen only | Receives and shows meters. Sends nothing. Use this for a first test. |
   | Local only | Uses this computer only. No network. |
   | Full node | Receives, sends and announces streams. |
   | Lab | Full node, and test tools in Docker (Linux only). |

3. Read the list of changes. Press Enter to accept it.
   **The line `chrony` is selected. It replaces the clock service of your computer.** To keep your clock service, type
   the number of that line, or start the installer with `bash install.sh --without chrony`.
4. Open <http://localhost:8467/>. This is the XTM. The Tap's own page is <http://localhost:8467/tap>.
5. Play some sound. Press an **INPUT** key on a meter. The needles move.

- Install with no questions: `bash install.sh --profile listen --yes --without chrony`
- Remove: `ward-beck-audio-tap-uninstall`
- Log: `journalctl --user -u ward-beck-audio-tap -f`

## 3. Linux with Docker

The container uses the audio server of your desktop session. Run these commands as your desktop user.

```sh
git clone --depth 1 https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap.git
cd Ward-Beck-Audio-Tap
export UID GID=$(id -g)
mkdir -p /dev/shm/mxl
docker compose -f linux/docker-compose.yml pull
docker compose -f linux/docker-compose.yml up -d
```

- Before `up`, change the image tag in `linux/docker-compose.yml` from `:latest` to `:site` to include the XTM.
- The default profile is `full`, which sends and announces. For a first test, put `WBS_PROFILE=listen` before the
  `up` command.
- Open <http://127.0.0.1:8467/>.
- Stop: `docker compose -f linux/docker-compose.yml down`

## 4. macOS

```sh
curl -LO https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest/download/ward-beck-audio-tap-macos-site.zip
unzip ward-beck-audio-tap-macos-site.zip
cd ward-beck-audio-tap-macos
bash install.sh
```

1. Select a profile and accept the list.
2. When macOS asks for permission to record system audio, allow it.
3. Open <http://localhost:8467/>.

Remove: `bash ~/Library/Application\ Support/Ward-Beck/Audio\ Tap/uninstall.sh`

## 5. Windows

The newest release and the nightly build have different Windows packages. Use the release.

1. Download
   [ward-beck-audio-tap-windows-site.zip](https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap/releases/latest/download/ward-beck-audio-tap-windows-site.zip)
   and unpack it.
2. Right-click `install.ps1`, then select **Run with PowerShell**.
3. Select a profile and accept the list. Accept the administrator prompt.
4. Open <http://localhost:8467/>.

Remove: run `uninstall.ps1`.

The nightly build has `ward-beck-audio-tap-dos-site.zip` instead. It needs no installation: unpack it and double-click
`WARD-BECK-TAP.bat`. To remove it, delete the folder.

## 6. Examine an installation

- `http://127.0.0.1:8467/api/diagnostics` answers when the Tap runs.
- To report a problem, send the file from `http://127.0.0.1:8467/api/diagnostics/bundle`. Read it first: it describes
  your computer.

**XTM with no installation:** open <https://xtm.wbsps.ca> in your browser. With no Tap, the module racks show but do
not operate. If the Tap runs, let the browser reach devices on your local network.

## 7. Developer: build the XTM

Necessary: Git, Python 3, and Node.js 24 (the version that the CI (continuous integration) uses).

```sh
git clone --recurse-submodules https://github.com/WardBeckSystems/XTM.WBSps.ca.git
cd XTM.WBSps.ca
npm ci
npm run dev        # development server
npm run build      # builds into dist/
npm run preview    # serves dist/
npm test           # unit checks and module card checks
```

To run the last deployed build with no Node.js:

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Or run `./run.sh` (it starts `server.py`): it serves the same `dist/` folder to this computer only, and opens your
browser.

## 8. Developer: build the Audio Tap (Linux)

Necessary: Rust, from <https://rustup.rs>, and these packages (Debian or Ubuntu names):

```sh
sudo apt-get install -y git g++ make cmake pkg-config libasound2-dev libudev-dev libclang-dev
```

```sh
git clone https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap.git
cd Ward-Beck-Audio-Tap
git submodule update --init Generators PTP Watermark modules MXL-SDK
cargo build --release
cargo test --release
bash linux/install.sh                  # install this build as your user service
```

- PTP is the Precision Time Protocol. MXL is the Media eXchange Layer. SDK is software development kit.
- To run it and not install it: `linux/run.sh`
- To use your XTM build: add `--site /path/to/XTM.WBSps.ca/dist`
- To run a second Tap beside an installed one, with no change to your audio:

  ```sh
  WBS_PORT=18467 WBS_SHM_BASE=/tmp/mxl-test WBS_DRY_RUN=1 target/release/ward-beck-audio-tap --no-browser
  ```

## 9. Release the Audio Tap

GitHub Actions makes all packages (`.github/workflows/release.yml` and `docker.yml`).

| Action | Result |
|---|---|
| Open a pull request | Build and test. No publication. |
| Push to `main` | Replaces the `nightly` pre-release, and the `:latest` and `:site` images. |
| Push a tag `v*` | Makes a release with all downloads. |

1. To put a newer XTM in the `-site` packages, write its commit hash into the file `XTM_REF`. Commit it.
2. Set `version` in the root `Cargo.toml`. Commit and push.
3. Wait until `ci.yml` passes on that commit.
4. Tag and push:

   ```sh
   git tag -a v1.2.3 -m "Release 1.2.3"
   git push origin v1.2.3
   ```

A tag fails if a package is more than 10 % larger than in the last release. To accept the size, add a line
`SIZE: <reason>` to the tag message.

Signing occurs only when the repository has the certificate secrets. The workflow file gives their names.

## 10. Deploy the XTM website (maintainers only)

You cannot do this from a public clone only. It needs access to the private site tools repository and to the server.

Necessary:

- The WBSps.ca workspace, with `XTM.WBSps.ca` inside it and the site tools in the `tools/` folder beside it.
- Node.js 24, Google Chrome or Chromium, `gh` (GitHub command line), and `rsync`.
- A `.env` file with `FTP_HOST`, `FTP_USER_NAME` and `FTP_USER_PASS`. FTP is the File Transfer Protocol. Use the
  host name that is on the server's TLS (Transport Layer Security) certificate. Git ignores this file. Do not commit it.
- Optional, for the Google Drive copy: `rclone`, and the variables `XTM_DRIVE_REMOTE` and `XTM_DRIVE_KEY`.

A clone of the XTM alone lacks the files that the checks read from its parent folder. In a clean clone, run these
commands in the folder that holds `XTM.WBSps.ca` (the same files that `.github/workflows/ci.yml` fetches):

```sh
# tools/qc_links.py and tools/screenshot.mjs: the module tests (private repository)
git clone --depth 1 https://github.com/WardBeckSystems/WBSps.ca-Site-building-tools.git tools
# WBSps.ca/styleguide-realistic.html: check:themes
curl --fail --location --create-dirs -o WBSps.ca/styleguide-realistic.html \
  https://raw.githubusercontent.com/WardBeckSystems/WBSps.ca/main/WBSps.ca/styleguide-realistic.html
# optional: without it, test:domains skips its comparison with the Audio Tap
git clone --depth 1 https://github.com/WardBeckSystems/Ward-Beck-Audio-Tap.git
```

In the workspace these files are there already: do not run the commands in it.

Procedure:

1. Commit your source changes and submodule pointers.
2. Test with no upload. This command replaces `dist/`:

   ```sh
   python3 deploy.py --dry-run --no-bump --no-drive
   ```

3. Deploy:

   ```sh
   tools/deploy-window.sh "what changed"
   ```

The deploy does the build, the checks and the upload (FTP over TLS). Then it commits the build and the workspace
pointer, and pushes them. A small change is checked less fully when the CI run of the commit is a success already.
After the check of the live sites it removes from the server the hashed assets that no build of the last 30 days
used (`deploylib/prune.py`). `--prune-dry-run` only lists them. `--no-prune` removes nothing. `--no-verify` removes nothing also.
`tools/deploy-xtm.sh` accepts `--prune-dry-run` and `--no-prune`.
`python3 deploy.py --full` runs all checks. `python3 deploy.py` alone uploads, but does not commit.

| Stop message about | What to do |
|---|---|
| A face that differs from its golden snapshot | If you made the change on purpose, add `--golden-ok "reason"`. |
| The module revisions | A module changed during the deploy, or a submodule is not checked out. Deploy again ([the revision of each module](MODULE-PCB.md#the-revision-of-each-module)). |
| A failed check | Read the log that the message names. Correct the fault. |
| CI that is red, or not a success with checks skipped | Open the run that the message names. Correct the fault. To upload anyway, add `--ignore-ci "reason"`. |
| The certificate | Set `FTP_HOST` to the name on the certificate. |

## 11. Steps that are not easy today

No script was changed. Each line gives a proposed fix.

| # | Problem | Proposed fix |
|---|---|---|
| 1 | The release and the nightly build have different Windows packages (`windows` + `install.ps1`, `dos` + `.bat`). The `dos` links to `releases/latest` in the Tap's `README.md` answer 404. | Make the next release, or give both names in the README until then. |
| 2 | The installer selects `chrony` by default. `linux/README.md` says that it is off. | Make `chrony` not selected, as SNMP (Simple Network Management Protocol) is. |
| 3 | A new user must select a package, unpack it and run a script. | Publish `.deb`, `.rpm`, `.pkg` and `.msi` packages, or one `get.sh` that selects, verifies and installs. |
| 4 | macOS and Windows packages are not signed unless the certificate secrets exist. Their computer audio is not tested. | Add the secrets. Test on real computers. Then remove "preview". |
| 5 | `git submodule update` lines in the Tap's `README.md`, `linux/run.sh`, `linux/install.sh` and the Docker guide do not include `MXL-SDK`. A build from a clone without `--recursive` fails. | Add `MXL-SDK` to each line. |
| 6 | `linux/build-deps.sh` installs only `libudev-dev` and `pkg-config`. The build also needs the other packages in §8. | Add all the packages to `build-deps.sh`. |
| 7 | The Docker guide says `docker compose up -d` in the root folder. The file is `linux/docker-compose.yml`. | Correct the guide, or put a `compose.yaml` in the root. |
| 8 | The image with the XTM needs a manual edit of the compose file. | Add a variable for the tag: `image: ...:${WBS_TAG:-latest}`. |
| 9 | `deploy.py` needs tools from a private repository. A contributor cannot run the module tests. | Publish `qc_links.py` and `screenshot.mjs`, or move them into the XTM. |
| 10 | `tools/deploy-xtm.sh` has a fixed Node.js path and version. | Read the version from an `.nvmrc` file, or use `node` from `PATH`. |
| 11 | `deploy.py` finds a missing FTP password only after the build and all checks. | Examine the settings first. Add a `.env.example` file. |
| 12 | `XTM_REF` changes by hand, so `-site` packages can have an old XTM. | Let the XTM deploy open a pull request that changes `XTM_REF`. |
