# Test: M445 A/V Automatic Changeover

## Automated

In the Audio Tap's workspace: `cargo test -p wbs-changeover`. Each condition triggers on a generated signal; CUT, FADE
and CROSS-FADE have no step larger than their ramp; with two flows of tone and no page, a PRIMARY that stops is changed
over to SECONDARY, the tallies and the video follow go with it, and PRIMARY is taken back after the return hold. The
same with a PRIMARY picture that goes black (a stand-in picture source). `cargo test -p wbs-mxl-sdk` with `WBS_MXL_SO`
set reads a video flow written through libmxl; `cargo test -p ward-beck-audio-tap --test changeover_follow` routes
each take to a stand-in IS-05 receiver.

The face, from the XTM: `node tools/module-test.mjs Changeover`.

## By hand

Start the Audio Tap (`http://localhost:8467`) and open the XTM, FILTERS, CHANGEOVER.

1. Pick a tone at PRIMARY AUDIO and another at SECONDARY AUDIO. The two meter pairs move; no lamp is lit.
2. Route `wbs-changeover-out` to the monitors. Push SECONDARY, then PRIMARY, with each TRANSITION. No click.
3. Set RETURN to AUTOMATIC and push AUTO. Stop the PRIMARY tone: its lamp lights and SECONDARY is taken.
4. Start it again: after the RETURN HOLD, PRIMARY is taken back.
5. With a video flow at each input and a video receiver at FOLLOW TO, the picture changes with the sound.
6. Send black, then a still, then stop the PRIMARY video: BLACK, V FROZE and V LOST light and SECONDARY is taken.
7. Set ANCILLARY LOST to ON with an ancillary flow at each input, stop the PRIMARY one: A LOST lights.
