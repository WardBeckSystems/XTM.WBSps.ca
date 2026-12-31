# ASSETS: the face of the production asset management

RECORDING, ASSETS. Six modules in one bay show the production asset management of the Ward-Beck Audio Tap: the
catalogue of the recordings, the players, the review notes, the import, the ledger and the storage tiers. The design
is `docs/PAM-DESIGN.md` of the Audio Tap; its section 8 has the rules of this face.

- **ASSETS** finds takes (`GET /api/catalogue/takes`) and says why each one was found.
- **DETAILS** shows one asset (`GET /api/catalogue`): titles, people, description, format, loudness, state and legal
  hold, tier and place, lineage, and the waveform of `GET /api/proxies/picture`. The title and the description are
  typed here. The technical and the rights fields are locked and say why.
- **AUDITION** plays the picked asset on player 1 (`/api/recording-player`), with MATCH, and A against B in a version
  stack (`/api/catalogue/stacks`).
- **NOTES** lists, writes, answers and closes the review notes on the waveform (`/api/catalogue/notes`).
- **UNREGISTERED** lists the files that the catalogue does not know, with REGISTER (`/api/catalogue/unregistered`).
- **STORE** shows the import and its quarantine (`/api/import`), the ledger (`/api/ledger`) and the storage tiers
  (`/api/catalogue/tiers`), and places and lifts a legal hold.

The rules that the face keeps, each with a test in `tools/check-asset-catalogue.mjs`:

- It asks the Audio Tap only through `tapBase()`, and only while it shows.
- It sends a POST only after a press.
- It asks for the token at each privileged action (LIFT), sends it with that one request and keeps it nowhere.
- It holds no asset data of its own: nothing is written to the storage of the browser.
- The name of a person shows only when that person agreed.
- Text is typed on the keyboard of the console; the face has no native text field.

The model number slot of each module is empty: the owner gives the numbers. The face is not in a default console
layout and not on the page of the Audio Tap; open it in the footer at RECORDING, ASSETS.

Not tested against a real Audio Tap or a real recording: a stand-in answers in the tests.

## Routes with and without a view

With a view: `/api/catalogue` (state, list, one asset, life cycle state, lineage, place; change and add of a title and
a description; hold and lift), `/api/catalogue/takes`, `/api/catalogue/stacks` (the stack of a member, compare),
`/api/catalogue/notes`, `/api/catalogue/unregistered`, `/api/catalogue/tiers` (read), `/api/import` (state and
quarantine, read), `/api/ledger` (state, read), `/api/proxies/picture`, `/api/recording-player` (load, play, stop,
match, choose, unload).

No view yet:

- `/api/catalogue`: the other data types (people, subjects, dates, rights …) as edits; remove; a change of the life
  cycle state; the history of changes; the correction down the lineage with its preview; `clip_parts` (to make a cue);
  `archive`; the export and the import of the whole catalogue.
- `/api/catalogue/ebucore`, `/categories`, `/music`, `/alike`, `/adm`; the write-back profiles and the sidecars.
- `/api/catalogue/stacks`: to make a stack, the proposals, roles and the current member, the offset by hand.
- `/api/catalogue/tiers`: the rules and the moves. `/api/import`: to start an import, the upload, and what leaves the
  quarantine. `/api/ledger`: the history of an asset and the start of a check.
- `/api/recording-player`: seek, loop, players 3 and 4, a virtual clip by its record.
- `/api/audio-profiles`, `/api/proxies` (the listening proxy), `/api/delivery`, `/api/as-run`, `/api/mos/assets`,
  `/api/sprockets/asset`, `/api/sprockets/declaration`.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- Assets
- Asset Details
- Asset Audition
- Asset Notes
- Unregistered Files
- Asset Store

### Assets

#### What it is for

ASSETS finds recordings in the catalogue of the Audio Tap. It lists the takes that fit your question, the best one first, and says why each one was found.

#### How it works

With no question, the list has every asset, the last changed one first. A question has words, a category, a tempo or a key. The Audio Tap grades each take. A push on a take picks it for the modules beside. The page keeps no copy of the catalogue.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Top screen** | Shows READY and the number of assets, NO TAP, a fault of the catalogue, or the result of your last action. |
| 2 | **WORDS, CATEGORY, TEMPO, KEY** | Each opens the keyboard for one part of the question. |
| 3 | **FIND** | Asks the Audio Tap again with the question. |
| 4 | **CLEAR** | Empties the question. |
| 5 | **TAKES list** | Shows eight takes with their grade and title. A push picks one; the picked take is green. |
| 6 | **BACK and NEXT** | Show the takes before these, or the next ones. |
| 7 | **Count screen** | Shows which takes of how many are in the list. |
| 8 | **WHY screens** | Show the three best reasons for the picked take. PRIVATE means that the text may not be shown. |

#### How to Find a take by words

1. Push the WORDS screen.
2. Type one or more words and push ENTER.
3. Push a take in the list.

**Result:** WHY shows where the words were found. DETAILS shows the asset.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The top screen says NO TAP and the keys are dark. | The page does not reach an Audio Tap. | Start the Audio Tap on this computer, or set its address in the console. |
| The count screen says NOTHING FOUND. | No take fits the question. | Push CLEAR, or type fewer words. |

### Asset Details

#### What it is for

DETAILS shows one asset: its titles, people, description, format, loudness, state, legal hold, place and lineage. You can type its title and its description.

#### How it works

The Audio Tap sends the record of the picked asset. A change goes back with the revision number that was read. When somebody else changed the asset first, the Audio Tap refuses your change and the page reads the asset again. The name of a person shows only when that person agreed.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Waveform** | Shows the picture of the recording, when the Audio Tap has made one. |
| 2 | **Asset screen** | Shows the short identifier, the role and the revision. The tooltip has the whole identifier. |
| 3 | **TITLE and DESCRIBED** | Each opens the keyboard to change that text. |
| 4 | **PEOPLE** | Shows two people. A push lists all of them. NAME NOT AGREED stands for a person who did not agree. |
| 5 | **FORMAT, LOUDNESS, RIGHTS** | Show what was measured or declared. PEAK is the true peak in dBTP. They are LOCKED: a push says why. |
| 6 | **STATE, HOLD, PLACE** | Show the state of the life cycle, a legal hold with its reason, and the storage tier with the file. |
| 7 | **FROM and INTO** | Show how many recordings this one was made from, and was made into. A push lists them; a push in the list picks one. |

#### How to Change the title

1. Push a take at ASSETS.
2. Push the TITLE screen.
3. Type the new title and push ENTER.

**Result:** The top screen of ASSETS says TITLE KEPT, and the revision is one higher.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The top screen says SOMEBODY ELSE CHANGED THE ASSET. | Another person saved a change after you read the asset. | Look at the new text, then type your change again. |
| A push on FORMAT, LOUDNESS or RIGHTS says LOCKED. | These fields are measured, or belong to the rights. | Nothing: they are not typed on this page. |

### Asset Audition

#### What it is for

AUDITION plays the picked asset on player 1 of the Audio Tap. MATCH makes recordings equally loud. COMPARE plays two versions of one stack, sample on sample.

#### How it works

The players run in the Audio Tap, also when this page is closed. MATCH takes its gain from the stored loudness and is held by the true peak. It changes no file. A take that was found as a part of a recording loads only that part.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Player and position screens** | Show the state of player 1 with the asset that it holds, and the place in the recording. |
| 2 | **LOAD and EMPTY** | LOAD puts the picked asset into player 1. EMPTY takes it out. |
| 3 | **PLAY and STOP** | Start and stop the player. With COMPARE, both players start and stop together. |
| 4 | **MATCH** | Switches equal loudness on or off. The screen shows the gain, MATCH OFF or NOT MEASURED. |
| 5 | **Stack, A and B screens** | Show the version stack of the picked asset and its two members to compare. A push on A or B picks another member. |
| 6 | **COMPARE** | Loads A and B into players 1 and 2 at the same sample. |
| 7 | **A and B keys** | Choose which of the two you hear. The switch has no gap. |
| 8 | **Compared screen** | Says if the two are aligned, and by what. |

#### How to Compare two versions

1. Push a take at ASSETS that is in a stack.
2. Push MATCH.
3. Push COMPARE, then PLAY.
4. Push A and B in turn.

**Result:** You hear the two versions at the same place and equally loud.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The MATCH screen says NOT MEASURED. | The Audio Tap has no loudness for this recording yet. | Wait until the recording is measured. It plays at its own level until then. |
| The stack screen says IN NO STACK. | The picked asset is no member of a version stack. | Pick a member of a stack, or play it alone with LOAD and PLAY. |

### Asset Notes

#### What it is for

NOTES shows the review notes of the picked asset as marks on its waveform. You can write a note at a sample, answer a note and close it.

#### How it works

Each note belongs to a sample of a recording. A note on a source of this recording shows here too, at its place in this recording. The Audio Tap keeps the notes. A change names the revision that was read, so nobody is written over.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Waveform** | Shows a mark for each note. A push sets AT to that place. |
| 2 | **AT** | Shows the sample of a new note. A push opens the keyboard for a sample number. |
| 3 | **HERE** | Sets AT to the place of player 1. |
| 4 | **WRITE** | Opens the keyboard for a new note at AT. |
| 5 | **NOTES list** | Shows five notes with time, state and text. A push picks one. |
| 6 | **Count screen** | Shows how many notes there are, and how many are on a part that was cut away. |
| 7 | **BACK and NEXT** | Show the notes before these, or the next ones. |
| 8 | **Answer screens** | Show the answers to the picked note. |
| 9 | **ANSWER** | Opens the keyboard for an answer to the picked note. |
| 10 | **DONE** | Closes the picked note. For a closed note the key says REOPEN. |

#### How to Write a note at a place

1. Push a take at ASSETS.
2. Push the waveform of NOTES at the place.
3. Push WRITE.
4. Type the note and push ENTER.

**Result:** The note is in the list, and the waveform has a mark at its place.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The top screen of ASSETS says NOTE NOT CHANGED: SOMEBODY ELSE CHANGED OR ANSWERED IT. | Another person changed the note after you read it. | Read the note again in the list, then push the key again. |
| A push on the waveform says THE LENGTH OF THE RECORDING IS NOT KNOWN. | The asset declares no length and player 1 does not hold it. | Push AT and type the sample, or push LOAD at AUDITION first. |

### Unregistered Files

#### What it is for

UNREGISTERED lists the audio files in the media folders of the Audio Tap that the catalogue does not know. REGISTER puts one of them into the catalogue.

#### How it works

The Audio Tap looks in its folders when you push LOOK and when the page opens. REGISTER does not change, move or delete the file. A file with no identifier gets one in a record beside it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Count screen** | Shows how many files were found. AND MORE means that the list is not complete. |
| 2 | **FILES list** | Shows eight file names. A push picks one. The tooltip has the whole path. |
| 3 | **BACK and NEXT** | Show the files before these, or the next ones. |
| 4 | **Folder and facts screens** | Show the folder of the picked file, its size and its identifier. |
| 5 | **LOOK** | Asks the Audio Tap to look in its folders again. |
| 6 | **REGISTER** | Puts the picked file into the catalogue and picks the new asset. |

#### How to Register a file

1. Push LOOK.
2. Push a file in the list.
3. Push REGISTER.

**Result:** The file leaves the list, and DETAILS shows the new asset.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The top screen of ASSETS says NOT REGISTERED and a reason. | The Audio Tap could not read the file, or the file is being recorded. | Read the reason. Push LOOK and try again when the recording has stopped. |

### Asset Store

#### What it is for

STORE shows the state of the import, the quarantine, the ledger and the storage tiers. It also places and lifts a legal hold on the picked asset.

#### How it works

All screens are read from the Audio Tap. A legal hold stops every delete and move of an asset. To place one needs your name and a reason. To lift one needs the token of the Audio Tap also. The page asks for the token each time and does not keep it.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **IMPORT screens** | Show how many stores are open, the import jobs that run, and the files that wait in the watch folder. |
| 2 | **QUARANTINE** | Shows how many files the import refused. A push lists them with the reason. |
| 3 | **LEDGER screens** | Show the state of the ledger, the day of the last check of the recordings, and its mismatches. |
| 4 | **TIERS** | Shows the number of storage tiers and how many are away. A push lists them. |
| 5 | **HOLD screen** | Shows if the picked asset is under a legal hold. |
| 6 | **SET HOLD** | Places a legal hold on the picked asset. It asks for your name and the reason. |
| 7 | **LIFT** | Lifts the hold. It asks for your name, the reason and the token of the Audio Tap. |
| 8 | **LOOK** | Reads the import, the ledger and the tiers again. |

#### How to Place a legal hold

1. Push a take at ASSETS.
2. Push SET HOLD.
3. Type your name and push ENTER.
4. Type the reason and push ENTER.

**Result:** The HOLD screen says HELD, and DETAILS shows the reason.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| LIFT says NOT LIFTED and that a privileged action needs the token. | The token was wrong or empty. | Push LIFT again and type the token of this Audio Tap. |
| The mismatch screen is red. | The last check found recordings that differ from their checksum, are missing or cannot be read. | Read the tooltip, then look at the ledger of the Audio Tap. |
<!-- /made:manual -->
