# Test: TRANSPORT STREAM (M448)

## Automatic

- XTM: `node tools/module-test.mjs TransportStream --no-api --golden`
- Audio Tap: `cargo test -p wbs-transport-stream -p wbs-transport-stream-receiver -- --include-ignored` (needs `ffmpeg`)

## By hand (with a real encoder; not done yet)

1. Type the encoder's address on PATH 1 (or paste its SDP and TAKE), push RECEIVE: LOCK lights.
2. The rows list the audio streams; the meters move; pick one in the shuffler and listen.
3. With two paths, pull one cable: the sound goes on, PATH MISS counts, LOST stays 0.
4. With FEC, add loss on the path: RECOVERED counts, LOST stays 0.
5. Check the lip-sync against the picture from VIDEO OUT and set OFFSET.
6. Compare the counters with an analyser on the same stream.

## M449 output

- Audio Tap: `cargo test -p wbs-transport-stream-sender -- --include-ignored` (needs `ffmpeg`)
- By hand (not done on hardware): pick a flow in a row, type the decoder's address, push SEND: ON AIR lights and the
  decoder plays every PID; check lip-sync with VIDEO IN fed by an outside encoder.
