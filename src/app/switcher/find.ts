/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: FIND: a view, a stream, a receiver or a channel by name.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 * Acronyms: XTM (Ward-Beck XTM console), NMOS (Networked Media Open Specifications).
 */

import { groupKey } from './group-menu';
import { type FindName, findNames, type FindTarget, wantRow } from '../find-names';
import { PLACE_KEY, NOT_AVAILABLE_YET } from './view-groups';
import { STAGES, type LowerUnitMode } from './view-table';
import { isPending } from '../lazy-mount';
import { placement } from '../../modules/venue/current';
import { channelOffset } from '../../core/shows';
import { getActiveXmxlInstances, setSelectedXmxlInstance } from '../../audio/engine/sources/xmxl-discovery';
import { TRANSMITTER_NAMES } from '../../views/tx-names';
import { describeKey } from '../key-descriptions';

/**
 * FIND (product review 2.4, Devon: "what can this do with an AES67 stream?"): a box among the footer's keys (a
 * magnifier at the head of the bar, on one row or two, XTM#169; on top of the cog's page) over every view's name, its
 * group, its tooltip and the model numbers the tooltip names. Each hit says its group, so the find also teaches where a view lives; a click (or Enter: the first)
 * opens it with its own key.
 */
export function findGroup(menu: HTMLElement): HTMLElement {
  const group = document.createElement('div');
  group.className = 'fv-group fv-find';
  group.dataset.group = 'FIND';
  group.innerHTML = groupKey('FIND');
  menu.prepend(group);
  const find = makeFind(menu, () => group.classList.remove('open'));
  group.querySelector('.fv-group-list')!.append(...find.childNodes);
  // FIND's list is a box to type in over its hits, not a menu: it does not say it is one (#336)
  group.querySelector('.fv-group-list')!.setAttribute('role', 'group');
  group.querySelector('.fv-group-btn')!.removeAttribute('aria-haspopup');
  const box = group.querySelector<HTMLInputElement>('.fv-find-box')!;
  // on the bar a magnifier icon at the head of the keys (footer-bar.css, XTM#169): its tooltip says what it finds
  group.querySelector<HTMLElement>('.fv-group-btn')!.title = 'FIND: a bucket by name, tooltip or model number (AES67, M470 …), or a stream, receiver or channel by name';
  // opened: the box takes the typing
  group.querySelector('.fv-group-btn')!.addEventListener('click', () => requestAnimationFrame(() => { if (group.classList.contains('open')) box.focus(); }));
  findOnRightClick(menu);
  return group;
}

let rightClickFinds = false;

/**
 * A right click does one thing only, everywhere: it opens FIND at the pointer (user, 2026-12-23: "just the right click
 * straight to search", "no right click anything"). No menu of the browser and no menu of a module opens (their other
 * ways stay: a click or a hold). A finger or a pen held (a momentary key) opens nothing. Left alone, because they are no
 * right click: Control + alternate key (member mode) and a Mac's Control + click (a knob's reset).
 */
function findOnRightClick(menu: HTMLElement): void {
  if (rightClickFinds) return;
  rightClickFinds = true;
  let box: HTMLElement | null = null;
  const close = (): void => { box?.remove(); box = null; };
  const open = (left: number, top: number): void => {
    close();
    box = document.createElement('div');
    box.className = 'fv-find fv-find-float';
    box.append(...makeFind(menu, close).childNodes);
    document.body.append(box);
    box.style.left = `${Math.max(4, Math.min(left, innerWidth - box.offsetWidth - 4))}px`;
    box.style.top = `${Math.max(4, Math.min(top, innerHeight * 0.4))}px`;
    box.querySelector<HTMLInputElement>('.fv-find-box')!.focus();
    // a hit is picked: the box has done its job
    box.addEventListener('click', (clickEvent) => { if ((clickEvent.target as Element).closest('.fv-find-hit')) setTimeout(close, 0); });
  };
  addEventListener('pointerdown', (pointerEvent) => { if (box && !box.contains(pointerEvent.target as Node)) close(); }, true);
  addEventListener('contextmenu', (menuEvent) => {
    // made by the page itself (the gesture hints), or member mode
    if (!menuEvent.isTrusted || (menuEvent.ctrlKey && menuEvent.altKey)) return;
    menuEvent.preventDefault();
    // an INPUT key or SOURCE has its own list: no FIND box over it
    if (menuEvent.ctrlKey || (menuEvent.target as Element).closest?.('[data-btn^="INPUT_"], [data-btn="SOURCE"]')) return;
    menuEvent.stopImmediatePropagation();
    const pointerType = (menuEvent as PointerEvent).pointerType;
    if (pointerType !== 'touch' && pointerType !== 'pen') open(menuEvent.clientX, menuEvent.clientY);
  }, true);
}

/** The console's channels (1 … 48), and how many of them a placement names (from the block of the show shown). */
const FIND_CHANNELS = 48, FIND_PLACED = 24;
/** The letters typed before names are listed, and the most names listed at once (a network can hold thousands). */
const FIND_NAME_LETTERS = 2, FIND_NAME_HITS = 40;

/** Gives every stream, receiver and channel name that the page holds now (find-names.ts): nothing is asked of the Tap. */
function knownNames(): FindName[] {
  const router = (window as { xtmWebRouter?: { announcedStreams?: { name: string }[]; inAlias?: string[]; receiveLineList(): { line: number; name: string }[] } | null }).xtmWebRouter;
  // the names of the placement map only when its view is built already: FIND builds nothing
  let picked: string | null = null;
  try { picked = localStorage.getItem(PLACE_KEY); } catch { /* private window */ }
  const built = STAGES[(picked || 'stage') as LowerUnitMode]?.ids.every((id) => !isPending(document.getElementById(id)));
  const place = built ? placement() : null, offset = channelOffset();
  return findNames({
    instances: getActiveXmxlInstances(),
    sessions: router?.announcedStreams ?? [],
    transmitterNames: TRANSMITTER_NAMES,
    receivers: router?.receiveLineList() ?? [],
    inputs: router?.inAlias ?? [],
    channels: Array.from({ length: FIND_CHANNELS }, (_, channelIndex) => {
      const channel = channelIndex + 1, position = channel - offset;
      return { channel, name: (position >= 1 && position <= FIND_PLACED ? place?.name(position) : '') || `CH ${channel}` };
    }),
  });
}

/** Opens a found name: its view or tab by the footer's own key, then its row, flow or channel. */
function openFound(menu: HTMLElement, target: FindTarget): void {
  if (target.channel) { window.dispatchEvent(new CustomEvent('xtm-channel-path', { detail: { channel: target.channel } })); return; }
  const tabKey = target.tab
    ? [...menu.querySelectorAll<HTMLElement>('[data-view="discovery"][data-page], [data-nmos]')].find((key) => key.querySelector('.footer-view-name')?.textContent?.trim() === target.tab)
    : undefined;
  if (target.row) wantRow(target.row.list, target.row.value);
  (tabKey ?? menu.querySelector<HTMLElement>(`[data-view="${target.view}"]:not([data-page])`))?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  // a view already drawn opens the row now, not at its next poll
  if (target.row) window.dispatchEvent(new CustomEvent('xtm-find-row'));
  if (target.flow) {
    setSelectedXmxlInstance(target.flow.instance);
    (window as { xtmDataView?: { setFlow(flow: string): void } | null }).xtmDataView?.setFlow(target.flow.id);
  }
}

/**
 * The FIND box and its hits over the footer's keys (`menu`): one search code for the bar's FIND and the Settings
 * page's (product review S6, XTM#55). A hit clicks the key it found. Escape in a box with text clears it; in an empty
 * box it blurs the box and calls `onEmptyEscape`.
 */
export function makeFind(menu: HTMLElement, onEmptyEscape: () => void): HTMLElement {
  const wrap = document.createElement('div');
  wrap.innerHTML = '<input type="search" class="fv-find-box" placeholder="bucket · model · stream" aria-label="Find a bucket by name, tooltip or model number, or a stream, receiver or channel by name" spellcheck="false" autocomplete="off"><div class="fv-find-hits" role="listbox"></div>';
  const box = wrap.querySelector<HTMLInputElement>('.fv-find-box')!, hits = wrap.querySelector<HTMLElement>('.fv-find-hits')!;
  const fold = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '');
  /** every view's own key (its first tab), the NMOS keys and the groups made only of tabs (TURRETS, KEY PANELS:
   *  their key opens them), what each says and where it lives */
  const index = () => [...menu.querySelectorAll<HTMLElement>('.fv-group:not(.fv-find) [data-view]:not([data-page]), .fv-group [data-nmos], [data-view="settings"], .fv-group:not(.fv-find):not(:has([data-view]:not([data-page]), [data-nmos])) > .fv-group-btn')].filter((key) => !key.closest('[data-left-out], [data-unused]')).map((key) => {
    const lone = key.classList.contains('fv-group-btn');
    const name = key.querySelector('.footer-view-name')?.textContent?.trim() || key.dataset.view || '';
    const group = lone ? '' : key.closest<HTMLElement>('.fv-group')?.dataset.group ?? '';
    const words = [name, group, key.title, key.dataset.view ?? '', key.dataset.nmos ?? '', key.dataset.findMore ?? ''];
    return { key: key, name, group, does: key.dataset.does, title: key.title, open: () => { key.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }, words: words.map((word) => word.toLowerCase()), folded: words.map(fold) };
  }).concat([...document.querySelectorAll<HTMLElement>('.set-mod[data-find], .set-find-alias[data-find]')].map((key) => {
    // each setting by its name and words (src/app/settings-modules.ts: a hit opens its tab, INPUTS or the LOUDNESS
    // panel, and flashes its module)
    const words = [key.dataset.find!, 'settings', key.dataset.findMore ?? '', key.dataset.findIn ?? ''];
    return { key: key, name: key.dataset.find!, group: key.dataset.findIn ?? 'SETTINGS', does: key.dataset.does, title: key.title, open: () => { key.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }, words: words.map((word) => word.toLowerCase()), folded: words.map(fold) };
  }));
  /** the streams, receivers and channels, found by their own names */
  const nameIndex = () => knownNames().map((known) => {
    const words = [known.name, ...known.more];
    return { name: known.name, group: known.where, title: `${known.name}: ${known.where}`, open: () => openFound(menu, known.target), live: true, words: words.map((word) => word.toLowerCase()), folded: words.map(fold) };
  });
  const show = () => {
    const queryWords = box.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    hits.innerHTML = '';
    if (!queryWords.length) return;
    // every word somewhere; the name ahead of the group, the group ahead of the tooltip
    const named = fold(box.value).length >= FIND_NAME_LETTERS ? nameIndex() : [];
    const matches = [...index(), ...named].map((entry) => {
      let score = 0;
      for (const word of queryWords) {
        const foldedWord = fold(word), at = entry.words.findIndex((entryWord, wordIndex) => entryWord.includes(word) || (!!foldedWord && entry.folded[wordIndex]!.includes(foldedWord)));
        if (at < 0) return null;
        // a whole word of the name ahead of a part of one (#248: MOS before NMOS)
        score += at === 0 && entry.words[0]!.split(/[^a-z0-9]+/).includes(word) ? -1 : at;
      }
      return { ...entry, score };
    }).filter((entry): entry is NonNullable<typeof entry> => !!entry).sort((left, right) => left.score - right.score);
    // every view and setting; of the names, the best few
    let namesShown = 0;
    const found = matches.filter((entry) => !('live' in entry) || ++namesShown <= FIND_NAME_HITS);
    for (const entry of found) {
      const hitKey = document.createElement('button');
      hitKey.type = 'button';
      hitKey.className = 'footer-view-btn fv-find-hit';
      hitKey.setAttribute('role', 'option');
      hitKey.title = entry.title;
      hitKey.innerHTML = `<span class="footer-view-led"></span><span class="footer-view-name"></span><span class="fv-find-in"></span>`;
      hitKey.querySelector('.footer-view-name')!.textContent = entry.name;
      hitKey.querySelector('.fv-find-in')!.textContent = entry.group === entry.name.toUpperCase() ? '' : entry.group;
      if ('does' in entry) describeKey(hitKey, entry.does);
      hitKey.addEventListener('click', (clickEvent) => { clickEvent.preventDefault(); clickEvent.stopPropagation(); entry.open(); });
      hits.append(hitKey);
    }
    // a view that is not available yet: named in words, with no key to press. At least 4 letters typed, from the start of its name
    const foldedQuery = fold(box.value);
    const notYet = foldedQuery.length >= 4 ? NOT_AVAILABLE_YET.filter((name) => fold(name).startsWith(foldedQuery)) : [];
    for (const name of notYet) hits.insertAdjacentHTML('afterbegin', `<span class="fv-find-none">${name}: not available yet</span>`);
    if (found.length < matches.length) hits.insertAdjacentHTML('beforeend', `<span class="fv-find-none">${matches.length - found.length} more: type more of the name</span>`);
    if (!found.length && !notYet.length) hits.innerHTML = '<span class="fv-find-none">No bucket or setting matches</span>';
  };
  box.addEventListener('input', show);
  box.addEventListener('keydown', (keyEvent) => {
    keyEvent.stopPropagation(); // the console's own keys do not hear the typing
    if (keyEvent.key === 'Enter') hits.querySelector<HTMLElement>('.fv-find-hit')?.click();
    else if (keyEvent.key === 'ArrowDown') { keyEvent.preventDefault(); hits.querySelector<HTMLElement>('.fv-find-hit')?.focus(); }
    else if (keyEvent.key === 'Escape') { if (box.value) { box.value = ''; show(); } else { box.blur(); onEmptyEscape(); } }
  });
  hits.addEventListener('keydown', (keyEvent) => {
    const target = keyEvent.target as HTMLElement;
    if (keyEvent.key === 'ArrowDown') { keyEvent.preventDefault(); (target.nextElementSibling as HTMLElement | null)?.focus(); }
    else if (keyEvent.key === 'ArrowUp') { keyEvent.preventDefault(); ((target.previousElementSibling as HTMLElement | null) ?? box).focus(); }
    else if (keyEvent.key === 'Home' || keyEvent.key === 'End') { keyEvent.preventDefault(); ((keyEvent.key === 'Home' ? hits.firstElementChild : hits.lastElementChild) as HTMLElement | null)?.focus(); }
  });
  return wrap;
}
