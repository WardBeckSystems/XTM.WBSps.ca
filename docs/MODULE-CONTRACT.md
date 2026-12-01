# WBS module contract

Every XTM sub tab (Discovery, Routing, Receivers, Hardware, Ref Tones, Spitters, Arpeggio, Transmitters, Timing, …)
is a **bay of WBS modules and nothing else**. A view does not style itself: it writes this markup and
`css/components/wbs-modules.css` draws it. XTM views call the typed renderer `src/modules/wbs-module.ts`;
repos that cannot import it (Generators, WebRouter, the Tap's web pages) write the same markup.

## Markup

```html
<div class="wbs-bay">                                  <!-- the frame: B 9906 extrusions top and bottom -->
  <section class="wbs-mod" data-…>                     <!-- one module -->
    <div class="wbs-mod-top"><span>WBS</span><i class="wbs-screw"></i><span>MODEL</span></div>
    <div class="wbs-mod-meter">…svg / canvas…</div>    <!-- the meter, at the top -->
    <div class="wbs-mod-label">Designation</div>       <!-- white strip, black lettering -->
    <div class="wbs-mod-grp" data-title="LEVEL">       <!-- engraved legend -->
      <div class="wbs-keys" style="--wbs-keys:3">
        <button class="wbs-key active" aria-pressed="true">-18</button>  <!-- latching push button -->
      </div>
    </div>
    <div class="wbs-mod-grp" data-title="SOURCE">      <!-- a group of choices: ONE scribble strip -->
      <div class="wbs-sels">
        <button class="wbs-sel active"><span>Sweep</span></button>       <!-- a line, its key beside it -->
      </div>
    </div>
  </section>
  <i class="wbs-spacer"></i>                           <!-- narrow blank module between sections -->
</div>
```

## Rules

1. **Only modules.** No panel header, title, subtitle, status line or details text. A control that lived in a
   header moves onto a module (POD-33: the REF name is its power key).
2. **Side by side, no gaps, no padding.** A `wbs-spacer` separates sections.
3. **Never a scroll bar.** The bay fits its tab; modules are less tall rather than scroll. Too many modules →
   narrower modules, not a scroll bar.
4. **Narrow modules** (M451 / M475): about 150–240 px. A wide module only where the content is a table
   (Routing's one input module).
5. **The meter at the top**, the module's width less 10 %.
6. **Latching push buttons** (`wbs-key`) for every choice; lit (`active`) = latched. Short labels; the long name
   goes in the title.
7. **Make the most of the space**: no empty module face; shrink or spread the modules instead.
8. **Theme tokens**: the rack wears the console's materials in every theme — extrusions `--wbs-rail-hi/mid/lo/line`,
   the empty bay `--wbs-bay-bg`, the face `--wbs-plate` (`--wbs-plate-v` on spacers), lettering `--wbs-ink`, legends
   `--wbs-legend` (css/skins/data-themes.css). No hex colours in a view's module styles.
9. **One row pitch, one strip per group.** Every choice line and key row sits on `--wbs-row` (22 px,
   css/skins/data-themes.css). A group of choices is one scribble strip (`wbs-sels`: one white card, one
   border, thin rules between its lines) with the column of latching keys beside it; a list with no keys is
   `wbs-lines`. Rows never stretch: groups are `--wbs-grp-gap` apart and what is left stays at the module's
   foot. A bay too short shrinks `--wbs-row` for the whole bay (`fitBays`, src/modules/wbs-module.ts), never
   one group; meters and wheels give way before the pitch does.
10. **Off greys out**: a group whose function is switched off gets `wbs-dim` (POD-33: LEVEL Off dims the rest; the
   LEVEL keys stay as they are, to turn it back on).

## Hooks

A view keeps its own data-* attributes on modules and keys for its listeners; the contract classes are only
for the look. Extra hook classes ride along (`cls`).
