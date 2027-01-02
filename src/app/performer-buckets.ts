/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The PERFORMERS buckets, in every look: IMPORT, EDITOR, AIR SPACE, then one bucket for each group of performers.
 * Why: user, 2026-12-24: "in the APK (APK.audio) mode, I would like to add group called Performers inside is ONE bucket per group
 * of performers" and "the performers needs a new bucket called IMPORT".
 * The footer keys and stages are made for all the slots at start; a slot with no group hides its keys.
 */
import { setKeyName } from './menu-key-name';
import { mountLater } from './lazy-mount';
import { CHANGED, GROUP_SLOTS, groups } from '../../SUB MODULE - Performers.WBSps.ca/web/store';
import '../../SUB MODULE - Performers.WBSps.ca/web/performers-group.css';

export const PERFORMER_GROUP = 'PERFORMERS';
export type PerformerMode = 'performerimport' | 'performereditor' | 'performerairspace' | `performer${number}`;
export const PERFORMER_MODES: PerformerMode[] = ['performerimport', 'performereditor', 'performerairspace', ...Array.from({ length: GROUP_SLOTS }, (_, slot) => `performer${slot}` as const)];
/** The buckets before the groups: the name on the key, and what draws the face. */
const TOOLS = [{ name: 'import', mount: 'mountImport' }, { name: 'editor', mount: 'mountEditor' }, { name: 'air space', mount: 'mountAirSpace' }] as const;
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
  window.addEventListener(CHANGED, nameKeys);
  nameKeys();
  // the side panel's keys are copies made after this: name them when the page has settled
  setTimeout(nameKeys, 0);
}
