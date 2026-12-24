# Lab Test Bench

The `LAB TEST BENCH` footer group of the XTM, in the APK.audio look: one ten-wide bucket for each usual electronics bench
instrument. The panel keys and knobs are structure only. The instrument is discovered, read,
written, got and set from the link strip in each face's big module; SPECTRUM ANALYZER also has PRESETS (stored and user).
The lab is in no installer: the page the Audio Tap embeds is built without it.

| Bucket | Screen |
|---|---|
| OSCILLOSCOPE, SPECTRUM ANALYZER, LOGIC ANALYZER, AUDIO ANALYZER, NETWORK ANALYZER | graticule |
| DATA ACQUISITION, SWITCH ROUTER, SERIAL INSTRUMENTS, MULTIMETER, FUNCTION GENERATOR, RF SIGNAL GENERATOR, DC POWER SUPPLY, ELECTRONIC LOAD, LCR METER, FREQUENCY COUNTER | readouts |

- `web/index.ts`: the table of instruments (groups of keys, knobs, jacks) and the drawing.
- `../src/app/bench-buckets.ts`: the footer keys and stages.

`LAB MANAGER` (`web/lab-manager.ts`) is the bench's host: each instrument's docker container, and what is on USB,
Ethernet and GPIB (General Purpose Interface Bus). The host program is `LAB/manager` of
[WardBeckSystems/APK.audio](https://github.com/WardBeckSystems/APK.audio) (download at your own risk); it runs on your
computer at `http://127.0.0.1:8791`.
