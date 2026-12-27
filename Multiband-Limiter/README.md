<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# M466X Multiband Limiter

Limits each frequency band on its own, on mono, stereo or 5.1 (XTM issue 265). It stands in DYNAMICS, LEVEL, rack 4.

- `web/M466X.ts`: the face, three modules wide.
- The engine: [Ward-Beck-Plugin-Core `inserts/src/multiband.rs`](https://github.com/WardBeckSystems/Ward-Beck-Plugin-Core/blob/main/inserts/src/multiband.rs):
  3, 4 or 5 bands split as in the M418 crossover, one true peak limiter for each band and link group, then a final
  true peak ceiling. It is also the VST3 (Virtual Studio Technology 3) / CLAP (CLever Audio Plug-in) plugin M466X.
- The Audio Tap runs it as a rack module (`/api/racks`, ids `M466X`, `M466X.2` …).

See [TEST.md](TEST.md).
