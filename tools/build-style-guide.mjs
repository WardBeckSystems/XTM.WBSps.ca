#!/usr/bin/env node
// Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca).
/**
 * build-style-guide.mjs: writes docs/style-guide/index.html, the style guide of the Settings page, of every knob and of the overlay looks.
 *
 * Purpose: one page that shows how the Settings page and the knobs look and behave.
 * Function: the written rules are here; the pictures and the knob list come from tools/knob-style-guide.mjs.
 * Reads:    docs/style-guide/knobs.json, knobs/*.webp, settings/*.webp
 * Writes:   docs/style-guide/index.html
 * Status:   active
 * Rerun:    safe
 * Needs:    Node 22+
 * Usage:    node tools/build-style-guide.mjs
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLDER = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'docs', 'style-guide');
const { looks, knobs } = JSON.parse(readFileSync(join(FOLDER, 'knobs.json'), 'utf-8'));
const escape = (text) => String(text).replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);

/** The names of the knobs that one module family draws itself, by a class in their kind. */
const OWN_NAMES = {
  'am-knob': 'A566 strip knob', 'bw-knob': 'Browser receiver level', 'cin-knob': 'Cinema processor knob', 'sk-knob': 'SKOTEL knob', 'mc-knob': 'McCurdy rotor',
  'sd-knob': 'Stream Deck knob', 'xv-knob': 'Video CCU (camera control unit) knob', 'xe-knob': 'Video encoder knob', 'gw-knob': 'Video gateway knob', 'gfx-knob': 'Graphics knob',
  'lx-kelvin': 'Lighting colour temperature knob', 'ptz-knob': 'PTZ (pan, tilt, zoom) knob', 'xr-knob': 'Replay knob', 'ts-knob': 'Test signal knob', 'vm-knob': 'Video mixer knob',
  'mtx-knob': 'Matrix cross point knob', 'mf-knobs3': 'Fader strip PAN / PUSH / PICK', 'mf-auxknob': 'Auxiliary send knob', 'wr-elma': 'Elma strip knob', 'ir-on-ring': 'Concentric inner knob', 'ir-pknob': 'Panel knob',
};
/** Gives a readable name from the classes and cap colour of a knob. */
function nameOf(kind) {
  const own = Object.keys(OWN_NAMES).find((className) => new RegExp(`(^|[ .|])${className}([ .|-]|$)`).test(kind));
  const cap = kind.match(/ir-ptr-([a-z]+)/)?.[1];
  const parts = [OWN_NAMES[own] ?? 'Knob'];
  if (/ir-elma-wing/.test(kind)) parts.push('double wing');
  else if (/ir-wing/.test(kind)) parts.push('winged ring');
  if (/ir-flutes/.test(kind)) parts.push('two flutes');
  if (/ir-barrel/.test(kind)) parts.push('barrel');
  if (cap) parts.push(`${cap} cap`);
  return parts.join(', ');
}

const picture = (path, alternative) => (existsSync(join(FOLDER, path)) ? `<img loading="lazy" src="${path}" alt="${escape(alternative)}">` : '<span class="none">–</span>');

const catalogue = knobs.map((knob) => {
  const name = nameOf(knob.kind);
  return `<article class="knob" id="knob-${knob.number}">
  <h3>${knob.number}. ${escape(name)}</h3>
  <p>${knob.count} on screen · modules ${escape(knob.models.slice(0, 8).join(', ') || '–')} · views ${knob.views.slice(0, 6).map((view) => `<code>#${escape(view)}</code>`).join(' ')}</p>
  <div class="looks">${looks.map((look) => `<figure>${picture(`knobs/${knob.number}-${look}.webp`, `${name}, ${look}`)}<figcaption>${look}</figcaption></figure>`).join('')}</div>
  <details><summary>Classes</summary><code>${escape(knob.kind)}</code></details>
</article>`;
}).join('\n');

const table = (head, rows) => `<div class="scroll"><table><tr>${head.map((cell) => `<th>${cell}</th>`).join('')}</tr>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</table></div>`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>XTM style guide: Settings and knobs</title>
<style>
  body { margin: 0; background: #16181b; color: #e6eaee; font: 15px/1.5 'Helvetica Neue', Helvetica, Arial, sans-serif; }
  main { max-width: 1100px; margin: 0 auto; padding: 24px 16px 80px; }
  h1 { font-size: 30px; margin: 0; } h2 { margin-top: 48px; border-bottom: 2px solid #f4902c; padding-bottom: 4px; } h3 { margin: 28px 0 4px; }
  a { color: #ffb066; } code { font: 12px ui-monospace, monospace; color: #86efac; overflow-wrap: anywhere; }
  table { border-collapse: collapse; width: 100%; } th, td { border: 1px solid #333941; padding: 6px 8px; text-align: left; vertical-align: top; } th { background: #23272c; }
  .scroll { overflow-x: auto; }
  .looks { display: flex; flex-wrap: wrap; gap: 8px; } figure { margin: 0; text-align: center; font-size: 11px; color: #a8b3c4; }
  .looks img { max-width: 110px; max-height: 110px; display: block; margin: 0 auto 2px; border-radius: 4px; }
  .none { display: block; width: 90px; height: 60px; line-height: 60px; background: #23272c; border-radius: 4px; }
  .pages figure { margin: 16px 0; } .pages img { width: 100%; border-radius: 4px; }
  .knob p { margin: 0 0 8px; color: #a8b3c4; font-size: 13px; }
</style></head><body><main>
<h1>XTM style guide: Settings and knobs</h1>
<p>Made by <code>tools/knob-style-guide.mjs</code> (pictures of the app itself, no Audio Tap) and <code>tools/build-style-guide.mjs</code> (this page). The other controls (keys, lamps, screens), each live in a theme you pick, are in the control library, <code>controls.html</code> (section 06 of <code>styleguide.html</code>).</p>
<p><a href="#settings">Settings page</a> · <a href="#controls">Controls</a> · <a href="#adding">Adding a setting</a> · <a href="#law">How knobs behave</a> · <a href="#rules">Which knob to use</a> · <a href="#overlays">Wireframe, blueprint, Generic Bland, Winamp</a> · <a href="#catalogue">All ${knobs.length} knobs</a> · <a href="#looks">The ${looks.length} looks</a></p>

<h2 id="settings">The Settings page</h2>
<ul>
  <li><b>Each setting is a module.</b> It has the face of a rack module: brand top left, screw, model number top right, the setting's name at the foot.</li>
  <li><b>Every module has a model number.</b> No face goes without one.</li>
  <li><b>Controls only.</b> Testimonials and reading matter stand in the GUIDES side bar.</li>
  <li><b>One rack, no empty space.</b> The tabs are CONSOLE and METERS. Settings that belong to one view live in that view.</li>
  <li><b>The old form control stays.</b> Each <code>select</code>, tick box and range keeps its id, storage and events, hidden behind the face (<code>.set-hidden</code>).</li>
  <li><b>The theme dresses the module.</b> <code>settings-modules.css</code> styles only the inside; colours come from the theme tokens (<code>--wbs-ink</code>).</li>
</ul>
<div class="pages">${['wbs-dark', 'wbs-ca'].map((look) => `<figure>${picture(`settings/${look}.webp`, `Settings, ${look}`)}<figcaption>${look}</figcaption></figure>`).join('')}</div>

<h2 id="controls">Controls on the Settings page</h2>
${table(['Kind of setting', 'Control', 'Size and colour', 'Behaviour'], [
  ['A choice', 'Red dot-matrix screen, two rows of 8, with BACK and NEXT', 'Keys 24 px high, gap 6 px', 'A click on the screen opens the whole list. Lists over 10 entries are a ring.'],
  ['On / off', 'One big latching key', '52 px high, 0.62 rem, green while lit', 'If it glows, it is on.'],
  ['A range', 'Knob with its two scale ends and a red value screen', 'Knob 104 × 104 px, screen 8 characters', 'The one drag law (below). It saves when let go.'],
  ['An action', 'Key, or a column of keys', '28 px high (52 px for big keys), 0.58 rem', 'Keeps its own link or button.'],
  ['Secondary link', 'Small engraved link', '800 weight, 0.5 rem, underlined', '–'],
  ['Note or warning', 'Small type on the face', '0.55 rem; warning #facc15', 'At most 9 em high.'],
  ['Tape style', 'Three keys, each with its sample', 'Full module width', 'One is lit.'],
  ['Meter settings', 'Live sample on top, selectors under it', 'Sample 120 px (bar 60 px), 2 or 3 columns', 'The module is 2 or 3 units wide.'],
  ['Not usable now', 'Dimmed', 'Opacity 0.4', 'Stays in place.'],
])}
<p>Spacing: the body starts 22 px under the top, with 10 px between controls.</p>

<h2 id="adding">Adding a setting</h2>
<ol>
  <li>Add the form control to a <code>.drawer-card</code> in <code>index.html</code>. It is the source of truth.</li>
  <li>In <code>src/app/settings-modules.ts</code>, define the module: <code>no</code> (model number), <code>name</code>, <code>foot</code>, <code>find</code> (search words), <code>units</code> (width), <code>page</code> (CONSOLE or METERS) and <code>fill</code>.</li>
  <li>Give a choice its two screen rows in <code>ROWS</code> when its words do not pack into 2 × 8.</li>
  <li>Check it in several looks, with the keyboard only, and with no Audio Tap.</li>
</ol>

<h2 id="law">How knobs behave</h2>
<p>One law for every knob (<code>src/modules/knob-drag.ts</code>).</p>
${table(['Action', 'Result'], [
  ['Drag up / down', 'Up turns clockwise. Sideways movement is ignored.'],
  ['Full sweep', '200 px; a multi-turn pot is that many times longer.'],
  ['Stepped knob', 'One step for each 24 px.'],
  ['Shift, Control, or a second finger resting', 'Four times finer.'],
  ['Press without moving 4 px', 'Nothing changes. Nothing jumps to the finger.'],
  ['Wheel notch', '1 % of the range, or one step.'],
  ['Arrow keys', 'One step.'],
  ['Double click, double tap, or Control + click', 'Back to unity.'],
])}
<p>A knob has <code>role="slider"</code>, a label, minimum, maximum and present value, and can take the focus.</p>

<h2 id="rules">Which knob to use</h2>
${table(['For', 'Use'], [
  ['Gain, level, volume, pan, balance (anything up and down)', 'Elma with the double wing (<code>elmaWings</code>).'],
  ['Every other plain knob', 'Barrel Elma, cap coloured by function.'],
  ['M401, M402, M404, M406 faces', 'Their own knobs.'],
  ['Two controls in one place', 'Concentric pair: winged outer ring, small inner knob (<code>wing</code>, <code>onRing</code>).'],
  ['A maker-homage face', 'The face draws its own body (<code>body</code>); ticks and legends stay the panel\'s.'],
  ['McCurdy looks', 'Knurled for a black cap, fluted for any other (<code>mcCurdyStyle</code>).'],
  ['A new panel knob', '<code>{ kind: \'knob\', key, label, at, d, min, max, step, unit, scale }</code>; do not draw a new one.'],
])}
<p>Caps: green, yellow, amber, orange, red, black, white, blue.</p>

<h2 id="overlays">Wireframe, blueprint, Generic Bland and Winamp: how they work</h2>
<p>All four are <b>overlay looks</b>. Each loads a base look and one more file on top of it (<code>xtmThemeCss</code> in <code>index.html</code>). The page is not redrawn differently: the overlay restyles the same elements, so an element is ready only if the overlay can find it and repaint it.</p>
${table(['Look', 'Base', 'File', 'Body class', 'What it does'], [
  ['Wireframe', 'Ward-Beck.ca', '<code>css/themes/wireframe.css</code>', '<code>theme-wireframe</code>', 'White lines on black. No gradients, shadows, filters or logos.'],
  ['Blueprint', 'Ward-Beck.com', '<code>css/themes/blueprint.css</code>', '<code>theme-blueprint</code>', 'White lines on one blue, with a drawn grid.'],
  ['Generic Bland', 'Ward-Beck.com', '<code>css/themes/autocad.css</code>', '<code>theme-autocad</code>', 'Flat: one colour for each part.'],
  ['Winamp', 'Ward-Beck.com', '<code>css/themes/winamp.css</code>', '<code>theme-winamp</code>', 'Bevelled metal and an LCD. Three skins: classic, amber, ice.'],
])}

<h3 id="bland">Generic Bland: flat</h3>
<p><code>autocad</code> is flat: every control and meter is one colour for each part, with a hairline where a part needs an edge.</p>
${table(['Removed', 'How'], [
  ['Shadows, glows, backdrop blur', '<code>css/themes/autocad.css</code>'],
  ['Filters and CSS gradients', '<code>css/themes/autocad.css</code>, with two ids of weight so a module sheet cannot paint over it.'],
  ['SVG gradients (dials, caps, meter faces)', '<code>src/app/flat-look.ts</code>: each takes its middle colour; one that fades to nothing (a reflection) goes.'],
  ['Canvas glow', '<code>src/app/flat-look.ts</code>: the shadow blur stays 0.'],
  ['Glass, sheen, bloom, gloss, shade parts', 'Not shown.'],
])}
<p><b>Stays:</b> colour that carries meaning (lit keys, the VU red zone, the green FULL wedge), tape colours, the maker marks and group shapes in the footer.</p>
<p><b>A new control</b> needs no rule of its own. Name a shading part with <code>shadow</code>, <code>-shade</code>, <code>gloss</code> or <code>highlight</code> and the look drops it. Do not carry lettering in a picture that is shaded: it goes with the shade.</p>
<div class="pages"><figure>${picture('settings/autocad.webp', 'Settings, Generic Bland')}<figcaption>Generic Bland</figcaption></figure></div>

<h3>Wireframe and blueprint</h3>
${table(['What', 'Wireframe', 'Blueprint'], [
  ['HTML elements', 'Background images and colours, shadows and filters are removed.', 'Background images, shadows and filters are removed.'],
  ['Module and key boxes (<code>.wbs-mod</code>, <code>.wbs-key</code>, <code>.meter-unit</code> …)', 'Black, with a white edge.', 'Blue, with a white edge.'],
  ['SVG shapes', 'Every stroke is white. A plain fill is black. A gradient fill is none.', 'Every stroke is white. A plain fill is blue. A gradient fill is none.'],
  ['SVG text', 'White, no stroke.', 'White, no stroke.'],
  ['Selected key', 'White, with black words.', 'White, with blue words.'],
  ['Lamps and segments', 'Only the lit ones are drawn.', 'Only the lit dots of a dot matrix are drawn. Other segments are not handled.'],
  ['Canvas and pictures', 'No filter: they draw as they are.', 'Grey, high contrast, screened onto the blue. The loudness chart is excepted.'],
  ['Colour that stays', 'Red needles and VU zone, yellow PPM zone.', 'None.'],
  ['Wins over module sheets', '<code>:not(#wf):not(#wf)</code> on each selector (two ids of weight).', 'No added weight: a module rule with an id and <code>!important</code> beats it.'],
])}

<h3>Winamp</h3>
<ul>
  <li><b>Skin.</b> <code>html[data-winamp-skin]</code> sets the colours: no value is classic, then <code>amber</code> and <code>ice</code>. The choice is kept in <code>xtm.winamp.skin</code>.</li>
  <li><b>Colours are variables</b> on the body: <code>--wa-metal</code>, <code>--wa-metal-hi</code>, <code>--wa-metal-lo</code>, <code>--wa-lcd</code>, <code>--wa-lcd-bg</code>, <code>--wa-ink</code>, <code>--wa-key-top</code>, <code>--wa-key-bottom</code>.</li>
  <li><b>Found by class.</b> Faces: <code>.wbs-mod</code>, <code>.meter-unit</code>, <code>.routing-unit</code>. Title bar: <code>.wbs-mod-top</code>. Keys: <code>.wbs-key</code>, <code>.ctrl-btn</code>, <code>.ctrl-select</code>. Groups: <code>.wbs-mod-grp</code>.</li>
  <li><b>Readouts by name.</b> A class that <i>contains</i> <code>dot</code>, <code>led</code>, <code>screen</code>, <code>readout</code>, <code>lcd</code> or <code>display</code> takes the LCD colour. Do not put those letters in the class of anything else (<code>filled</code> contains <code>led</code>).</li>
  <li><b>Drawings are tinted.</b> Every <code>canvas</code>, <code>img</code> and <code>svg</code> goes grey, then takes the skin's one hue. A colour that carries meaning is lost.</li>
  <li><b>No Winamp artwork</b>: plain CSS only.</li>
</ul>

<h3>Make an element ready</h3>
<ol>
  <li>Use the shared classes (<code>.wbs-mod</code>, <code>.wbs-mod-top</code>, <code>.wbs-mod-grp</code>, <code>.wbs-key</code>, <code>.wbs-screw</code>). An element with its own class needs its own rule in each overlay.</li>
  <li>Draw in SVG or CSS, with strokes and plain fills. A shape that is only paint (a gradient) disappears in the line looks: give it an outline.</li>
  <li><b>An unpainted SVG shape must say <code>fill="none"</code></b>. <code>fill="transparent"</code>, a glass pane or a hit area is painted solid and covers what is under it. Keep hit areas under the controls, and give them a class that the overlay sets to transparent.</li>
  <li>Name reflections <code>glare</code> or <code>sheen</code> in their gradient id: the line looks then drop them.</li>
  <li>Mark lamps and segments so that "lit" can be told: <code>[data-seg]</code> with <code>.on</code>, <code>.dm-lit</code>, <code>aria-pressed</code>. Show the state by shape or fill, not by colour alone.</li>
  <li>A drawing copied with <code>&lt;use&gt;</code> takes CSS variables, not selectors: colour it through variables such as <code>--vu-ink</code>.</li>
  <li>In canvas code, choose colours through <code>wireframeInk()</code> or a palette for the look. CSS cannot reach inside a canvas.</li>
  <li>A look never moves a control: change paint, not size or lettering width.</li>
  <li>Test in wireframe, blueprint and all three Winamp skins. In wireframe, click each control as well as looking at it.</li>
</ol>
<div class="pages">${['wireframe', 'blueprint', 'winamp', 'winamp-amber', 'winamp-ice'].map((look) => `<figure>${picture(`settings/${look}.webp`, `Settings, ${look}`)}<figcaption>${look}</figcaption></figure>`).join('')}</div>

<h2 id="catalogue">All ${knobs.length} knobs, in every look</h2>
<p>A dash means that the view or the knob is not there in that look.</p>
${catalogue}

<h2 id="looks">The Settings page in every look</h2>
<div class="pages">${looks.map((look) => `<figure>${picture(`settings/${look}.webp`, `Settings, ${look}`)}<figcaption>${look}</figcaption></figure>`).join('')}</div>
</main></body></html>
`;
writeFileSync(join(FOLDER, 'index.html'), html);
console.log(`${knobs.length} knobs, ${looks.length} looks -> docs/style-guide/index.html`);
