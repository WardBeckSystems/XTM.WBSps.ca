# Test: M466X Multiband Limiter

## Automated

In Ward-Beck-Plugin-Core: `cargo test -p wbs-inserts multiband`. The bands sum flat with no limiting, the ceiling holds
on a true peak sweep, and the 5.1 link groups are checked.

## By hand

Start the Audio Tap (`http://localhost:8467`) and open the XTM, DYNAMICS, LEVEL, rack 4.

1. Push the bottom screw of an M466X and pick a source at RECEIVER. Push the screw again.
2. Push IN until its lamp lights. Turn a band's THRESHOLD down until its meter moves.
3. Push SOLO on one band: you hear only that band. Push it again.
4. Push BYPASS on the band: its meter stays at rest.
5. Turn a corner knob: its red screen shows the new frequency.
6. Pick 3, 4 and 5 at BANDS. Turn LINK to MONO, ST and 5.1.
