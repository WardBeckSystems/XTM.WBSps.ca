# Test: ASSETS, the face of the production asset management

## Automated

From the XTM: `node tools/check-asset-catalogue.mjs`. A stand-in Audio Tap answers; no Audio Tap is asked. It tests:

- the rules: nothing is asked while the face does not show, no POST without a press, every request goes to
  `tapBase()`, no native text field, nothing in the storage of the browser, the token of LIFT sent once and not kept;
- FIND with and without a question, and a private reason that stays private;
- one asset, with the name of a person only when that person agreed;
- a title typed and sent with its revision; the change of a second editor that is refused and said; FORMAT, LOUDNESS
  and RIGHTS locked;
- LOAD, PLAY, MATCH on, off and not measured, COMPARE, A and B;
- notes listed, written at a sample, answered and closed; a refusal of the Audio Tap is said;
- unregistered files and REGISTER; the import, the quarantine, the ledger, the tiers; SET HOLD and LIFT;
- a hostile text (markup in a title, a name, a note and a file name) stays text.

The face in a built console, with its golden snapshot: `node tools/module-test.mjs Asset-Catalogue --golden`.

In the Audio Tap's workspace: `cargo test -p wbs-catalogue` and `cargo test -p wbs-recording-player-app`.

## By hand

Start the Audio Tap (`http://localhost:8467`) with one recording or more in its catalogue. Open the XTM, RECORDING,
ASSETS.

1. The top screen of ASSETS says READY and the number of assets. The list has the last changed asset first.
2. Push the WORDS screen, type a word of a title, push ENTER. The list has graded takes. Push one: WHY says where the
   word was found, and DETAILS shows the asset with its waveform.
3. Push the TITLE screen at DETAILS, type a new title, push ENTER. The top screen says TITLE KEPT.
4. Open the page in a second window and pick the same asset. Change the description in the first window, then in the
   second without reading again. The second says SOMEBODY ELSE CHANGED THE ASSET, and shows the text of the first.
5. Push FORMAT. The top screen says that FORMAT IS LOCKED and why. No keyboard opens.
6. At AUDITION push LOAD, then PLAY. You hear the recording. Push MATCH: the screen shows a gain, and the level
   changes by that gain. For a recording that was not measured, the screen says NOT MEASURED.
7. With an asset that is in a version stack: push COMPARE, then PLAY, then A and B in turn. The switch has no gap.
8. At NOTES push the waveform, push WRITE, type a note, push ENTER. A mark is at that place. Push the note, push
   ANSWER, type, push ENTER. Push DONE: the key says REOPEN.
9. Put a WAVE file into a media folder of the Audio Tap. At UNREGISTERED push LOOK, push the file, push REGISTER. The
   file leaves the list and DETAILS shows the new asset.
10. At STORE push SET HOLD and type a name and a reason. The HOLD screen says HELD. Push LIFT, type a name, a reason
    and a wrong token: NOT LIFTED. Push LIFT again with the token of the Audio Tap: HOLD LIFTED.
11. Open another view of the console. In the log of the Audio Tap, no request for `/api/catalogue` or
    `/api/recording-player` arrives from the page after that.
