# Norcy-Analyzer

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

### M439 Audio Analyzer

#### What it is for

The M439 measures audio: level, frequency, distortion and noise. It also has a tone source and a recorder that draws a curve. Use it to test a cable, a processor or a whole chain.

#### How it works

The analyzer works in your browser and makes no flow of its own. The source makes a sine from 10 Hz up to 45 % of the sample rate. The input measures that source, or the flow that the XTM meters show. You type values as on a calculator: first a field key, then digits, then a unit. The readouts show dashes until you push a key, because a browser permits sound only after a push. A level of +4 dBu is −18 dBFS.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **ANALYZER readout** | Shows the measured value, with the unit lamps beside it. |
| 2 | **SOURCE readout** | Shows the source field that is selected. KYBD lights while you type. |
| 3 | **STEP readout** | Shows the step of the selected field. |
| 4 | **FREQ (analyzer)** | Measures the frequency of the input. |
| 5 | **LEVEL (analyzer)** | Measures the level, in volts or dBu. It is lit at the start. |
| 6 | **DIST** | Measures THD+N (total harmonic distortion and noise), in % or dB. |
| 7 | **SINAD** | Measures the signal to noise and distortion, in dB. |
| 8 | **S/N** | Measures the signal to noise, in dB. |
| 9 | **RATIO** | Takes the level now as 0 dB. The readout then shows the difference. |
| 10 | **HP and BP** | HP removes hum with a 400 Hz high pass. BP keeps 22 Hz to 22 kHz. |
| 11 | **LP 30, 80 and 220** | Keep what is below 30, 80 or 220 kHz. They are grey at a sample rate that is too low for them, such as 48 kHz. |
| 12 | **DC** | Lit, the meter also measures the constant part of the signal. |
| 13 | **FLOAT** | Lit, the input measures left minus right. |
| 14 | **INPUT LOW** | Selects the channel: LEFT or RIGHT. |
| 15 | **INPUT HIGH** | Selects what is measured: the SOURCE itself, or the METERS flow of the XTM. It starts at SOURCE. |
| 16 | **Digits, point and minus** | Type a value. KYBD lights. |
| 17 | **V, mV, kHz, Hz, % and dB** | End the value with a unit. After a measurement key, they select the unit of the readout. |
| 18 | **CLR** | Removes what you typed. |
| 19 | **ENTER** | Ends the value in the unit of the field. |
| 20 | **FREQ (source)** | Selects the frequency of the tone. It starts at 1000 Hz. |
| 21 | **FREQ STEP** | Selects the step of ↑ and ↓ for the frequency. It starts at 100 Hz. |
| 22 | **LEVEL (source)** | Selects the level of the tone. It starts at +4 dBu and shows in volts. |
| 23 | **LEVEL STEP** | Selects the step for the level. It starts at 1 dB. |
| 24 | **SPCL** | Special functions. 0 ENTER switches the source off, 1 ENTER switches it on, and 2 ENTER clears the recorder. |
| 25 | **SWEEP** | Moves the source from START to STOP in steps, ten for each decade. The recorder draws the measurement. |
| 26 | **START and STOP** | Set the first and the last frequency of the sweep: 20 Hz and 20 kHz at the start. |
| 27 | **LOW and HIGH** | Set the bottom and the top of the curve: −100 and 10 dB at the start. |
| 28 | **OUTPUT LOW** | Selects the channels of the source: BOTH, LEFT or RIGHT. |
| 29 | **OUTPUT HIGH** | Sends the source to the loudspeakers of this browser, or not. It starts at OFF. A lamp shows SPEAKERS. |
| 30 | **↑ and ↓** | Move the field on the SOURCE readout by one step. |
| 31 | **LINE** | Switches the analyzer off or on. It is on when you open the page. |
| 32 | **X-Y RECORDER** | Draws the curve of the sweep. |

#### How to make a tone of 400 Hz

1. Go to the footer group ANALYZERS and open NORCY.
2. Push FREQ under SOURCE.
3. Type 400.
4. Push Hz.

**Result:** The SOURCE readout shows 400 Hz. The tone goes to the input, not to the loudspeakers.

#### How to measure the distortion of a flow

1. Send a clean 1 kHz tone through the processor that you test.
2. Put its output on the XTM meters.
3. Push INPUT HIGH until it shows METERS.
4. Push DIST.
5. Push % or dB for the unit.

**Result:** The ANALYZER readout shows the distortion and the noise together.

#### How to draw a frequency response

1. Push LEVEL under ANALYZER.
2. Push START and type the first frequency, then STOP and the last one.
3. Push SPCL, 2, then ENTER for a clean sheet.
4. Push SWEEP.

**Result:** The recorder draws the level at each step. The source then goes back to its frequency.

#### How to compare a level with a reference

1. Push LEVEL under ANALYZER at the reference point.
2. Push RATIO.
3. Change to the point that you test.

**Result:** The readout shows the difference in dB.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The readouts show dashes. | No key was pushed since you opened the page, or LINE is off. | Push LEVEL. When the dashes stay, push LINE one time. |
| You hear no tone. | OUTPUT HIGH is OFF at the start. | Turn the loudspeakers down, then push OUTPUT HIGH. |
| METERS shows no level. | The XTM meters have no flow. | Pick a source on the XTM meters first. |
| LP 30, 80 and 220 do not work. | The sample rate of the browser is too low for them. | Use BP instead. |
<!-- /made:manual -->
