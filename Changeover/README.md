# M445 A/V Automatic Changeover

FILTERS, CHANGEOVER. PRIMARY and SECONDARY, each with an audio, a video and an ancillary data flow, probed all the
time; one of them on air. The Ward-Beck Audio Tap runs it (`apps/changeover`), with no page open.

- **Conditions**, each with ON, HOLD, a limit where it has one, and a place in the priority list: LOST stream,
  SILENCE, FROZEN samples (one held value), LOW LEVEL (off at the start), CLIPPING, PHASE inversion; then of the
  pictures: VIDEO LOST (the flow stops or cannot be read), BLACK (mean luma under the limit, v210 flows), VIDEO
  FROZEN (the same picture grain after grain; switch it off for still pictures), ANCILLARY LOST (off at the start).
  The Tap reads the video and ancillary data flows of both inputs itself, ten times a second, through the MXL
  (Media eXchange Layer) SDK (Software Development Kit); without libmxl they are not probed and the face says so.
- **AUTO** takes the better source. A push of PRIMARY or SECONDARY takes it and turns AUTO off.
- **RETURN**: AUTOMATIC (after the RETURN HOLD), MANUAL (PRIMARY winks when it is ready; a failure of SECONDARY still
  takes a better PRIMARY), or NONE (after the changeover nothing is taken by itself).
- **TRANSITION**: CUT (a 5 milliseconds ramp), FADE out then in, or CROSS-FADE.
- **Output**: the audio flow `wbs-changeover-out`. Video and ancillary data of the source on air go to the FOLLOW TO
  receivers through the VIDEO ROUTER (NMOS IS-05 with the MXL transport).
- **Tallies** (IS-07) under `changeover/`: primary, secondary, automatic, return_ready, alarm, and one for each
  condition of each input. LOGIC and IS-12 have the same as parameters.

Not tested on real hardware or real pictures: judged grains, a small flow written through libmxl, and a stand-in
IS-05 video and data receiver.

The model number M445 is a free number of the catalogue.
