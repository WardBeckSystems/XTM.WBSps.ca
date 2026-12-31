# TRANSPORT STREAM — MOIP (M448 input, M449 output)

[XTM#268](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/268). An MPEG transport stream over the network in,
every audio stream of it out as an MXL flow that the shuffler and the router take. The face is control only; the Audio
Tap receives and decodes (`Ward-Beck-Audio-Tap/apps/transport-stream-receiver`, its README has the API).

- **AUDIO · PID · LUFS**: eight streams at a time (MORE): the packet identifier, coding and language on red dot matrix,
  the meter (bar: sample peak; lone segment: true peak) and the short-term loudness. Click a row to leave it or take it;
  ALL takes every stream. The PROGRAMME ring picks one programme or all.
- **Lamps**: LOCK (stream and tables), ERROR (any TR 101 290 count or a lost datagram), PROTECT (a second path or FEC).
- **Screens** (the dot keyboard): PATH 1, PATH 2 (ST 2022-7), VIDEO OUT, BUFFER and OFFSET. The SDP box takes both
  addresses from a session description.
- **LAST CUE**: the last SCTE 35 splice cue (red: damaged); rest the pointer on it for its times. The list is in the API.
- **Keys**: RECEIVE, RTP, FEC (ST 2022-1), RESET.

Not tried against a hardware encoder. Scrambled streams are counted, not read. No picture is decoded.

## Manual

<!-- made:manual -->
The same manual is in the console: put the pointer on the module and press **?**.

### M448 Transport Stream Input

#### What it is for

The M448 receives an MPEG transport stream from the network and gives its sound to the console. Use it for a contribution line, an encoder or a multiplex with many programmes.

#### How it works

A transport stream carries pictures, sound and data in one stream. Each part has a PID (packet identifier). The Audio Tap decodes each audio stream that you take, into its own flow wbs-transport-stream- with the PID at the end. It can take 32 streams. The picture is not decoded: it goes on as it is to VIDEO OUT. With PATH 2, the module can take the same stream over a second network and fill the gaps.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Stream rows** | Show the PID, the coding and the language of eight audio streams. A click takes the stream or leaves it. |
| 2 | **Row meters** | Show the level of each stream. The bar is the sample peak, and the single segment is the true peak. |
| 3 | **LUFS** | On a row that is taken. Shows the short-term loudness of the stream. |
| 4 | **MORE ▸** | Shows the next eight streams. |
| 5 | **ALL** | Takes every audio stream. |
| 6 | **PROGRAMME** | Selects one programme of the multiplex, or ALL PROGRAMMES. |
| 7 | **LOCK, ERROR and PROTECT** | LOCK lights green when the stream is good. ERROR lights red when a counter found a fault or a packet is lost. PROTECT lights green when the receiver runs with PATH 2 or FEC. |
| 8 | **State screen** | Shows OFF, NO STREAM, NO TABLES, LOCKED or NO TAP. |
| 9 | **PATH 1** | Sets the address and the port of the stream. |
| 10 | **PATH 2** | Sets the address of the same stream on the second network. |
| 11 | **VIDEO OUT** | Sets the address where the picture stream goes on. |
| 12 | **BUFFER** | Sets how much stream the module holds against network jitter: 10 to 5000 ms. It starts at 500 ms. |
| 13 | **OFFSET** | Sets the delay between the clock of the stream and the sound: 0 to 5000 ms. It starts at 500 ms. |
| 14 | **RECEIVE** | Starts or stops the receiver. |
| 15 | **RTP** | Tells that the packets have RTP (Real-time Transport Protocol). It starts on. PATH 2 and FEC need it. |
| 16 | **FEC** | Uses FEC (forward error correction) of SMPTE ST 2022-1 to repair lost packets. |
| 17 | **RESET** | Sets the counters and the meters to the start. |
| 18 | **Counters** | Count the faults since RESET, from SYNC LOSS to PATH 2 MISS. |
| 19 | **SDP text** | In SDP, which starts closed. Takes the SDP (Session Description Protocol) text that the sender gave you. |
| 20 | **TAKE** | In SDP, which starts closed. Reads the addresses from the SDP text. |

#### How to receive a transport stream

1. Go to the footer group MOIP and open TRANSPORT STREAM.
2. Click PATH 1 and type the address and the port.
3. Push RTP until it agrees with the sender.
4. Push RECEIVE and wait for LOCK.
5. Click the row of the sound that you want.

**Result:** The state screen shows LOCKED, and the meter of the row moves.

#### How to use the sound on a fader

1. Read the PID on the row.
2. Go to the fader and open its list.
3. Pick wbs-transport-stream- with that PID.

**Result:** The fader has the sound of the stream.

#### How to protect the stream with a second network

1. Click PATH 2 and type the second address.
2. Make sure that RTP is lit.
3. Push RESET.
4. Look at PROTECT and at the counters.

**Result:** PROTECT lights green. The PATH 1 MISS and PATH 2 MISS counters show what each network loses.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| The state screen shows NO STREAM. | No packet arrives at this address and port. | Compare the address with the sender. Then make sure that the network sends it to this computer. |
| The state screen shows NO TABLES. | Packets arrive, but not a transport stream, or RTP is wrong. | Push RTP one time and wait. Ask the sender for the format. |
| The sound stops for a moment after a change. | Each change of a setting starts the receiver again. | Do not change settings while the sound is on air. |
| LOCK is green, but a row has no sound. | The stream is encrypted. The module does not decrypt. | Ask the sender for a stream without encryption. |
| A screen shows NO TAP. | The Audio Tap does not run on this computer. It does all the work of this module. | Start the Ward-Beck Audio Tap. |

### M449 Transport Stream Output

#### What it is for

The M449 sends sound of the console as an MPEG transport stream on the network. Use it to feed a decoder, a multiplexer or a different site.

#### How it works

You put a flow in each row. The Audio Tap codes it and gives it a PID (packet identifier), from 257. It puts all rows in one programme and sends the stream to ADDRESS. A picture stream that arrives at VIDEO IN goes in the same programme. The delay lets sound and picture leave together. The face has six rows.

#### On the face

| No. | Control | What it does |
|---|---|---|
| 1 | **Flow** | Shows the PID and the flow of the row. A click picks the flow. |
| 2 | **Coding** | Selects MPEG L2, AAC, AC-3 or 302M. A new row has MPEG L2 at 192 kbit/s. |
| 3 | **Language** | Selects ENG, FRA, SPA, DEU, ITA, POR or UND. UND is not known. A new row has ENG. |
| 4 | **Row meters** | Show the level that each row sends. |
| 5 | **PROGRAMME** | Sets the number of the programme in the stream, from 1 to 16. It starts at 1. |
| 6 | **ON AIR, LATE and VIDEO** | ON AIR lights red while the stream goes out. LATE lights red when parts of the stream went out late or were dropped. VIDEO lights green when a picture arrives. |
| 7 | **State screen** | Shows the rate in MBIT/S, STARTING, OFF, NO TAP or a fault. |
| 8 | **ADDRESS** | Sets where the stream goes, with the port. |
| 9 | **VIDEO IN** | Sets the address where a picture stream arrives. |
| 10 | **DELAY** | Sets the time between the input and the output. It starts at 500 ms. |
| 11 | **RATE** | Sets the rate of the whole stream. 0 lets the module set it from the rows. |
| 12 | **SEND** | Starts or stops the stream. |
| 13 | **RTP** | Puts RTP (Real-time Transport Protocol) on the packets. It starts on. |
| 14 | **FEC** | Adds FEC (forward error correction) of SMPTE ST 2022-1 on the ports 2 and 4 above the port of the stream. |
| 15 | **SDP text** | In SDP, which starts closed. Shows the SDP (Session Description Protocol) text of this output. Copy it for the receiver. |

#### How to send the programme to a decoder

1. Click the first flow screen and pick the programme.
2. Pick the coding that the decoder knows.
3. Click ADDRESS and type the address and the port of the decoder.
4. Push SEND.

**Result:** ON AIR lights and the state screen shows the rate. The meter of the row moves.

#### How to send two languages in one programme

1. Pick the first flow in row 1, and its language.
2. Pick the second flow in row 2, and its language.
3. Look at the two meters.

**Result:** The decoder shows two sound streams with their languages.

#### How to tell the receiver how to take the stream

1. Open SDP.
2. Copy the text.
3. Send it to the engineer at the receiver.

**Result:** The receiver sets itself from the text.

#### If something is wrong

| What you see or hear | Why | What to do |
|---|---|---|
| ON AIR lights, but the decoder shows nothing. | The decoder uses a different address, or it does not know RTP or the coding. | Compare the SDP text with the decoder. Push RTP to switch it off for an old decoder. |
| ON AIR goes out when you empty a row. | It was the last row. A stream without rows stops. | Pick a flow, then push SEND. |
| A row sends silence. | Its flow went away. The row stays, so that the receiver does not lose the programme. | Start the source of the flow, or pick a different one. |
| LATE lights. | The computer does not code the rows in time. | Take a row out, or close other programs. |
| A screen shows NO TAP. | The Audio Tap does not run on this computer. It does all the work of this module. | Start the Ward-Beck Audio Tap. |
<!-- /made:manual -->

## M449 output ([XTM#275](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/275))

Console flows out as one programme of an MPEG transport stream over UDP or RTP, unicast or multicast
(`Ward-Beck-Audio-Tap/apps/transport-stream-sender`, its README has the API).

- **Rows**: six streams, each with its packet identifier, flow (NONE takes it out), coding (MPEG Layer II, AAC, AC-3,
  302M), language and a meter before the coder.
- **Lamps**: ON AIR, LATE (a unit that missed its time), VIDEO (datagrams from the outside encoder).
- **PROGRAMME** ring; screens ADDRESS, VIDEO IN, DELAY, RATE; keys SEND, RTP, FEC; the SDP to give the receiver.

Not tried with a hardware decoder. More than six streams, gain and channel choice are set over the API.
