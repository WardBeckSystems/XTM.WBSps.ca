/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PERFORMERS buckets, in every look: IMPORT, EDITOR, AIR SPACE, SPECTRUM, then one bucket for each group of performers.
 * Why: user, 2026-12-24: "in the APK (APK.audio) mode, I would like to add group called Performers inside is ONE bucket per group
 * of performers" and "the performers needs a new bucket called IMPORT".
 * The footer keys and stages are made for all the slots at start; a slot with no group hides its keys. Groups that start
 * alike (04.ST.50, 04.ST.53) are under one line, 04 (2).
 */
import { setKeyName } from './menu-key-name';
import { mountLater } from './lazy-mount';
import { foldNamed } from './menu-folds';
import { familiesOf } from '../../SUB MODULE - Performers.WBSps.ca/web/families';
import { CHANGED, GROUP_SLOTS, groups } from '../../SUB MODULE - Performers.WBSps.ca/web/store';
import '../../SUB MODULE - Performers.WBSps.ca/web/performers-group.css';

export const PERFORMER_GROUP = 'PERFORMERS';
export type PerformerMode = 'performerimport' | 'performereditor' | 'performerairspace' | 'performerspectrum' | `performer${number}`;
export const PERFORMER_MODES: PerformerMode[] = ['performerimport', 'performereditor', 'performerairspace', 'performerspectrum', ...Array.from({ length: GROUP_SLOTS }, (_, slot) => `performer${slot}` as const)];
/** The buckets before the groups: the name on the key, and what draws the face. */
const TOOLS = [{ name: 'import', mount: 'mountImport' }, { name: 'editor', mount: 'mountEditor' }, { name: 'air space', mount: 'mountAirSpace' },
  { name: 'spectrum', mount: 'mountSpectrum' }] as const;
export const performerStageId = (mode: PerformerMode): string => `${mode}Stage`;

/** Writes each group's name on its keys (footer and side panel) and hides the keys of the slots with no group. */
function nameKeys(): void {
  const all = groups();
  for (let slot = 0; slot < GROUP_SLOTS; slot++) {
    for (const key of document.querySelectorAll<HTMLElement>(`[data-view="performer${slot}"]`)) {
      key.toggleAttribute('data-unused', !all[slot]);
      setKeyName(key, all[slot]?.name.toLowerCase() ?? '');
    }
  }
}

/** Puts the keys of the groups in the order of their names, those that start alike in one fold. */
function foldKeys(): void {
  const list = document.getElementById('btnViewperformer0')?.closest('.fv-group-list');
  if (!list) return;
  const opened = list.querySelector<HTMLElement>('.menu-fold[open]')?.dataset.fold;
  const old = [...list.querySelectorAll('.menu-fold')];
  const keysOf = (slot: number) => list.querySelectorAll(`[data-view="performer${slot}"]`);
  // the keys leave the old folds first: a fold can go away with its groups
  for (let slot = 0; slot < GROUP_SLOTS; slot++) list.append(...keysOf(slot));
  for (const fold of old) fold.remove();
  for (const { name, slots } of familiesOf(groups().map((group) => group.name))) {
    const place = slots.length > 1 ? foldNamed(list, `${name} (${slots.length})`) : list;
    for (const slot of slots) place.append(...keysOf(slot));
    if (place instanceof HTMLDetailsElement && place.dataset.fold === opened) place.open = true;
  }
}

/** Puts each performers stage and footer key in the page, and mounts the face the first time it shows. */
export function initialisePerformerBuckets(): void {
  const stageAfter = document.getElementById('cbcStage'), keyAfter = document.getElementById('btnViewCbc');
  const load = () => import('../../SUB MODULE - Performers.WBSps.ca/web');
  PERFORMER_MODES.forEach((mode, place) => {
    // the tools come first; the groups' slots follow them
    const tool = TOOLS[place];
    if (keyAfter && !document.getElementById(`btnView${mode}`)) {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'footer-view-btn performer-view-btn';
      key.id = `btnView${mode}`;
      key.dataset.view = mode;
      key.setAttribute('role', 'menuitemradio');
      key.setAttribute('aria-checked', 'false');
      setKeyName(key, tool?.name ?? '');
      keyAfter.parentElement!.appendChild(key);
    }
    if (stageAfter && !document.getElementById(performerStageId(mode))) {
      const stage = document.createElement('div');
      stage.className = 'meter-unit routing-unit video-unit performer-unit';
      stage.id = performerStageId(mode);
      stage.style.display = 'none';
      stageAfter.parentElement!.appendChild(stage);
      mountLater(stage, () => load().then((faces) => (tool ? faces[tool.mount](stage) : faces.mountGroup(stage, place - TOOLS.length))), load);
    }
  });
  const refresh = (): void => { nameKeys(); foldKeys(); };
  window.addEventListener(CHANGED, refresh);
  refresh();
  // the side panel's keys are copies made after this: name them when the page has settled
  setTimeout(refresh, 0);
}
