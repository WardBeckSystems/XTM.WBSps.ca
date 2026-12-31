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

## M449 output ([XTM#275](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/275))

Console flows out as one programme of an MPEG transport stream over UDP or RTP, unicast or multicast
(`Ward-Beck-Audio-Tap/apps/transport-stream-sender`, its README has the API).

- **Rows**: six streams, each with its packet identifier, flow (NONE takes it out), coding (MPEG Layer II, AAC, AC-3,
  302M), language and a meter before the coder.
- **Lamps**: ON AIR, LATE (a unit that missed its time), VIDEO (datagrams from the outside encoder).
- **PROGRAMME** ring; screens ADDRESS, VIDEO IN, DELAY, RATE; keys SEND, RTP, FEC; the SDP to give the receiver.

Not tried with a hardware decoder. More than six streams, gain and channel choice are set over the API.
