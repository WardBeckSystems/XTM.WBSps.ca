/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The A and B settings of an equaliser on the page (XTM (Ward-Beck XTM console) issue 445): the key on the face, and the
 * keys on the circuit board.
 *
 * | Where | Control | Press |
 * |---|---|---|
 * | The face, right end of the IN row | A square white key that shows `A` or `B` | The other letter |
 * | The circuit board, SETTINGS | `A`, `B` | That letter |
 * | The circuit board, SETTINGS | `COPY A → B` (or `COPY B → A`) | Two presses: the setting in use over the other one |
 *
 * The Tap keeps both settings (Audio Tap apps/racks/src/pair.rs) and changes with no click. The keys show only when
 * the Tap tells of the pair (`RackModule.pair`): another model, no Tap, or a Tap from before has none, and no key.
 *
 * Why the rack places the key, and not each face: the ten equalisers then have it at the same place and a new one gets
 * it with no work. A face whose right end of the IN row is taken names another place (`InsertFace.pairAt`).
 *
 * Why a class of its own (`ir-pair-key`, not `ir-push`): some faces draw every push key of theirs as a toggle (the
 * McCurdy filters); this key is the rack's and looks the same on each face.
 *
 * Why attributes of their own (`data-pair-…`, not `data-ir-…`): the click handlers of the rack and of the board read
 * the `data-ir-…` and `data-deep-…` keys as settings of the DSP (Digital Signal Processing). One listener on the
 * document serves every rack and board.
 *
 * Used by: insert-rack.ts (the face), deep-panel.ts (the board). Checked by: tools/check-equaliser-pair.mjs.
 */
import { otherLetter, racks } from '../audio/engine/racks';
import { escapeMarkup } from '../core/escape-markup';
import { boardChanged } from './board-parts';
import type { At, InsertFace } from './insert-face';
import '../../css/components/insert-pair.css';

/** The side of the key on a panel, in millimetres. */
const KEY_SIDE = 5.4;
/** The distance of the key's centre from the right edge of the panel, in millimetres. */
const FROM_RIGHT = 4.6;
/** The share of the panel's height, from its top, where the IN row of a filter is (Filters.WBSps.ca web/kit.ts IN_AT). */
const IN_ROW_AT = 0.962;
/** How long the first press of COPY waits for the second, in milliseconds. */
const COPY_WAITS_MILLISECONDS = 4000;

/** Gives the place of the key on the panel of `face`: its own, else the right end of its IN row. */
export function pairKeyAt(face: Pick<InsertFace, 'panel' | 'inKey' | 'pairAt'>): At | null {
  const panel = face.panel;
  if (!panel) return null;
  if (face.pairAt) return face.pairAt;
  const inKey = panel.items.find((item) => item.kind === 'push' && item.key === face.inKey);
  const height = inKey && inKey.kind === 'push' ? inKey.at[1] : panel.top - IN_ROW_AT * (panel.top - panel.bottom);
  return [+(panel.width - FROM_RIGHT).toFixed(2), +height.toFixed(2)];
}

/** Gives the words of the key for a screen reader and the tooltip. */
const keyWords = (name: string, letter: 'A' | 'B'): string => `${name}: setting ${letter} in use. Press for ${otherLetter(letter)}`;

/**
 * Gives the A / B key of `face` for its panel, or '' when the Tap tells of no pair. `name` is the number on the face.
 */
export function pairKeyHtml(face: Pick<InsertFace, 'id' | 'panel' | 'inKey' | 'pairAt'>, name: string): string {
  const pair = racks.pairOf(face.id), at = pairKeyAt(face), panel = face.panel;
  if (!pair || !at || !panel) return '';
  wirePairKeys();
  const letter = pair.in_use === 'B' ? 'B' : 'A';
  const place = `left:${((at[0] / panel.width) * 100).toFixed(2)}%;top:${(((panel.top - at[1]) / (panel.top - panel.bottom)) * 100).toFixed(2)}%`;
  return `<button type="button" class="ir-p ir-pair-key${letter === 'B' ? ' ir-pair-second' : ''}" data-pair-mod="${escapeMarkup(face.id)}" data-pair-use="${otherLetter(letter)}" aria-label="${escapeMarkup(keyWords(name, letter))}" title="${escapeMarkup(keyWords(name, letter))}" style="${place};width:calc(var(--u) * ${KEY_SIDE});height:calc(var(--u) * ${KEY_SIDE})"><span style="font-size:calc(var(--u) * ${(KEY_SIDE * 0.6).toFixed(2)})">${letter}</span></button>`;
}

/** Gives the A / B key of a face that has no panel, for its foot beside IN. '' when the Tap tells of no pair. */
export function pairFootKeyHtml(face: Pick<InsertFace, 'id'>, name: string): string {
  const pair = racks.pairOf(face.id);
  if (!pair) return '';
  wirePairKeys();
  const letter = pair.in_use === 'B' ? 'B' : 'A';
  return `<button type="button" class="wbs-key ir-pair-foot" data-pair-mod="${escapeMarkup(face.id)}" data-pair-use="${otherLetter(letter)}" aria-label="${escapeMarkup(keyWords(name, letter))}" title="${escapeMarkup(keyWords(name, letter))}">${letter}</button>`;
}

/** The COPY key that waits for its second press: the module, and the timer that ends the wait. */
let armed: { id: string; timer: number } | null = null;
/** Ends the wait of COPY. */
function disarm(): void {
  if (armed) window.clearTimeout(armed.timer);
  armed = null;
}

/**
 * Gives the keys of the pair for the SETTINGS of the circuit board of module `id`, or '' when the Tap tells of no pair.
 */
export function pairBoardHtml(id: string): string {
  const pair = racks.pairOf(id);
  if (!pair) return '';
  wirePairKeys();
  const letter = pair.in_use === 'B' ? 'B' : 'A', other = otherLetter(letter), waits = armed?.id === id;
  const key = (name: 'A' | 'B') => `<button type="button" class="wbs-key${name === letter ? ' active' : ''}" data-pair-mod="${escapeMarkup(id)}" data-pair-use="${name}" aria-pressed="${name === letter}" title="${name === letter ? `Setting ${name} is in use` : `Use setting ${name}${name === 'B' && !pair.made ? ': it starts as a copy of A' : ''}`}">${name}</button>`;
  const state = !pair.made ? 'B IS NOT MADE: IT STARTS AS A COPY OF A' : pair.same ? 'A AND B ARE THE SAME' : 'A AND B DIFFER';
  return `<div class="ir-pair-board" role="group" aria-label="The A and B settings"><b>SETTING</b>${key('A')}${key('B')}
    <button type="button" class="wbs-key ir-pair-copy${waits ? ' active' : ''}" data-pair-mod="${escapeMarkup(id)}" data-pair-copy="${other}" title="Write setting ${letter} over setting ${other}. Two presses: the old ${other} cannot come back">${waits ? `PRESS AGAIN: ${other} IS LOST` : `COPY ${letter} → ${other}`}</button>
    <span class="ir-pair-state" role="status">${state}</span></div>`;
}

/** Does the press of one key of the pair. */
function pressed(key: HTMLElement): void {
  const id = key.dataset.pairMod!, use = key.dataset.pairUse, copy = key.dataset.pairCopy;
  if (use === 'A' || use === 'B') {
    disarm();
    racks.usePair(id, use);
  } else if (copy === 'A' || copy === 'B') {
    if (armed?.id === id) {
      disarm();
      racks.copyPair(id, copy);
    } else {
      disarm();
      armed = { id, timer: window.setTimeout(() => { armed = null; boardChanged(); }, COPY_WAITS_MILLISECONDS) };
    }
  }
  boardChanged();
}

/** True when the listener of the keys is on the document. */
let wired = false;
/** Starts the one listener of the keys of every rack and board, the first time a key is drawn. */
function wirePairKeys(): void {
  if (wired) return;
  wired = true;
  document.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as HTMLElement | null)?.closest?.<HTMLElement>('button[data-pair-mod]');
    if (key) pressed(key);
  });
}
