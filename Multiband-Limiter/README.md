<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# M466X Multiband Limiter

Limits each frequency band on its own, on mono, stereo or 5.1 (XTM issue 265). It stands in DYNAMICS, LEVEL, rack 4.

- `web/M466X.ts`: the face, three modules wide.
- The engine: [Ward-Beck-Plugin-Core `inserts/src/multiband.rs`](https://github.com/WardBeckSystems/Ward-Beck-Plugin-Core/blob/main/inserts/src/multiband.rs):
  3, 4 or 5 bands split as in the M418 crossover, one true peak limiter for each band and link group, then a final
  true peak ceiling. It is also the VST3 (Virtual Studio Technology 3) / CLAP (CLever Audio Plug-in) plugin M466X.
- The Audio Tap runs it as a rack module (`/api/racks`, ids `M466X`, `M466X.2` …).

See [TEST.md](TEST.md).

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

### M466X Multiband Limiter

#### What it is for

The M466X limits the low, middle and high parts of the sound apart from each other. A loud bass note then does not pull down the voice. Use it as the last module before a transmitter or a stream.

#### How it works

The Audio Tap runs the M466X as an insert on one flow. It splits the sound into 3, 4 or 5 bands with slopes of 24 dB per octave. Each band has its own true peak limiter. After the sum, one more limiter holds the CEILING. The result goes into a new flow, named after the source with .Limited at the end. The source flow does not change. The delay is two times LOOK-AHEAD.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **RECEIVER** | In the drawer under the bottom screw. Selects the flow that the module takes. |
| 2 | **Band meters** | Show how much each band is turned down. |
| 3 | **BAND 1 LIMIT to BAND 5 LIMIT** | Light red when the band is turned down by 1 dB or more. |
| 4 | **THRESHOLD 1 to 5** | Set the level where the band starts to limit: −30 to 0 dB in steps of 0.5 dB. They start at −12 dB. |
| 5 | **RELEASE 1 to 5** | Set how fast the band comes back: 10 to 1000 ms. They start at 100 ms. |
| 6 | **MAKEUP 1 to 5** | Add gain after the band limiter: 0 to 20 dB. They start at 0 dB. |
| 7 | **SOLO 1 to 5** | Let you hear only this band. Use it to set the band, not on air. |
| 8 | **BYPASS 1 to 5** | Switch the limiter of the band off. The delay stays the same. |
| 9 | **Corner screens** | Show the frequencies where the bands meet. |
| 10 | **CORNER 1 to 4** | Set these frequencies from 20 Hz to 20 kHz. They start at 120, 800, 3000 and 8000 Hz. Three bands use only the first two. |
| 11 | **Name label** | Shows the name of the unit. Click it to type a name of 8 letters at most. |
| 12 | **3 BANDS, 4 BANDS and 5 BANDS** | Set the number of bands. The start is 3 BANDS. |
| 13 | **LINK** | Selects how the channels limit together. MONO limits each channel alone. ST limits left and right together, and is the start value. 5.1 also keeps the bass effects channel apart. |
| 14 | **CEILING** | Sets the highest true peak of the output: −12 to 0 dBTP. It starts at −1 dBTP. |
| 15 | **LOOK-AHEAD** | Sets how early the limiters see a peak: 0.5 to 5 ms. It starts at 1.5 ms. |
| 16 | **CEILING LIMIT** | Lights red when the last limiter turns the sound down by 1 dB or more. |
| 17 | **IN** | Puts the module in or out. Its lamp lights while it limits. |

#### How to protect a stream from peaks

1. Go to the footer group DYNAMICS and open LEVEL, rack 4.
2. Push the bottom screw and pick the programme at RECEIVER.
3. Push the screw again, then push IN.
4. Turn CEILING to the limit of the stream, such as −1 dBTP.
5. Pick the .Limited flow at the sender of the stream.

**Result:** The output never goes above CEILING.

#### How to set the bass band

1. Push SOLO 1.
2. Turn CORNER 1 until you hear only the bass.
3. Turn THRESHOLD 1 down until BAND 1 LIMIT lights on the loud notes.
4. Push SOLO 1 again.

**Result:** The bass is even, and the voice does not go down with it.

#### How to make a dense programme sound

1. Turn THRESHOLD down on each band until its lamp lights often.
2. Turn MAKEUP up until the bands have the balance that you want.
3. Compare with IN out and in.

**Result:** The sound is denser, and CEILING still holds the peaks.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The programme sounds thin or dull. | A SOLO key is lit, or the MAKEUP gains are very different. | Push each SOLO key until it is out, then turn MAKEUP to 0 dB. |
| BAND 4 and BAND 5 do nothing. | The module works with 3 BANDS. | Push 4 BANDS or 5 BANDS. |
| You turn a knob, but the sound does not change. | You listen to the source flow, or IN is out. | Pick the .Limited flow at the listener and push IN. |
| CEILING LIMIT is lit all the time. | The bands together are much louder than the ceiling. | Turn MAKEUP down. |

#### Good to know

- The rack has three units. Each one works on its own flow.
<!-- /made:manual -->
