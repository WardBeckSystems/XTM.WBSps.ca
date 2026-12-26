# TRANSPORT STREAM — MOIP (M448)

[XTM#268](https://github.com/WardBeckSystems/XTM.WBSps.ca/issues/268). An MPEG transport stream over the network in,
every audio stream of it out as an MXL flow that the shuffler and the router take. The face is control only; the Audio
Tap receives and decodes (`Ward-Beck-Audio-Tap/apps/transport-stream-receiver`, its README has the API).

- **AUDIO · PID · LUFS**: eight streams at a time (MORE): the packet identifier, coding and language on red dot matrix,
  the meter (bar: sample peak; lone segment: true peak) and the short-term loudness. Click a row to leave it or take it;
  ALL takes every stream. The PROGRAMME ring picks one programme or all.
- **Lamps**: LOCK (stream and tables), ERROR (any TR 101 290 count or a lost datagram), PROTECT (a second path or FEC).
- **Screens** (the dot keyboard): PATH 1, PATH 2 (ST 2022-7), VIDEO OUT, BUFFER and OFFSET. The SDP box takes both
  addresses from a session description.
- **Keys**: RECEIVE, RTP, FEC (ST 2022-1), RESET.

Not tried against a hardware encoder. Scrambled streams are counted, not read. No picture is decoded.
