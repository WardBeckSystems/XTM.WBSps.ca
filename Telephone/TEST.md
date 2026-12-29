# Test: TELEPHONE (M447)

## Automatic

- XTM: `node tools/module-test.mjs Telephone --golden`
- Audio Tap: `cargo test -p wbs-phone`, and against the test exchange `bash apps/telephone/test-exchange.sh`

## By hand (with a real exchange)

1. Fill ACCOUNT on line 1, push SAVE: the screen says READY.
2. Call the line from a telephone: the lamp winks. Push ANSWER, then ON AIR: the CALLER meter moves.
3. Pick a send flow: the caller hears it, and does not hear themselves.
4. Dial out; push DIAL again with keys in NUMBER: the far end hears the tones.
5. Stop the exchange and start it again: the line says READY again within two minutes.
6. Call the busy line from a second telephone: the second screen says +1 WAIT; DROP, and that caller rings.
7. STORE, A; change the name and a send; A brings them back.
8. With speakers and an open microphone, try ECHO in and out and listen at the far end.
