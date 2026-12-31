# Lab Test Bench

The `LAB TEST BENCH` footer group of the XTM, in every look: one ten-wide bucket for each usual electronics bench
instrument. With no instrument the faces are structure only: nothing is measured. With one, see Data screens.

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

## Data screens

When the lab host lists an instrument of a kind, that kind's bucket shows a screen for it (`web/lab-readings.ts`): who
it is, its main values (`web/lab-headlines.ts`), its picture (`web/lab-traces.ts`), a copy of its front panel
(`web/lab-panel.ts`) and every value read.

- **Queries only.** No key or knob of a screen sends a setting, and the host takes none (decided for XTM issue 293 and
  APK.audio issue 32). Set the instrument at its own front panel.
- **What the timer asks changes nothing.** Every 30 s the screen asks the host's steady snapshot: only the questions
  that leave the instrument as it is. A question that changes what the instrument does (which waveform it sends, its
  measurement source, `READ?`, which starts a measurement) is asked only by `READ ALL`. Its value is marked `READ ON A
  PRESS`, and `HELD FROM THE LAST PRESS` once a later timed asking kept it.
- **An older host** has no steady snapshot: the timer then asks it nothing, and the screen says `UPDATE THE HOST FOR THE
  TIMED REFRESH`.
- An oscilloscope with digital channels (`MSO`) shows in OSCILLOSCOPE and in LOGIC ANALYZER.

Each bucket was built for one model, the one its APK.audio lab issue names. `fixtures/<bucket>.json` is a snapshot of
that model from the host's simulated bench (`LAB/simulator` of Testing-and-Measurement-Equipment): the real host asking
a pretended instrument whose answers were written by hand from the manual. **None is a recording of an instrument, and
no screen was seen with a real one.** `npm run test:lab-models` draws all twelve from these files.

| Bucket | Model | Commands from | Picture |
|---|---|---|---|
| OSCILLOSCOPE | Keysight DSO-X 3034A | the host's own table, from the manual | waveforms, after READ ALL |
| SPECTRUM ANALYZER | Rigol DSA815 | command file DSA815-TG | trace 1 |
| MULTIMETER | Keysight 34461A | command file 34461A | |
| FUNCTION GENERATOR | Agilent 33522A | command file 33522B (one manual for both) | |
| RF SIGNAL GENERATOR | Keysight N5171B | the host's own table, from the manual | |
| DC POWER SUPPLY | Rigol DP832 | command file DP832 | |
| ELECTRONIC LOAD | Rigol DL3021 | the host's own table, from the manual | |
| LCR METER | Keysight E4980A | the host's own table, from the manual | |
| LOGIC ANALYZER | Keysight MSO-X 3014T, digital channels | command file MSOX3014T and the host's own table | the level of each line |
| FREQUENCY COUNTER | Agilent 53220A | command file 53220A | |
| AUDIO ANALYZER | Rohde & Schwarz UPV | the host's own table, from the manual | |
| NETWORK ANALYZER | Keysight E5071C | command file E5071C | the trace of formatted data |

To make the fixtures again, in a clone of Testing-and-Measurement-Equipment with the command files installed:
`LAB_RECORD_SNAPSHOTS=<this folder>/fixtures cargo test --locked --manifest-path LAB/manager/Cargo.toml simulated_bench`.

On the bench, for each instrument: `SCAN` in LAB MANAGER, open its kind's bucket, push `READ ALL`, and compare each
value with the instrument's own screen. Save the `*IDN?` answer and `GET /api/lab/instruments/<id>/snapshot` as the
instrument's real fixture.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

- BENCH OSCILLOSCOPE
- BENCH SPECTRUM ANALYZER
- BENCH MULTIMETER
- BENCH FUNCTION GENERATOR
- BENCH RF SIGNAL GENERATOR
- BENCH DC POWER SUPPLY
- BENCH ELECTRONIC LOAD
- BENCH LCR METER
- BENCH LOGIC ANALYZER
- BENCH FREQUENCY COUNTER
- BENCH AUDIO ANALYZER
- BENCH NETWORK ANALYZER
- BENCH LAB MANAGER

### BENCH OSCILLOSCOPE

#### What it is for

This bucket shows an oscilloscope of your bench: its trace, its time base and its trigger. Use it to read the oscilloscope from the console.

#### How it works

With no instrument, this face is only a drawing of a front panel. The keys light and the knobs turn, but nothing is measured. When the lab host finds an oscilloscope, the bucket shows its settings, and its real trace after READ ALL. The XTM only asks questions, so the oscilloscope keeps its settings.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Screen** | Shows NOT CONNECTED over an empty grid of 10 by 8. With an instrument, it shows the trace. SCALED TO FIT and NO WAVEFORM tell how to read it. |
| 2 | **CH 1 to CH 4** | VOLTS / DIV sets the size of the trace, and POSITION its height. |
| 3 | **COUPLING** | DC, AC or GND: how the input is connected. |
| 4 | **MATH** | OFF, A+B, A−B or FFT (fast Fourier transform): a trace made from two channels. |
| 5 | **TIME BASE** | TIME / DIV sets the time of one division, and DELAY moves the trace sideways. |
| 6 | **MODE** | Y-T, X-Y, ROLL or ZOOM: how the trace is drawn. |
| 7 | **Trigger LEVEL** | The level where the trigger starts the trace. |
| 8 | **TYPE** | EDGE, PULSE, VIDEO or SERIAL: what starts the trace. |
| 9 | **SWEEP** | AUTO, NORMAL or SINGLE: when a new trace starts. |
| 10 | **RUN and STOP** | RUN or STOP: take traces, or keep the last one. |
| 11 | **MEASURE** | V PP, V RMS, FREQ or RISE: the automatic measurement. |
| 12 | **CURSORS** | OFF, VOLTS or TIME: the measurement lines. |
| 13 | **PROBES** | The four inputs CH 1 to CH 4. They are drawings: connect the cable to the real instrument. |
| 14 | **AUX** | EXT TRIG and PROBE COMP. They are drawings. |
| 15 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 16 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 17 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 18 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: TIME / DIV, volts per division of CH 1 and CH 2, V PP, FREQUENCY, TRIGGER, TRIGGER LEVEL and ACQUISITION (RUN or STOP). EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 19 | **Picture** | When the lab host lists an instrument of this kind. Draws the waveform of each channel at its volts per division and its offset, after READ ALL. NO WAVEFORM shows before that. |
| 20 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 21 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to read a waveform from the console

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Open OSCILLOSCOPE.
4. Push READ ALL.
5. Read the trace, V PP and FREQUENCY.

**Result:** The console shows the trace that is on the oscilloscope.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but an oscilloscope is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| The card shows NO WAVEFORM. | The timer does not ask for waveforms, or no channel is on at the oscilloscope. | Push READ ALL. If the card still shows it, switch a channel on at the oscilloscope. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH SPECTRUM ANALYZER

#### What it is for

This bucket shows a spectrum analyzer of your bench. Use it to read its centre, span and marker while you work at the console.

#### How it works

With no instrument, this face is only a drawing of a front panel. It shows how the keys of such an instrument are arranged. When the lab host finds a spectrum analyzer, the bucket shows its settings, MARKER 1 and trace 1. The XTM changes nothing on the instrument.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Screen** | Shows NOT CONNECTED over an empty grid of 10 by 10, with the words dBm, CENTER and SPAN. |
| 2 | **TUNE** | CENTER is the frequency in the middle, and SPAN is the width of the screen. |
| 3 | **SET** | CENTER, SPAN, START or STOP: which frequency you set. |
| 4 | **Amplitude LEVEL** | REFERENCE is the level at the top line. ATTEN lowers the input. |
| 5 | **SCALE** | 10 dB, 5 dB, 2 dB or 1 dB for each division. |
| 6 | **FILTERS** | RBW is the resolution bandwidth, and VBW is the video bandwidth. |
| 7 | **TRACE** | CLEAR, MAX HOLD, MIN HOLD or AVERAGE: what the trace keeps. |
| 8 | **MARKER** | NORMAL, DELTA, PEAK or OFF. |
| 9 | **SWEEP** | CONTINUOUS or SINGLE. |
| 10 | **RF** | The input RF IN 50 Ω and the output TRACK OUT. They are drawings. |
| 11 | **REFERENCE jacks** | 10 MHz IN and 10 MHz OUT, for a common clock. They are drawings. |
| 12 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 13 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 14 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 15 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: CENTER, SPAN, RESOLUTION BANDWIDTH, REFERENCE LEVEL, MARKER 1 AT and MARKER 1 LEVEL. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 16 | **Picture** | When the lab host lists an instrument of this kind. Draws trace 1 with the reference level at the top line. The line below it gives the start and stop frequency, the top and the scale. |
| 17 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 18 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to read the peak of a transmitter

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Set MARKER 1 to the peak at the instrument.
4. Open SPECTRUM ANALYZER and push READ ALL.
5. Read MARKER 1 AT and MARKER 1 LEVEL.

**Result:** You have the frequency and the level of the peak.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but a spectrum analyzer is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| MARKER 1 has no value. | The marker is off at the instrument. | Switch the marker on at the instrument, then push READ ALL. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH MULTIMETER

#### What it is for

This bucket shows a multimeter of your bench with its reading in large figures. More than one multimeter can be on the page.

#### How it works

With no instrument, this face is only a drawing of a front panel. A FUNCTION key then changes only the unit beside the dashes. When the lab host finds a multimeter on the network, USB, GPIB or a serial port, the bucket shows its reading. The function and the range stay as they are set on the meter.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **READING and SECOND** | Show dashes and NOT CONNECTED. The unit follows the FUNCTION key. |
| 2 | **FUNCTION** | DC V, AC V, DC A, AC A, Ω 2W, Ω 4W, CONT, DIODE, CAP, FREQ, PERIOD and TEMP, on three modules. One is lit at a time. |
| 3 | **dB and dBm** | Show the level against a reference. |
| 4 | **RANGE** | AUTO, UP or DOWN: the range of the reading. |
| 5 | **RATE** | SLOW, MEDIUM or FAST. SLOW is the most quiet reading. |
| 6 | **LIVE, HOLD, NULL and MIN MAX** | Select how the reading is kept or compared. |
| 7 | **LOG** | OFF, LOG or TREND. |
| 8 | **SENSE 4W** | HI and LO, for a measurement of a small resistance with four wires. Drawings. |
| 9 | **INPUT** | The terminals V Ω and COM. Drawings. |
| 10 | **CURRENT** | The terminals 3 A and 10 A. Drawings. |
| 11 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 12 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 13 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 14 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: FUNCTION, CONFIGURATION, READING and TERMINALS. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 15 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 16 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to read a voltage from the console

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Select DC V at the meter itself.
4. Open MULTIMETER and push READ ALL.
5. Read READING and TERMINALS.

**Result:** The page shows the voltage, and the terminals that the meter uses.

#### How to tell two equal meters apart

1. Click the instrument name to open its bucket.
2. Type a place at NAME, such as TOP RIGHT.
3. Push NAME.

**Result:** The meter has this name in all lists. NAME is there for meters on a serial port.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but a multimeter is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| A meter on a serial port is not found. | The port has other settings than 9600 bit/s, 7 bits, even parity and 2 stop bits. | Set the meter to these values, or write its settings in the file that the LAB README names. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH FUNCTION GENERATOR

#### What it is for

This bucket shows a function generator of your bench: its shape, frequency and level. Use it to see what signal goes into your test object.

#### How it works

With no instrument, this face is only a drawing of a front panel. The keys light one at a time in their group, and no signal is made. When the lab host finds a function generator, the bucket shows its settings. Set the generator at its own panel.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **FREQUENCY, AMPLITUDE, OFFSET and PHASE** | Show dashes and NOT CONNECTED. |
| 2 | **SHAPE** | SINE, SQUARE, RAMP, PULSE, NOISE, DC or ARB (a shape of your own). |
| 3 | **Frequency SET** | FREQUENCY and PHASE of the signal. On the LEVEL module, SET has AMPLITUDE and OFFSET. |
| 4 | **PULSE** | DUTY is the part of the period that the pulse is high. |
| 5 | **LOAD** | 50 Ω or HIGH Z: what the generator expects at its output. A wrong selection shows half or double the voltage. |
| 6 | **Modulation TYPE** | OFF, AM, FM, PM, FSK or PWM. |
| 7 | **MODE** | CONTINUOUS, SWEEP or BURST. |
| 8 | **TRIGGER** | INTERNAL, EXTERNAL or MANUAL: what starts a sweep or a burst. |
| 9 | **CH 1 and CH 2** | OFF or ON: the outputs. |
| 10 | **JACKS** | CH 1, CH 2, SYNC and TRIG IN. Drawings. |
| 11 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 12 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 13 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 14 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: SHAPE, FREQUENCY, AMPLITUDE, OFFSET and OUTPUT. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 15 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 16 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to make sure of the test signal before a measurement

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Open FUNCTION GENERATOR and push READ ALL.
4. Read SHAPE, FREQUENCY and AMPLITUDE.
5. Make sure that OUTPUT is on.

**Result:** You know that the generator sends the signal that you want.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but a function generator is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| AMPLITUDE is two times the level at the object, or half of it. | The load setting of the generator is different from the real load. | Select 50 Ω or HIGH Z at the generator. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH RF SIGNAL GENERATOR

#### What it is for

This bucket shows a radio frequency generator of your bench: its carrier, level and modulation. RF is radio frequency.

#### How it works

With no instrument, this face is only a drawing of a front panel. It sends no carrier. When the lab host finds an RF generator, the bucket shows its carrier, level, modulation and output state. The panel copy shows its unit, modulation type, depth, rate and sweep.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **CARRIER, LEVEL and MODULATION** | Show dashes and NOT CONNECTED. |
| 2 | **TUNE** | FREQUENCY of the carrier, and the STEP of the knob. |
| 3 | **Output LEVEL** | The level of the carrier. |
| 4 | **UNIT** | dBm, mV or dBµV: the unit of the level. |
| 5 | **Modulation TYPE** | OFF, AM, FM, PM, PULSE or IQ. |
| 6 | **DEPTH** | DEPTH and RATE of the modulation. |
| 7 | **SWEEP** | OFF, FREQUENCY, LEVEL or LIST. |
| 8 | **RF** | RF OFF or RF ON: the output. |
| 9 | **JACKS** | RF OUT 50 Ω, MOD IN and 10 MHz. Drawings. |
| 10 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 11 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 12 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 13 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: CARRIER, LEVEL, MODULATION and OUTPUT. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 14 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 15 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to make sure that the carrier is off before you connect a receiver

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Open RF SIGNAL GENERATOR and push READ ALL.
4. Read OUTPUT and LEVEL.
5. Switch the output off at the generator when it is on.

**Result:** OUTPUT shows that the carrier is off, and you can connect the cable.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but an RF generator is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH DC POWER SUPPLY

#### What it is for

This bucket shows a power supply of your bench. It gives the measured voltage and current beside the values that are set.

#### How it works

With no instrument, this face is only a drawing of a front panel. It gives no power. When the lab host finds a supply, the bucket shows what the supply measures and what it is set to. You cannot switch an output from the console, so a click cannot harm your object.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **OUTPUT 1 to OUTPUT 3 readouts** | Show dashes for the volts and amperes of each output, and NOT CONNECTED. |
| 2 | **Range of the output** | VOLTAGE and CURRENT. The drawing has 0-32 V and 3 A for the outputs 1 and 2, and 0-6 V and 5 A for output 3. |
| 3 | **OUTPUT** | OFF or ON for the output. |
| 4 | **TERMINALS** | The + and − terminals. Drawings. |
| 5 | **MODE** | INDEPENDENT, SERIES or PARALLEL: how the outputs work together. |
| 6 | **EARTH** | The GND terminal. Drawing. |
| 7 | **OVP** | VOLTS: the overvoltage protection. |
| 8 | **OCP** | AMPS: the overcurrent protection. |
| 9 | **SENSE** | LOCAL or REMOTE: where the supply measures its voltage. |
| 10 | **RECALL** | M1 to M4: the memories. |
| 11 | **ALL** | ALL OFF or ALL ON. |
| 12 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 13 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 14 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 15 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: VOLTS, AMPS, SET VOLTS, SET AMPS and OUTPUT. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 16 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 17 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to see how much current an object takes

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Open DC POWER SUPPLY and push READ ALL.
4. Read AMPS and compare it with SET AMPS.

**Result:** AMPS is below SET AMPS when the supply holds its voltage.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but a power supply is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| VOLTS is lower than SET VOLTS. | The object takes all the current that SET AMPS permits. | Look for a short circuit, or set more current at the supply. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH ELECTRONIC LOAD

#### What it is for

This bucket shows an electronic load of your bench. A load takes current from a supply or a battery, so that you can test it.

#### How it works

With no instrument, this face is only a drawing of a front panel. It takes no current. When the lab host finds a load, the bucket shows its volts, amperes and watts, its mode and its input. Use it together with DC POWER SUPPLY to see both sides of a test.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **VOLTAGE, CURRENT, POWER and RESISTANCE** | Show dashes and NOT CONNECTED. |
| 2 | **CONSTANT** | CURRENT, VOLTAGE, RESISTANCE or POWER: what the load holds constant. |
| 3 | **LEVEL** | SET is the value, and SLEW is how fast it changes. |
| 4 | **TRANSIENT** | OFF, CONTINUOUS, PULSE or TOGGLE: steps between two values. |
| 5 | **TEST** | BATTERY, LIST or SHORT. |
| 6 | **LIMITS** | AMPS and WATTS: the most that the load takes. |
| 7 | **INPUT** | OFF or ON. |
| 8 | **TERMINALS** | The + and − terminals. Drawings. |
| 9 | **SENSE** | S+ and S−, to measure at the object. Drawings. |
| 10 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 11 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 12 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 13 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: VOLTS, AMPS, WATTS, MODE and INPUT. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 14 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 15 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to test a power supply under load

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Set the load to a constant current at its own panel and switch it on.
4. Open ELECTRONIC LOAD and push READ ALL.
5. Read VOLTS and compare it with the supply.

**Result:** You see how much the voltage falls between the supply and the load.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but an electronic load is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| AMPS stays at zero. | INPUT is off at the load, or the supply is off. | Read INPUT here, then OUTPUT on the DC POWER SUPPLY page. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH LCR METER

#### What it is for

This bucket shows an LCR meter of your bench. It measures coils (L), capacitors (C) and resistors (R).

#### How it works

With no instrument, this face is only a drawing of a front panel. The two readouts have no value. When the lab host finds an LCR meter, PRIMARY gives the main value of the part and SECONDARY gives its quality. The test frequency and level are beside them, because the value of a part depends on them.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **PRIMARY and SECONDARY** | Show dashes and NOT CONNECTED. |
| 2 | **PART** | AUTO, L, C, R or Z: what the meter measures. |
| 3 | **SECOND** | D, Q, ESR or θ: the second value. |
| 4 | **Test FREQUENCY** | 100 Hz, 120 Hz, 1 kHz, 10 kHz or 100 kHz. |
| 5 | **VOLTS** | 0.3 V, 0.6 V or 1 V: the level of the test signal. |
| 6 | **BIAS** | DC BIAS: a steady voltage on the part. |
| 7 | **CIRCUIT** | SERIES or PARALLEL: how the meter calculates the part. |
| 8 | **CALIBRATE** | OPEN, SHORT or LOAD. |
| 9 | **4 TERMINAL** | H CUR, H POT, L POT and L CUR. Drawings. |
| 10 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 11 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 12 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 13 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: PRIMARY and SECONDARY with their values, TEST FREQUENCY and TEST LEVEL. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 14 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 15 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to measure a capacitor

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Put the capacitor in the fixture of the meter.
4. Open LCR METER and push READ ALL.
5. Read PRIMARY, SECONDARY and TEST FREQUENCY.

**Result:** You have the value, and the frequency where it is true.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but an LCR meter is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| The value is far from the value on the part. | The test frequency does not agree with the data of the part. | Select the frequency of the data sheet at the meter, then push READ ALL. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH LOGIC ANALYZER

#### What it is for

This bucket shows the front panel of a logic analyzer. It is a drawing only: the XTM cannot read a logic analyzer.

#### How it works

With no instrument, this face is only a drawing of a front panel. Nothing is captured. An oscilloscope with digital channels shows here and in OSCILLOSCOPE. The bucket then shows its thresholds, its sample rate, its trigger and the level of each line. The captured traces stay on the instrument.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Screen** | Shows NOT CONNECTED over an empty grid for the lines D0 to D15. |
| 2 | **RUN and STOP** | RUN or STOP: the capture. |
| 3 | **RATE** | SAMPLES: how many samples in a second. |
| 4 | **Trigger ON** | RISE, FALL, PATTERN or PROTOCOL: what starts the capture. |
| 5 | **BUS** | UART, I²C, SPI, CAN or I²S: the serial bus to decode. |
| 6 | **THRESHOLD** | 1.8 V, 3.3 V or 5 V: the level between low and high. |
| 7 | **INPUTS** | D0-7, D8-15, CLK and GND. Drawings. |
| 8 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 9 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 10 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 11 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: the two thresholds, SAMPLE RATE, TIME / DIV, TRIGGER, BUS and ACQUISITION (RUN or STOP). EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 12 | **Picture** | When the lab host lists an instrument of this kind. Shows the lines D15 to D0 as lamps. A lit lamp is a line that is high now, and an underlined name is a line that had edges. |
| 13 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 14 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to learn the panel before you use a real analyzer

1. Open LOGIC ANALYZER in the footer group LAB TEST BENCH.
2. Push PROTOCOL at the trigger.
3. Push the bus of your circuit.
4. Push the threshold of your circuit.

**Result:** You know which settings to make at your own instrument. Nothing is measured here.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but an oscilloscope with digital channels is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| The lamps show levels, but no trace over time. | The instrument sends captured traces as bytes, and the lab host reads text only. | Read the traces on the screen of the instrument. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH FREQUENCY COUNTER

#### What it is for

This bucket shows a frequency counter of your bench. Use it to compare the frequency of a clock or a carrier with its correct value.

#### How it works

With no instrument, this face is only a drawing of a front panel. CHANNEL A and CHANNEL B have no value. When the lab host finds a counter, READING shows the last value of the instrument. A longer gate time at the instrument gives more digits.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **CHANNEL A and CHANNEL B** | Show dashes and NOT CONNECTED. |
| 2 | **MEASURE** | FREQUENCY, PERIOD, RATIO, INTERVAL or TOTAL. |
| 3 | **Gate TIME** | 10 ms, 100 ms, 1 s or 10 s: how long one count takes. |
| 4 | **CONDITION** | DC, AC, 50 Ω or 1 MΩ: how the input is connected. |
| 5 | **Trigger LEVEL** | TRIGGER: the level that the counter counts. |
| 6 | **INPUTS** | A, B and C RF. Drawings. |
| 7 | **REFERENCE** | 10 MHz IN: the clock of the counter. Drawing. |
| 8 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 9 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 10 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 11 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: READING. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 12 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 13 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to compare a 10 MHz clock

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Connect the clock to the input of the counter.
4. Open FREQUENCY COUNTER and push READ ALL.
5. Read READING.

**Result:** The difference from 10 MHz is the error of the clock and of the counter together.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but a counter is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| READING changes much each time. | The trigger level of the instrument is at a wrong place, or the gate is short. | Set the trigger level and a longer gate at the counter. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH AUDIO ANALYZER

#### What it is for

This bucket shows the front panel of a stand-alone audio analyzer. It is a drawing only. Use the analyzer in ANALYZERS, NORCY for a real measurement in the browser.

#### How it works

With no instrument, this face is only a drawing of a front panel. No tone is made and nothing is measured. When the lab host finds an audio analyzer, the bucket shows its measurement function, its last results and its generator settings. The unit of a result follows the function, so the page writes none.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Screen** | Shows NOT CONNECTED over an empty grid from 20 Hz to 20 kHz. |
| 2 | **TONE** | FREQUENCY and LEVEL of the test tone. |
| 3 | **SIGNAL** | SINE, TWIN, SWEEP or PINK. |
| 4 | **READ** | LEVEL, THD+N (total harmonic distortion and noise), SINAD (signal to noise and distortion), SNR (signal to noise ratio), CROSSTALK or IMD (intermodulation distortion). |
| 5 | **FILTER** | FLAT, A, C, CCIR or AES17: the weighting. |
| 6 | **PLOT** | RESPONSE, FFT, SCOPE or METERS. |
| 7 | **OUTPUTS** | OUT L and OUT R. Drawings. |
| 8 | **INPUTS** | IN L and IN R. Drawings. |
| 9 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 10 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 11 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 12 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: FUNCTION, RESULT 1, RESULT 2, INPUT LEVEL, FREQUENCY, WEIGHTING, GENERATOR and GENERATOR LEVEL. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 13 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 14 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to make a real audio measurement

1. Go to the footer group ANALYZERS.
2. Open NORCY.
3. Follow the help of the Audio Analyzer there.

**Result:** You use an analyzer that measures.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but an audio analyzer is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| You turn LEVEL, but you hear no tone. | The page only reads the instrument. | Set the generator at the instrument, or use the NORCY bucket in ANALYZERS. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH NETWORK ANALYZER

#### What it is for

This bucket shows a network analyzer of your bench. It measures filters, cables and antennas. It has nothing to do with a computer network.

#### How it works

With no instrument, this face is only a drawing of a front panel. When the lab host finds a network analyzer, the bucket shows its START and STOP frequency and its selected parameter. It draws the trace of that parameter, scaled to fit.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Screen** | Shows NOT CONNECTED over an empty grid of 10 by 10, with the words S11 and S21. |
| 2 | **SWEEP** | START and STOP: the frequency range. |
| 3 | **POWER** | LEVEL: the power of the test signal. |
| 4 | **PARAMETER** | S11 and S22 are what the object sends back. S21 and S12 are what goes through it. |
| 5 | **TRACE** | LOG MAG, PHASE, SWR (standing wave ratio), SMITH or DELAY. |
| 6 | **STANDARD** | OPEN, SHORT, LOAD or THRU: the parts for the calibration. |
| 7 | **TEST** | PORT 1 and PORT 2. Drawings. |
| 8 | **READ ALL** | When the lab host lists an instrument of this kind. Asks all instruments of this kind every question, also those that change what the instrument does. Without it, the timer asks every 30 s only the questions that change nothing. |
| 9 | **Instrument name** | When the lab host lists an instrument of this kind. Opens the bucket of that instrument. |
| 10 | **Identity line** | When the lab host lists an instrument of this kind. Shows the maker, the serial number and the firmware that the instrument answered. |
| 11 | **Main values** | When the lab host lists an instrument of this kind. Show what the instrument answered: START, STOP, PARAMETER and SWEEP TIME. EARLIER READING marks a value that is not new. READ ON A PRESS and HELD FROM THE LAST PRESS mark a value that only READ ALL asks. |
| 12 | **Picture** | When the lab host lists an instrument of this kind. Draws the trace of the selected parameter, scaled to fit. The line below it gives the parameter, the frequencies, the top and the scale. |
| 13 | **Panel copy** | When the lab host lists an instrument of this kind. Shows the keys and knobs as the instrument says they are set. It is a display: it sets nothing. |
| 14 | **Progress line** | When the lab host lists an instrument of this kind. Shows NOT READ YET, READING with a count, the number of values, or how long ago the reading was. |

#### How to make sure of the range before a filter test

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push SCAN and wait until the instrument has a green lamp.
3. Open NETWORK ANALYZER and push READ ALL.
4. Read START and STOP.
5. Compare them with the range of the filter.

**Result:** You know that the curve on the instrument has the full range of the filter.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The screen shows NOT CONNECTED, but a network analyzer is on the bench. | The lab host does not run, or it has not found the instrument. | Open LAB MANAGER in the footer group LAB TEST BENCH and push SCAN. |
| You turn a knob here, but the instrument does not change. | The XTM only reads instruments. It never sets them. | Set the instrument at its own front panel, then push READ ALL. |
| The card shows UPDATE THE HOST FOR THE TIMED REFRESH. | The lab host on this computer is older than this page. | Install the lab host again as its README says. Until then, push READ ALL for each reading. |

### BENCH LAB MANAGER

#### What it is for

LAB MANAGER finds the instruments of your test bench and lists them. Start here: each instrument that it finds gets its own bucket.

#### How it works

A small program, the lab host, runs on this computer and speaks with the instruments. It searches the local network, a GPIB gateway and USB. GPIB (General Purpose Interface Bus) is the bus of older instruments. The page asks the host every 3 s. The host only asks questions, so no setting of an instrument changes. The page needs no Audio Tap.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Host line** | Shows LOOKING FOR THE LAB HOST, LAB HOST with the state of Docker, or NO LAB HOST ON THIS COMPUTER. |
| 2 | **DOWNLOAD THE INSTALLER, INSTALL and UPDATE** | Open the pages of the lab host: the program, how to install it and how to update it. |
| 3 | **Instrument list** | Shows each instrument. A green lamp is found, yellow was absent at one scan, and red for longer. A click on the name opens its bucket. |
| 4 | **FORGET** | On the line of an instrument that you added. Removes an address that you added. |
| 5 | **SCAN** | Searches the network, the GPIB gateway and USB. The first visit scans by itself. |
| 6 | **Address** | Takes the address of an instrument that SCAN does not find, such as 10.0.0.5:5025 or gpib:0:22. |
| 7 | **ADD** | Adds the instrument at this address. |
| 8 | **Message line** | Shows NOT DONE with the reason when an action fails. |
| 9 | **USB list** | Shows what is connected to USB. |
| 10 | **ETHERNET list** | Shows the network ports of the computer. |
| 11 | **STACKS** | Shows groups of containers. ▶ starts one and ■ stops it. HELD gives the reason why it cannot start. The list is empty with the usual lab host. |
| 12 | **GPIB list** | Shows the GPIB boards of the computer. |
| 13 | **GET THE DRIVER and UPDATE THE DRIVER** | Open the instructions for the GPIB driver. |

#### How to install the lab host

1. Open LAB MANAGER in the footer group LAB TEST BENCH.
2. Push INSTALL and read the page.
3. Do the steps in a terminal.
4. Wait until the host line shows LAB HOST.

**Result:** The page scans by itself and lists the instruments.

#### How to add an instrument that SCAN does not find

1. Read the network address at the instrument.
2. Type it in the address field, with the port when it is not 5025.
3. Push ADD.

**Result:** The instrument is in the list. The line gives the reason when it does not answer.

#### How to ask an instrument a question

1. Click its name in the list.
2. Push \*IDN? on the QUERY module.
3. Type your own question, with ? at the end.
4. Push ASK.

**Result:** The answers are in the list under the field.

#### How to save all settings of an instrument

1. Click its name in the list.
2. Push GRAB EVERYTHING on the COMMANDS module.
3. Wait until the values are in the list.
4. Push SAVE.

**Result:** The browser downloads a CSV file with all values.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The host line shows NO LAB HOST ON THIS COMPUTER. | The lab host is not installed, or it does not run. | Push INSTALL and follow the steps. |
| An instrument has a red lamp. | It is off, or its cable is out. | Switch it on, then push SCAN. |
| A USB instrument shows an error about permission. | Your user cannot open its file. | Run the installer again: it adds the rule. Then connect the instrument again. |
| An instrument on GPIB is not found. | SCAN does not search a GPIB board in this computer. | Type gpib, the board and the address, such as gpib:0:22, and push ADD. |

#### Good to know

- The bucket of an instrument has the modules BENCH DEVICES, IDENTITY, CONNECTIONS, COMMANDS and QUERY.
- CONNECTIONS is a note of your cables. It switches nothing, and this browser keeps it.
<!-- /made:manual -->
