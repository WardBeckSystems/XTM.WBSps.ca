# Microphones

The microphone catalogue and drawings of the M470R microphone panel.

| File | What it is |
|---|---|
| `drawings.json` | The rules that give a record its body drawing and polar patterns (its `syntax` part explains them). |
| `body/*.svg` | One side view for each body shape: `viewBox="0 0 100 200"`, `data-body`, `data-capsule="x y"` (the diaphragm), `data-axis` (degrees, 0 up, clockwise). |
| `pattern/*.svg` | One drawing for each polar pattern: `viewBox="-100 -100 200 200"`, centre = diaphragm, on-axis up, 0 decibels at radius 80, `data-pattern`. Classes `ref` and `axis` are the guides. |
| `render.ts` | Puts patterns on a body, and applies the rules of `drawings.json`. |

The catalogue records are not in this public repository: they are in the private tools repository (`microphones/microphones.json`).
`public/microphones.json` (maker, model, type and drawing of each microphone) is committed, so a build does not need them.
