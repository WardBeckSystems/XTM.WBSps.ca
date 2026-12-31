/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CINEMA rack (MONITORING ▸ CINEMA): the M419 Cinema Processor and its outputs (Cinema-Processor.WBSps.ca), then
 * the second rack, three M419B B-Chain equalisers (B-Chain-EQ.WBSps.ca): FRONT, SURROUND, HEIGHTS of a 7.2.4 room (user,
 * 2026-12-13: the B-chain equaliser its own module, its faders big enough to use without the magnifier).
 *
 * Why the rack lives in the shell: a module repository may not import another (tools/modular-check.mjs). The M419's
 * view takes the M419B as a RackPart: this file hands the M419's state (its `eq`) to the M419B faces and turns their
 * faders by the drag law (src/modules/knob-drag.ts), sending `POST /api/cinema {eq}` and `{flat}`.
 *
 * Used by: src/app.ts (cinemaStage).
 */

import { CinemaView, cinema, plays, BANDS, type RackPart } from '../../SUB MODULE - Cinema-Processor.WBSps.ca/web';
import { GROUPS, cinemaChainModuleHtml, fader } from '../../SUB MODULE - B-Chain-EQ.WBSps.ca/web/M419B';
import { knobDragTravel, wheelTravel } from '../modules/knob-drag';
import { travelOf, valueAtTravel } from '../modules/insert-rack';
import { knobTransform } from '../modules/insert-panel';

/** The output each M419B shows (one of its group's), kept while the page is open. Why: the keys pick it. */
const pickedChannel: Record<string, string> = Object.fromEntries(GROUPS.map((group) => [group.id, group.channels[0]!]));
/** The 31 gains of output `ch`. */
const gains = (channel: string): number[] => cinema.state.eq[channel] ?? Array(BANDS).fill(0);
/** When each fader last sent. Why: about 15 a second while dragged. */
const last = new Map<string, number>();

/** Gives the group id, the output and the band (0 … 30) of an M419B fader, or null. */
function bandOf(knob: HTMLElement): { channel: string; band: number } | null {
  const group = /^M419B\.(\w+)$/.exec(knob.dataset.irMod ?? '')?.[1], match = /^g(\d+)$/.exec(knob.dataset.irKey ?? '');
  return group && match && pickedChannel[group] ? { channel: pickedChannel[group]!, band: +match[1]! - 1 } : null;
}

/** Moves fader `knob` to place `t` (0 … 1): its cap, its title, the state and the Tap (always when `done`). */
function turn(knob: HTMLElement, place: number, done: boolean): void {
  const at = bandOf(knob);
  if (!at) return;
  const bandFader = fader(at.band), value = valueAtTravel(bandFader, Math.max(0, Math.min(1, place)));
  knob.querySelectorAll('.ir-rot').forEach((rotor) => rotor.setAttribute('transform', knobTransform(travelOf(bandFader, value), bandFader)));
  knob.title = `${at.channel} ${bandFader.label} ${value.toFixed(1)} dB`;
  knob.setAttribute('aria-valuenow', String(value));
  (cinema.state.eq[at.channel] ??= Array(BANDS).fill(0))[at.band] = value;
  const id = `${at.channel}.${at.band}`, now = performance.now();
  if (!done && now - (last.get(id) ?? 0) < 66) return;
  last.set(id, now);
  cinema.set({ eq: { [at.channel]: { [at.band + 1]: value } } });
}

/** The M419B fader under an event, or null. */
const faderAt = (pointerEvent: Event) => (pointerEvent.target as HTMLElement).closest<HTMLElement>('.ir-knob[data-ir-mod^="M419B."]');

/** The three M419Bs as a part of the CINEMA view. */
const bchain: RackPart = {
  html: () => GROUPS.map((group, groupIndex) => cinemaChainModuleHtml(group, { selected: pickedChannel[group.id]!, gains: gains(pickedChannel[group.id]!), played: (channelCount) => plays(cinema.state.format, channelCount), online: cinema.online }, groupIndex === 0)).join(''),
  click(clickEvent) {
    const target = clickEvent.target as HTMLElement;
    const selectorKey = target.closest<HTMLElement>('[data-bce-sel]');
    if (selectorKey) { pickedChannel[selectorKey.dataset.bceMod!.slice(6)] = selectorKey.dataset.bceSel!; return true; }
    const flat = target.closest<HTMLElement>('.ir-push[data-ir-key="flat"][data-ir-mod^="M419B."]');
    if (flat) {
      const channel = pickedChannel[flat.dataset.irMod!.slice(6)]!;
      cinema.state.eq[channel] = Array(BANDS).fill(0);
      cinema.set({ flat: channel });
      return true;
    }
    return false;
  },
  press(pointerEvent) {
    const knob = faderAt(pointerEvent), at = knob && bandOf(knob);
    if (!knob || !at) return false;
    const bandFader = fader(at.band);
    knobDragTravel(pointerEvent, knob, bandFader, travelOf(bandFader, gains(at.channel)[at.band] ?? 0), (place) => turn(knob, place, false), () => turn(knob, travelOf(bandFader, gains(at.channel)[at.band] ?? 0), true));
    return true;
  },
  wheel(wheelEvent) {
    const knob = faderAt(wheelEvent), at = knob && bandOf(knob);
    if (!knob || !at) return false;
    wheelEvent.preventDefault();
    const bandFader = fader(at.band), change = wheelTravel(wheelEvent, bandFader);
    if (change) turn(knob, travelOf(bandFader, gains(at.channel)[at.band] ?? 0) + change, true);
    return true;
  },
};

/** Mounts the CINEMA rack in `el`. Why: src/app.ts mounts it lazily when the rack first shows. */
export const mountCinema = (element: HTMLElement): CinemaView => new CinemaView(element, [bchain]).build();
