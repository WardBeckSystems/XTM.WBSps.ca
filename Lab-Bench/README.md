# Lab Test Bench

The `LAB TEST BENCH` footer group of the XTM, in the APK.audio look: one ten-wide bucket for each usual electronics bench
instrument. With no lab host the faces are structure only; no instrument is connected and nothing is measured.

| Bucket | Screen |
|---|---|
| OSCILLOSCOPE, SPECTRUM ANALYZER, LOGIC ANALYZER, AUDIO ANALYZER, NETWORK ANALYZER | graticule |
| MULTIMETER, FUNCTION GENERATOR, RF SIGNAL GENERATOR, DC POWER SUPPLY, ELECTRONIC LOAD, LCR METER, FREQUENCY COUNTER | readouts |

- `web/index.ts`: the table of instruments (groups of keys, knobs, jacks) and the drawing.
- `web/instrument.ts`: binds a face to its instrument through the host's instrument API (Application Programming
  Interface; `LAB/API.md` of APK.audio): the address box (`tcp:`, `usb:`, `gpib:`), identity and error, the controls
  the instrument reports, its readings. It polls only while the face shows.
- `../src/app/bench-buckets.ts`: the footer keys and stages.

`LAB MANAGER` (`web/lab-manager.ts`) is the bench's host: each instrument's docker container, and what is on USB,
Ethernet and GPIB (General Purpose Interface Bus). The host program is `LAB/manager` of
[WardBeckSystems/APK.audio](https://github.com/WardBeckSystems/APK.audio) (download at your own risk); it runs on your
computer at `http://127.0.0.1:8791`.
