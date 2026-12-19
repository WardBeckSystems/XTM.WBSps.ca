<!-- Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). -->
# LIGHTING: the lines for the shared files

Written: `MXL-Video/LIGHTING/web/{index.ts, lighting.css}`, `module.json`, `README.md`; the Tap's
`apps/x-lighting` (plugin `lighting`, `/api/lighting`) and `utils/sacn`.

## 1. The Tap

The same three blocks as `Meter-sACN/INTEGRATION.md` § 1 (root `Cargo.toml` workspace deps `wbs-sacn`,
`wbs-x-lighting`; `host/Cargo.toml` `wbs-x-lighting.workspace = true`; `host/racks.toml`
`lighting = ["wbs-x-lighting"]`). The LIGHTING plugin needs nothing else.

## 2. The XTM: the bucket key

The MXL VIDEO set (#185) loads its buckets from `MXL-Video/<NAME>/web/index.ts` (`bucket`, `mount`). If the set's
loader lists them by hand, add:

```ts
import * as lighting from '../../MXL-Video/LIGHTING/web';
// … in the list of the set's buckets:
lighting,
```

The bucket's key shows only in the MXL look (and through Like.audio), as the set's loader does for every bucket. If
the set has no loader yet, the usual stage + footer key (as TIMER's in index.html):

```html
      <!-- LIGHTING (MXL-Video/LIGHTING): the studio rig by scene and cue, over sACN -->
      <div class="meter-unit routing-unit" id="lightingStage" style="display: none;"></div>
```

```html
          <button type="button" class="footer-view-btn" id="btnViewLighting" data-view="lighting" role="menuitemradio" aria-checked="false" title="LIGHTING: the studio rig by scene and cue, sent as sACN (X780 LIGHT SCENES, X781 LIGHT CHANNELS, X782 sACN OUT)">LIGHTING</button>
```

and in the view switcher, on first show: `import('../../MXL-Video/LIGHTING/web').then((m) => m.mount(document.getElementById('lightingStage')!))`.
In `css/themes/mxl.css` nothing is needed (the faces use theme tokens only).

## 3. Model numbers

X780 LIGHT SCENES, X781 LIGHT CHANNELS, X782 sACN OUT (reserved for this bucket). Add them to the model list
(`module_names.tsv` / the catalogue) with this folder's `module.json`.

## 4. Type check

Outside `include: ["src"]`; clean with the scratch tsconfig that adds `MXL-Video/LIGHTING/web/**/*.ts`.
