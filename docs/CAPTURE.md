# CAPTURE: what was done to the console, on the time code of the audio

The design of the automation editor: the research behind it, every feature of the reference manual weighed, and what is
built. From XTM issues [#347](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/347) (event list and player),
[#348](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/348) (mode keys),
[#349](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/349) (research) and
[#350](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/350) (the bucket, found notes).

The editor itself is in [AudioAutomation.WBSps.ca](https://github.com/WardBeckSystems/AudioAutomation.WBSps.ca); how to
operate it is in its [manual](https://github.com/WardBeckSystems/AudioAutomation.WBSps.ca/blob/main/docs/MANUAL.md).

## Where it stands

State on 2026-12-31. Checked against a fake Audio Tap and against a test Audio Tap (a dry run with its own port) in
headless Chrome; not on a desk, with real audio or with a control surface.

**Name and place.** The design calls it CAPTURE. It is built as **AUTOMATION**, directly after SPROCKETS in the
**RECORDING** drop-up (which was itself called CAPTURE until 2026-12-23): SPROCKETS, AUTOMATION, STATEBASE, LOGGING
(`src/app/switcher/view-groups.ts`). The bucket frames `automation.html`; **POP OUT** gives it a window of its own.

| Module of the design | Holds, in the design | Built as |
|---|---|---|
| TRANSPORT | time code, lock, locate, play, stop, cue points, eight time registers, local zero | M5220 Automation Transport |
| MODE | SET ALL, sections, per-strip arm, offset type, return speed, RUN and ABORT, what is writing | M5221 Automation Modes |
| EDL (edit decision list) | the event list: find, filter, add, change, delete, undo | M5224 Automation EDL |
| TIMELINE | lanes per control, a notes lane, chords, beat, tempo, window, draw and drag | M5223 Automation Timeline |
| EDIT | trim with preview, clear, extract, copy, swap, merge, splice, shift, cut or insert time | M5222 Automation Edit |
| SNAPSHOTS | take, recall (all or part), files, compare; presets and cue list | M5226 Automation Snapshots |
| TAKES | project, title, take, versions, comments, export | M5225 Automation Takes |

Each module of the design lays out alone in a bucket and also side by side on a full screen, so the full-screen pop-out
needs no second design. A module in the table is not complete by being there: per-strip arm and sections (MODE), the
window (TIMELINE), and partial recall, files, compare and presets (SNAPSHOTS) are not built in the editor.

SPROCKETS owns time and audio; CAPTURE owns what was done to the console.

| Step of the order of work | State |
|---|---|
| 1. Event list and journal, keyframes, chase (#347) | Built: the editor's event list and journal in the browser, chase on locate, and the Audio Tap's command journal beside the audio, which TAKES loads with **TAP LOG** and plays back (moves of the console, rack modules, router, matrix and parameters; other commands are listed only). The journal has a keyframe at the start, one for each new audio file and one each ten minutes; the editor takes the state at any time from the nearest one before it. It also holds what is changed inside the Tap without a request (LOGIC, hardware control surfaces, network control protocols), each change one time, with who made it. The fade of a snapshot recall is one ramp for each fader (start level, end level, length), and playback moves the fader along it. What a module does by itself is in it as a record that is never played back: the DUCKER of a P160 taking the programme down and letting it back, an input of the A566 automatic mixer turned down by the talk and coming back; the Tap looks four times a second. Not in it: the gain of an automatic mixer, a leveller, a limiter or a compressor from sample to sample. |
| 2. The bucket: TRANSPORT, EDL, TAKES | Built. |
| 3. `OFF`, `READ`, `WRITE`, `TOUCH`, pass, Abort, start presets (#348) | Built, in the editor and on the console strips. A touch is a pointer held down on a fader or a knob of the console page; a turn of the wheel or an arrow, page, Home or End key on one is a touch too, which ends after 0.6 s with no further step (`src/core/hand-on-control.ts`). A hardware control surface does not tell the editor of a touch. |
| 4. `LATCH`, both offsets, window, null readout | LATCH and both offsets are built, the offset as a trim layer that can be folded in. A write window and a null readout are not. |
| 5. Editing modules, versions, undo | Built. A kept pass saves a version by itself. |
| 6. Intercom, turrets, key panels | Recorded and played back through the Tap; talk keys only when armed. |
| 7. Found notes and chords, `.mid` export, MTC (MIDI (Musical Instrument Digital Interface) Time Code), MMC (MIDI Machine Control) | Notes (listened for while RECORD is on, in the master output or in the flow picked in the list beside NOTES), chords, the `.mid` export, MTC out and MMC both ways (stop, play, record, locate) are built. |
| 8. The full-screen pop-out | Built: POP OUT gives a window of its own, FULL SCREEN fills the screen. |

Every pass notes its time of day, so the exported time codes and the `.mid` file line up with the SPROCKETS audio files
after a stop or a locate too. Measured against a test Tap (the editor's `test/midi-alignment.mjs`: tone bursts in two audio
files, a stop and a locate between them): in two runs each console move of the `.mid` file stood 0.01 to 0.15 s after
its sound in the Broadcast WAVE file, each found note within 0.2 s of it, and both within 0.23 s of the command in the
Tap's journal; the test allows 0.3 s.
It is not sample accurate: the editor asks the Tap for the console ten times a second and stamps a move when it sees it.
The Tap's own journal (TAP LOG) has the sample time of each command.

Not built:

- **Per-strip arm** (change 5 below). There is no arm step, and none is wanted: the mode key of a strip is its arming.
  With RECORD on, a control put into WRITE is written at once.
- **AES31-3** export: its syntax needs the standard, which has not been bought. The open exports are the `.edl.jsonl`
  master (its fields are in the editor's `docs/API.md`), a text EDL in the manner of CMX 3600, CSV, OpenTimelineIO
  and `.mid`.
- **Live note and control change output** on a MIDI port: the map of the `.mid` file uses thirteen ports, and one MIDI
  output carries one.
- **Following incoming MTC** in the editor's page. The chase clock that reads MTC exists for programs
  (`sdk/timecode.ts`); the page runs on the SPROCKETS clock.
- A fade as one ramp **in the editor's own recording**: RECORD in the editor writes the levels it sees ten times a
  second. The ramp is in the journal of the Tap (TAP LOG).
- A `.mid` file written **beside each take** by itself: MIDI is a key in TAKES that downloads the file.
- Parts of the snapshot rules (see [Snapshots and console recalls](#snapshots-and-console-recalls)).

## The pieces

| Piece | Does |
|---|---|
| Sources (`web/sources/`) | watch and drive the console, routing, intercom, statebase and module parameters; find notes |
| Store | tracks, passes, versions, undo |
| Player | the modes, the return of a released control, playback |
| Clock | SPROCKETS time code when it is locked and rolling, else the page's own |

## Changes the research made to #347 and #348

1. **Two lists for each pass.** Playback reads the old list while a new one is built. Stop keeps the new one; **Abort**
   before stop keeps the old one (manual p.23, 119).
2. **A start preset.** Moves store where they end, not where they began, so every control needs a first value at the first
   time. It is set automatically (p.63, 118).
3. **Store moves, not only points:** start time, end value, duration (p.117), and the pass that wrote them.
4. **Chase.** On locate, rebuild the console from the start (or the last keyframe), then follow (p.118).
5. **Safety first.** Choosing a mode leaves the strips read-only; a key on each strip arms them (p.13). *Not built.*
6. **Offsets are two things:** *absolute* (the fader returns to the earlier moves) and *relative* (the difference is
   carried to the end of the mix) (p.74).
7. **Saves are versions**, never overwrites (p.18).

The research read the text pages of the GML Automation V7 operating manual (181 pages; its drawing pages have no text)
and two prototypes in HTML (HyperText Markup Language). Page numbers below are pages of the PDF file.

## Found notes and MIDI

- The notes and chords that the CM-2 note finder finds are events of the take, on the same time line as the console moves,
  and name the audio they came from.
- They are **reference only**: they never move a control, and are to leave on a MIDI output only when it is armed. (No
  note output is built.)
- Note finding must not depend on a rack being on screen. The analysis delay is taken out, so a note sits where it was
  played. The engine's clock is mapped to time code for that.

| MIDI form | Use |
|---|---|
| Standard MIDI File (`.mid`) beside each take | notes, tempo and markers; console moves as control change messages for other software |
| MTC (MIDI Time Code) | follow, or drive, other equipment |
| MMC (MIDI Machine Control) | play, stop, locate from a controller |
| Live note and control change output | hear or see the found notes and moves elsewhere, only when armed |

Control change values have 7 bits (14 in pairs): too coarse to be the master copy. The EDL stays the master.

## Snapshots and console recalls

They exist already, in the Audio Tap (`/api/snapshot`: store, recall of all or part, rename, scope, delete, safes, fade
time, cue list with GO and BACK). CAPTURE uses them and keeps **no copy of its own**.

The rules for the EDL:

- A recall is **one event**, followed by the control changes it caused, marked as its own. So it can be replayed as a
  recall or as moves, never as both.
- A store, rename, scope or delete is an event too: the take shows when a preset changed.
- A recall made anywhere is recorded once (the Tap numbers its recalls).
- A venue's console recall also changes page settings (names, microphones); those are recorded with it.
- A fade is a ramp with its duration, not many points.
- A keyframe at the start of a take holds the state, and names the snapshot it came from, if any.
- Playback honours snapshot safes and scope. A recorded recall of a preset that has since changed uses the recorded
  values.

Built today:

- While RECORD is on, a recall made anywhere (seen by the Tap's recall number), a store, a rename and a delete are each
  one event. The recall event carries the fade time.
- Playback moves the recorded control values and never recalls a snapshot, so a preset changed since then does not alter
  the take.

- Playback honours the Tap's recall safes, as well as the editor's own SAFE.

Not built: a scope change or a change of safes as an event; marking the control changes a recall caused as its own;
recording a venue recall's page settings with the recall; a keyframe that names its snapshot; playback honouring a
snapshot's scope.

## Every feature of the manual, weighed

### Mix, files and names
| Feature | p. | Verdict |
|---|---|---|
| A mix is a list of fader moves and switch events | 3, 14 | KEEP |
| Mix only in memory until saved | 3, 104 | ADAPT: journal to disk at once |
| Project and Title folders must exist before saving | 8, 14 | ADAPT: show is the project, take is the title |
| Name limits, duplicate and blank names | 8, 19 | ADAPT: no short limit; duplicates prompted |
| Italic name while unsaved | 11, 25 | KEEP |
| Version number on each save (`.mx001`), next free number on collision, limit of 1000 | 18–20 | KEEP, no limit |
| Rename restarts the version numbers | 19 | DROP |
| Save Mix, Save Snapshot, Save As, enabled only when changed | 18–19, 30 | KEEP |
| 40-character comment on mix and snapshot, shown on load | 20, 105 | KEEP, longer |
| Overwrite confirmation; unsaved guard on load, new and quit | 18, 20, 31 | KEEP |
| Open dialog: last mix preselected, file type filter, load from elsewhere | 16–18 | KEEP |
| Project preferences override application preferences; fallback when missing | 14, 162 | KEEP |
| Version mismatch warning for old preferences | 162 | KEEP (format version in header) |
| What a mix saves: moves, switches, groups, additive flags, comment, sections, solo mask, time registers, counts, configurations, time code offset and type | 14–15 | KEEP: all in the header and keyframe |
| Initial full snapshot, then changes only, records linked by time | 163–165 | KEEP |
| Fader resolution 10 bits, off to +10 dB; eight switches per channel | 163 | ADAPT: decibels as numbers, any number of switches |
| Snapshot, recall, cue list and alias files | 15 | KEEP |
| Recall files of other makers' consoles; old-format mix import | 15, 31, 106 | DROP |
| Cue list plain text, saved by itself | 15 | KEEP |
| Delete and rename done by the operating system | 107 | ADAPT: inside the TAKES module |
| File inspector, export, integrity check on load and save | 64, 163–164 | KEEP |
| Disk space check, backup, mix size, memory meter | 24, 115–116 | KEEP as a disk and journal meter |

### Passes and safety
| Feature | p. | Verdict |
|---|---|---|
| A pass is one start and stop with automation enabled | 13 | KEEP |
| ENABLE master, needed to record or play | 11, 23, 69 | KEEP |
| RUN lamp only when enabled and locked; controls then move into place | 23 | KEEP |
| Abort discards the pass; also recovers an accidental write-only pass | 23, 80 | KEEP |
| Read list and write list; ordered, no redundancy | 119–120 | KEEP |
| Do not leave write-only armed; save every few passes | 13 | ADAPT: fall back at stop, save every pass |
| Idle touching records data and fills memory | 82 | ADAPT: a touch without a change records nothing |
| Channel count must match the hardware or false data floods memory | 80 | ADAPT: unknown ids are kept and ignored |

### Modes and faders
| Feature | p. | Verdict |
|---|---|---|
| Read | 74 | KEEP (`READ`) |
| Write only, erases existing data | 74 | KEEP (`WRITE`) |
| Update: touch records, release resumes playback | 74 | KEEP (`TOUCH`) |
| Manual: neither, data kept | 74 | KEEP (`OFF`) |
| Absolute offset, return at a set speed | 74 | KEEP |
| Relative offset, applied from release to the end, even unplayed | 74 | KEEP (trim family); show it before committing |
| Relative recovery: switch to absolute and touch to zero the offset | 75 | ADAPT: a clear-offset key |
| Separate fader and switch read and write per channel | 74 | KEEP |
| Seven standard configurations (both update, switch update, switch write, fader write, fader update, absolute, relative) and one custom | 21, 25, 75–76 | ADAPT: presets of the mode keys; names editable |
| Three sub-states per configuration, one press or two on SEL | 55, 75 | ADAPT: SEL cycles; no double-press timing |
| SEL arms one strip, ALL arms every strip, ALTERNATE permits it | 13, 22, 75 | KEEP SEL and ALL; DROP ALTERNATE |
| Touching a fader while running arms it (auto Alt 2) | 55 | KEEP, optional |
| Per-switch read and write enables, button shows none, some, all | 55–56 | KEEP |
| Three sections to limit a configuration change | 26, 56 | ADAPT: use named sets |
| Assign to console, factory revert, save as default | 56–57 | KEEP revert and default |
| Null indicators and direction while touching; also while stopped | 75 | KEEP (ghost fader) |
| Channel put into write while running records its state at once; update creates a start preset | 63 | KEEP |
| Starting earlier than the first time moves the presets earlier | 64 | KEEP |
| Return speed of 1–63 frames, not saved | 64 | ADAPT: saved with the mix |
| No write lamp means nothing is being recorded | 13 | KEEP |
| Fader touch selects it in the open edit window | 64 | KEEP |

### Presets and snapshots
| Feature | p. | Verdict |
|---|---|---|
| Off-line preset of faders and mutes at a time, not while enabled | 22–23, 108–109 | KEEP |
| Snapshot take, all or chosen channels | 22, 113 | KEEP (exists) |
| Recall all or part; while running it is recorded on writing channels | 113 | KEEP |
| Recall to exact positions at an exact time and speed | 15 | KEEP (fade) |
| One snapshot buffer, merged by channel; clear commands disagree about it | 113–114 | ADAPT: named snapshots, no hidden buffer |

### Groups, solo, names
| Feature | p. | Verdict |
|---|---|---|
| Group assignment by window, command or holding the master key; display of members | 22, 71, 112 | KEEP |
| Additive group: master moves written into members only | 71 | KEEP |
| Additive limits and declarations not saved | 71 | ADAPT: save them |
| Group zero setting; group faders to 0 dB on new mix | 27, 60 | KEEP zero; reset optional |
| Group pitfall: faders at minimum jump when the master is touched | 81 | ADAPT: groups never jump |
| Group merge: write a group's moves into its members | 54 | KEEP |
| Solo and solo mask | 22, 112 | KEEP (solo safe) |
| Named channel sets (alias): create, rename, update, delete, stale mark, Shift adds, typed names | 35–37 | KEEP, with sets inside sets |

### Editing
| Feature | p. | Verdict |
|---|---|---|
| Common channel picker (toggle, all, none, type, drag) and data type filter, sub-switches | 34–38 | KEEP |
| FROM, TO, TARGET time fields, capture now, registers, cue pick, reset, never crossed | 33–34 | KEEP |
| Invalid input named in an error | 43–53 | KEEP |
| Trim whole or range, values clipped; group masters left out of "all" | 43, 110 | KEEP, report clipping |
| Preview trim in 0.25 and 0.10 dB steps, two-value undo, cancel; save asks about an uncommitted trim | 43–45, 139 | KEEP |
| Selection change during preview: Modify, Trim, Reset, Cancel | 45, 139–141 | KEEP |
| Clear range; clear whole data type; command-line clear without a warning | 42, 46, 109 | KEEP, always undoable |
| Extract (keep only the range) | 52 | KEEP |
| Copy channel to channels | 48, 70 | KEEP |
| Swap channel data (failed module) | 47, 111 | KEEP |
| Merge a range from a saved mix, with edge presets | 49 | KEEP |
| Splice a range to another time (repeated choruses) | 50 | KEEP |
| Shift in time (does not mark the mix changed) | 51 | KEEP, mark changed |
| Razor blade: insert or remove time | 53 | KEEP |
| Event editor: add, replace one or many, merge onto another event, erase leaves a null, three states, select same kind at a time | 39–41, 142–146 | KEEP |
| General undo (the manual has almost none) | — | ADD: undo and redo of every edit |
| Punch a bad mute out in switch write-only | 111 | KEEP (window punch) |

### Time, window, transport
| Feature | p. | Verdict |
|---|---|---|
| Automation window: write only between start and end, preset at entry, restore at exit | 69 | KEEP |
| Cue list: points with comments; add, replace, delete, grab time, highlights, search | 39, 65–66 | KEEP |
| Eight time registers; store at the keypress while rolling | 21, 107–108 | KEEP |
| Local zero, song zero | 24, 64, 116 | KEEP |
| Time display forms | 11, 24, 64 | KEEP |
| Lock needs speed within 3% and four clean reads; flywheel; tolerance 4–255 quarter-frames | 25, 58, 108 | KEEP for external LTC (linear time code) |
| Discontinuity warning; frame check can be turned off | 25, 64 | KEEP the warning |
| Frame rates 30, 29.97 drop and non-drop, 25, 24; time code offset | 58, 108 | KEEP |
| Learn the incoming code, tachometer, tape machine profiles, braking, wiring and tallies | 11, 59, 105, 127–138 | DROP; SPROCKETS locates |
| Play, stop, wind, search to stop, search to play; F9–F14 | 21, 72 | ADAPT: drive SPROCKETS |
| Recording advice: pre-roll, never cross midnight | 116 | ADAPT: date in each time stamp |

### Command line, keys, panel
| Feature | p. | Verdict |
|---|---|---|
| Command line with history; channel and time syntax | 37, 67–69 | LATER, and the same words over the protocol |
| Function keys for configurations and transport | 21 | LATER |
| Master panel modifiers act only with ALL or SEL | 22 | ADAPT |
| Lamps mirrored on screen; window positions remembered | 23, 26, 29 | KEEP |

### System
| Feature | p. | Verdict |
|---|---|---|
| Separate real-time engine keeps running if the screen computer drops | 77–79 | KEEP: the Tap records and plays, not the page |
| Device discovery, naming, addresses; settings locked while running | 89–97, 158–161 | ADAPT: NMOS (Networked Media Open Specifications) discovery |
| Diagnostics: per-fader test, lamps, switch scan, zig-zag | 82–85 | LATER |
| Firmware, EEPROM, boot, installers, schematics, grounding | 62, 98–100, 147–171 | DROP |

## The prototypes, from reading their code

| Take from them | Fix before copying |
|---|---|
| **Spirit:** lanes with pencil editing, punch in and out, zoom, event log with time, direction and value, "auto-chase" full dump, half and full duplex (echo) | Offset (`UPDATE`) is added again on every screen frame, so its size depends on the frame rate. Switches record in any mode. No abort or undo. 29.97 counts as 30 with no drop frame. Automation is sampled 10 times a second, so a short press can be lost. |
| **GML:** read and write lists with commit and abort, ghost fader and null readout, window, trim, shift, cues, configuration cycling | Switches are recorded but never played back. A fader held still records nothing. The relative offset is applied twice while playing. The return ignores the set speed. Every play then stop counts as a pass, changed or not. |

Both show one channel. The console needs SET ALL, groups and intercom from the start.

## Open decisions

- Which audio the note finder listens to while recording: one chosen feed, or several. (Today: one flow, the stereo
  master unless the browser keeps another.)
- The names: ours (`TOUCH`, `LATCH`, trim) as in #348, with the manual's "update" and "offset" words only in help text.
  The editor uses ours.
