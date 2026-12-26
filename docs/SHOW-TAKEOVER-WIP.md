# Show takeover: per-show crew, intercom and console set-up (work in progress, 2026-12-25)

Goal: cycling placement, console, crew and intercom turns everything into the show that is declared ON AIR.

On `main` already: two shows on air, a block of console banks each, AVAILABLE banks, and the menu key cycling
placement → console → crew → intercom → desk.

**Not on `main`.** The work below is uncommitted in the clone `~/.cache/wbs-issue-lanes/lane-face/XTM.WBSps.ca`
(the XTM and the submodules COMS, COMS/Microcom-Simulator, Faders, Statebase and Timer).

## Done (type check and build pass)

- `src/core/crew.ts`: each on-air show has its own crew rows and assignments; the same names by default; spare seats
  take AUDIO and a liaison for each official; user edits are kept for the show.
- `src/core/show-intercom.ts`: the intercom's names and key assignments are derived for each show, kept and swapped.
  No crosspoint is written.
- `src/core/show-console.ts`: a show going on air closes the idle channels (no source, fader at its default) outside
  the other show's block, and routes a remembered flow, or a flow named as the person on that microphone.
- `src/modules/show-takeover.ts`: runs the above on each change of show, and shows a notice.
- `Timer.WBSps.ca/web/sports/game.ts`: a show whose block is held moves with a notice; console set-ups saved per show.

## Seen working (dry-run Audio Tap on private ports, two shows: hockey and game show)

Separate crew and intercom for each; hockey edits kept after switching; an open talk key stayed open; only the
user's own routed channel stayed open; a flow named as a person was routed closed; the moved-block notice showed.

## Open faults (why it is not pushed)

1. A faders screenshot drew the caps at unity while the Tap held −80. The face may not have been polling in that run;
   not checked. It must show closed before this writes to a live Tap.
2. In two full runs, the first push of the second show's key (after editing the first show) went back to the first
   show's placement; a third full run and two short runs did not. Cause not found. The hold-back of out-of-date
   STATEBASE replies in `statebase.ts` did not by itself cure it.
3. Liaison mnemonics repeat (REFE, REFE, LINE, LINE); they need the number.
4. The moved notice prints the other show's channel range with the moved show's number of banks.

## Untested

Real browser and live Tap; the faders face after a switch; the Microcom simulator taking a show's crew on its venue
only (type check only, its own tests not run); restoring a remembered route onto a moved block (the run showed none);
`npm test`; the other looks' notice strip.

## Not started

Per-show sources beyond a matching name (nothing else says which flow is which microphone); the Audio Tap's own
intercom matrix taking a show's crew (it keeps its built-in list); separate talk matrices for two shows (there is one).
