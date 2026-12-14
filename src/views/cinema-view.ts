/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CINEMA rack (MONITORING ▸ CINEMA): the M419 Cinema Processor and its outputs (Cinema-Processor.WBSps.ca), then
 * the second rack, three M419B B-Chain EQs (B-Chain-EQ.WBSps.ca): FRONT, SURROUND, HEIGHTS of a 7.2.4 room (user,
 * 2026-12-13: the B-chain EQ its own module, its faders big enough to use without the magnifier).
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs). The M419's
 * view takes the M419B as a RackPart: this file hands the M419's state (its `eq`) to the M419B faces and turns their
 * faders by the drag law (src/modules/knob-drag.ts), sending POST /api/cinema {eq} and {flat}.
 *
 * Used by: src/app.ts (cinemaStage).
 */

import { CinemaView, cinema, plays, BANDS, type RackPart } from '../../Cinema-Processor.WBSps.ca/web';
import { GROUPS, m419bHtml, fader } from '../../B-Chain-EQ.WBSps.ca/web/M419B';
import { knobDragT, wheelT } from '../modules/knob-drag';
import { toT, fromT } from '../modules/insert-rack';
import { knobXf } from '../modules/insert-panel';

/** The output each M419B shows (one of its group's), kept while the page is open. Why: the keys pick it. */
const sel: Record<string, string> = Object.fromEntries(GROUPS.map((g) => [g.id, g.channels[0]!]));
/** The 31 gains of output `ch`. */
const gains = (ch: string): number[] => cinema.m.eq[ch] ?? Array(BANDS).fill(0);
/** When each fader last sent. Why: about 15 a second while dragged. */
const last = new Map<string, number>();

/** Gives the group id, the output and the band (0 … 30) of an M419B fader, or null. */
function bandOf(knob: HTMLElement): { ch: string; b: number } | null {
  const g = /^M419B\.(\w+)$/.exec(knob.dataset.irMod ?? '')?.[1], m = /^g(\d+)$/.exec(knob.dataset.irKey ?? '');
  return g && m && sel[g] ? { ch: sel[g]!, b: +m[1]! - 1 } : null;
}

/** Moves fader `knob` to place `t` (0 … 1): its cap, its title, the state and the Tap (always when `done`). */
function turn(knob: HTMLElement, t: number, done: boolean): void {
  const at = bandOf(knob);
  if (!at) return;
  const k = fader(at.b), v = fromT(k, Math.max(0, Math.min(1, t)));
  knob.querySelectorAll('.ir-rot').forEach((g) => g.setAttribute('transform', knobXf(toT(k, v), k)));
  knob.title = `${at.ch} ${k.label} ${v.toFixed(1)} dB`;
  knob.setAttribute('aria-valuenow', String(v));
  (cinema.m.eq[at.ch] ??= Array(BANDS).fill(0))[at.b] = v;
  const id = `${at.ch}.${at.b}`, now = performance.now();
  if (!done && now - (last.get(id) ?? 0) < 66) return;
  last.set(id, now);
  cinema.set({ eq: { [at.ch]: { [at.b + 1]: v } } });
}

/** The M419B fader under an event, or null. */
const faderAt = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod^="M419B."]');

/** The three M419Bs as a part of the CINEMA view. */
const bchain: RackPart = {
  html: () => GROUPS.map((g, i) => m419bHtml(g, { sel: sel[g.id]!, gains: gains(sel[g.id]!), played: (n) => plays(cinema.m.format, n), online: cinema.online }, i === 0)).join(''),
  click(e) {
    const t = e.target as HTMLElement;
    const k = t.closest<HTMLElement>('[data-bce-sel]');
    if (k) { sel[k.dataset.bceMod!.slice(6)] = k.dataset.bceSel!; return true; }
    const flat = t.closest<HTMLElement>('.ir-push[data-ir-key="flat"][data-ir-mod^="M419B."]');
    if (flat) {
      const ch = sel[flat.dataset.irMod!.slice(6)]!;
      cinema.m.eq[ch] = Array(BANDS).fill(0);
      cinema.set({ flat: ch });
      return true;
    }
    return false;
  },
  press(e) {
    const knob = faderAt(e), at = knob && bandOf(knob);
    if (!knob || !at) return false;
    const k = fader(at.b);
    knobDragT(e, knob, k, toT(k, gains(at.ch)[at.b] ?? 0), (t) => turn(knob, t, false), () => turn(knob, toT(k, gains(at.ch)[at.b] ?? 0), true));
    return true;
  },
  wheel(e) {
    const knob = faderAt(e), at = knob && bandOf(knob);
    if (!knob || !at) return false;
    e.preventDefault();
    const k = fader(at.b), d = wheelT(e, k);
    if (d) turn(knob, toT(k, gains(at.ch)[at.b] ?? 0) + d, true);
    return true;
  },
};

/** Mounts the CINEMA rack in `el`. Why: src/app.ts mounts it lazily when the rack first shows. */
export const mountCinema = (el: HTMLElement): CinemaView => new CinemaView(el, [bchain]).build();
