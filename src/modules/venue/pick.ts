/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The picked places: SPORTS (each Olympic field of play, one file each in Placements.WBSps.ca) and PLACES (all other
 * locations of microphones: phones, cars, studios, airports, cockpits, dispatch rooms, hydrophones, a rover on Mars …
 * Placements.WBSps.ca). Each has one rack. The user picks its field with one click in the drop-up of the footer, which
 * shows the fields in columns (pickList).
 *
 * Why: the user asked for it (user, 2026-12-09: "a place and a sports placements … that is very very fast to choose
 * from").
 *
 * A field is data, and the drawing comes from the data (nothing by hand): its size, its sound (room, hall, late, quieter
 * with distance), its floor as shapes in metres around the listener (x across, z ahead), its sixteen home marks and who
 * stands on them. The TAP does the mix (PLACE.STAGE.WBSps.ca/rust/venues, /api/sports, /api/places). The picked field
 * goes to the TAP, and the TAP keeps where the marks of each field moved. tools/check-places.mjs checks the files.
 *
 * pick-field.ts holds the data and pick-floor.ts the drawing of the floor; this file re-exports them. This file holds
 * the address and the rack (PickView); pick-list.ts holds the drop-up (pickList). Used by: src/app/lower-unit-switcher.ts,
 * intercom-show.ts, coms-gear.ts, src/views/schematic-sheet-list.ts, PLACE.SPORTS and PLACE.PLACES.
 */

import { ownInputs } from './inputs';
import { PlaceView } from './view';
import { placeOf } from './pick-floor';
import type { Catalogue, Field } from './pick-field';
import { tapBase } from '../../core/tap-base';
import { lookOf } from '../../core/looks';
import { pickKey } from './pick-list';
import { onState } from '../../state/statebase';

export { catalogue, showOf, patchOf, type Shape, type Field, type Catalogue, type PatchRow } from './pick-field';
export { placeOf } from './pick-floor';
// the drop-up (pick-list.ts): it needs only the light list of the fields, so it can load at launch alone (#100)
export { pickList } from './pick-list';

/** The address of the TAP. */
const DAEMON = tapBase();


/** Gives a name in lower case with only letters and digits. */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
/** Gives the view of the first part of the address (without +… and -n). */
const viewOf = (head: string) => head.split('+')[0]!.replace(/-\d+$/, '');
/** Gives the Levenshtein distance between two strings. */
function lev(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]!; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]!; d[j] = Math.min(d[j]! + 1, d[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return d[b.length]!;
}
/**
 * Gives the field in the address, or null: #sports/Biathlon, or after a skin #sports/wbs-dark/Biathlon. Its key or its
 * name, in any case. A near miss (one or two wrong letters) also finds it.
 *
 * Why: the user asked for it (user, 2026-12-12: "https://ward-beck.ca/#sports/Biathelon should be the `URL`").
 */
export function fieldFromHash(view: string, cat: Catalogue): Field | null {
  let segs: string[];
  try { segs = decodeURIComponent(location.hash.slice(1)).split('/'); } catch { return null; }
  if (viewOf(segs[0] ?? '') !== view) return null;
  const want = segs.slice(1).find((x) => x && !lookOf(x));
  if (!want) return null;
  const n = norm(want);
  const exact = cat.fields.find((f) => norm(f.key) === n || norm(f.name) === n);
  if (exact) return exact;
  const best = cat.fields.map((f) => ({ f, d: Math.min(lev(n, norm(f.key)), lev(n, norm(f.name))) })).sort((a, b) => a.d - b.d)[0];
  return best && best.d <= Math.max(2, Math.floor(n.length / 4)) ? best.f : null;
}
/** Gives the address of a field: its name in Title-case, with the words joined by '-' (#sports/Biathlon, #places/Arctic-Moose). */
const slugOf = (f: Field) => f.name.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\s+/g, '-');
/** Puts the field in the address, when the address shows this view. */
function sayField(view: string, f: Field): void {
  const segs = location.hash.slice(1).split('/');
  if (viewOf(segs[0] ?? '') !== view) return;
  const skin = lookOf(segs[1]) ?? '';
  const want = `#${segs[0]}${skin ? `/${skin}` : ''}/${slugOf(f)}`;
  if (location.hash !== want) history.replaceState(null, '', `${location.pathname}${location.search}${want}`);
}
/** Gives the field that this browser picked last (else the first). Why: the rack and the drop-up start with it. */
export function current(view: 'sports' | 'places', cat: Catalogue): Field {
  let k = '';
  try { k = localStorage.getItem(pickKey(view)) || ''; } catch {}
  return cat.fields.find((f) => f.key === k) ?? cat.fields[0];
}

/** Gives what the TAP gets for a picked field. */
const tapPick = (f: Field) => ({
  key: f.key, name: f.name, half: f.half, near: f.near ?? 0, room: f.room ?? null, hall: !!f.hall, late: f.late ?? true,
  home: f.home.map(([x, y]) => [x, y]),
});

/** The rack of a picked place: the picked field. It is made again when the user picks a different field (an `xtm-pick` event, pickList). */
export class PickView {
  private view: PlaceView | null = null;
  private field: Field | null = null;

  constructor(private el: HTMLElement, private key: 'sports' | 'places', private cat: Catalogue) {}

  /** Shows the field of the address (or the last pick) and starts to listen for picks. Returns this. */
  build(): this {
    /** The field of the address at the load, or null. */
    let linked: string | null = null;
    window.addEventListener('xtm-pick', (e) => {
      const d = (e as CustomEvent<{ view: string; field: string }>).detail;
      if (d.view !== this.key) return;
      linked = null; // (a pick by hand: the field of the address does not hold any more)
      this.pick(d.field);
    });
    this.pick((fieldFromHash(this.key, this.cat) ?? current(this.key, this.cat)).key);
    // A link that the user pastes or types (#sports/Biathlon), and the view that shows again: the address names the field.
    window.addEventListener('hashchange', () => { const f = fieldFromHash(this.key, this.cat); if (f) this.pick(f.key); });
    window.addEventListener('xtm-address', () => { if (this.field) sayField(this.key, this.field); });
    // The field picked in another window (one copy, the statebase): this rack follows. A field named in the address
    // stays for the first 10 s (the copy the statebase sends back while it loads is the older one); it is said again.
    linked = fieldFromHash(this.key, this.cat)?.key ?? null;
    const loadedAt = performance.now();
    onState((k) => k === pickKey(this.key), () => {
      let k = '';
      try { k = localStorage.getItem(pickKey(this.key)) || ''; } catch { /* A private window. */ }
      if (linked && performance.now() - loadedAt < 10000 && k !== linked) { try { localStorage.setItem(pickKey(this.key), linked); } catch { /* None. */ } return; }
      if (k) this.pick(k);
    });
    return this;
  }

  /** Picks a field: keeps it, tells the TAP, and makes its rack. */
  pick(key: string): void {
    const f = this.cat.fields.find((x) => x.key === key);
    if (!f || f === this.field) return;
    this.field = f;
    try { localStorage.setItem(pickKey(this.key), f.key); } catch {}
    sayField(this.key, f);
    // A map with its own sources (the `src` of the patch rows, TEST METERS) takes them. All other maps take the shared set (inputs.ts).
    const src = (f.patch ?? []).slice(0, 16).filter((p) => p.src);
    ownInputs(this.key, f.key, src.length ? Object.fromEntries(src.map((p) => [p.ch, p.src!])) : null);
    void fetch(`${DAEMON}/api/${this.key}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pick: tapPick(f) }) }).catch(() => {});
    this.view?.dispose();
    const inner = document.createElement('div');
    this.el.replaceChildren(inner);
    this.view = new PlaceView(inner, placeOf(this.key, f), `M456 ${f.name}: ${f.what}. The angle round the listener is where it is heard from${f.late === false ? '' : ', how far away how late'}, how tall how loud. Drag a column to move it, drag its top (or the wheel) for its level`).build();
  }
}

