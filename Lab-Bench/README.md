# Lab Test Bench

The `LAB TEST BENCH` footer group of the XTM, in the APK.audio look: one ten-wide bucket for each usual electronics bench
instrument. The faces are structure only; no instrument is connected and nothing is measured.

| Bucket | Screen |
|---|---|
| OSCILLOSCOPE, SPECTRUM ANALYZER, LOGIC ANALYZER, AUDIO ANALYZER, NETWORK ANALYZER | graticule |
| MULTIMETER, FUNCTION GENERATOR, RF SIGNAL GENERATOR, DC POWER SUPPLY, ELECTRONIC LOAD, LCR METER, FREQUENCY COUNTER | readouts |

- `web/index.ts`: the table of instruments (groups of keys, knobs, jacks) and the drawing.
- `../src/app/bench-buckets.ts`: the footer keys and stages.

`LAB MANAGER` (`web/lab-manager.ts`) is the bench's host: each instrument's docker container, and what is on USB,
Ethernet and GPIB (General Purpose Interface Bus). The host program is `LAB/manager` of
[WardBeckSystems/Testing-and-Measurement-Equipment](https://github.com/WardBeckSystems/Testing-and-Measurement-Equipment) (download at your own risk); it runs on your
computer at `http://127.0.0.1:8791`.

`SCAN` in LAB MANAGER finds the connected instruments; each gets its own bucket in the group (identity, and queries
only, ending in `?`). An instrument that SCAN does not find is added by its address: `host`, `host:port`, or
`gpib:board:address` for one on a board of this computer; `FORGET` takes it away. The list says why one did not answer.
A stack that the host does not start is marked `HELD` with the reason. On a meter's screen, `EARLIER READING` marks a
value that the instrument took before it was asked.
