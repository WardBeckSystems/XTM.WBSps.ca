/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The rack keys of the Tap page: one key for each tab of the stage (TAP, CBC (Canadian Broadcasting Corporation)), lit on the tab that shows, and the
 * address #cbc that opens the CBC rack.
 *
 * Why: the Tap page has no footer, but its two racks do not fit one window at 1920 × 1080. src/app/rack-ratio.ts
 * puts each rack on its own tab when they do not fit, and these keys change the tab. The Tap's old /CBC address
 * opens tap.html#cbc (the owner's decision, 2026-12-11, XTM.WBSps.ca#48). Why a separate file: the keys and the
 * address are one job. Used by: src/tap/main.ts.
 */
import { showRackPage } from '../app/rack-ratio';

/** One rack of the page: its bay, its key's name and its address. */
export interface Rack { bay: HTMLElement; name: string; hash: string }

/** Gives the tab that shows the first module of `bay` (0 when it is not fitted yet). Why: rack-ratio.ts writes data-rack-page on each module. */
const pageOf = (bay: HTMLElement): number => +(bay.querySelector<HTMLElement>('[data-rack-page]:not(.rack-blank)')?.dataset.rackPage ?? 0);

/**
 * Draws the rack keys into `nav` and connects them, the 'rack-pages' event of `stage` and the address.
 *
 * Why: main.ts calls it once, after the racks are built.
 */
export function initialiseRackKeys(stage: HTMLElement, navigation: HTMLElement, racks: Rack[]): void {
  /** The tab that shows now. */
  const current = () => +(stage.dataset.rackPage || 0);
  /** Draws one key for each tab; a tab is named by the racks on it. Hidden when one tab holds all. */
  const draw = () => {
    const pages = Math.max(1, +(stage.dataset.rackPages || 1));
    navigation.hidden = pages < 2;
    document.body.classList.toggle('tap-has-keys', pages > 1);
    const names = Array.from({ length: pages }, (_, page) => racks.filter((rack) => pageOf(rack.bay) === page).map((rack) => rack.name).join(' · ') || `BUCKET ${page + 1}`);
    const html = names.map((rackNames, page) => `<button type="button" class="wbs-key tap-key" data-tap-page="${page}" aria-pressed="${page === current()}">${rackNames}</button>`).join('');
    if (navigation.innerHTML !== html) navigation.innerHTML = html;
    navigation.querySelectorAll<HTMLButtonElement>('[data-tap-page]').forEach((button) => button.classList.toggle('active', +button.dataset.tapPage! === current()));
  };
  /** Shows the tab of the rack named by the address (#cbc), if any. */
  const fromHash = () => {
    const rack = racks.find((candidate) => `#${candidate.hash}` === location.hash.toLowerCase());
    if (rack) { showRackPage(stage, pageOf(rack.bay)); requestAnimationFrame(draw); }
  };
  navigation.addEventListener('click', (clickEvent) => {
    const button = (clickEvent.target as HTMLElement).closest<HTMLButtonElement>('[data-tap-page]');
    if (!button) return;
    const page = +button.dataset.tapPage!;
    showRackPage(stage, page);
    const rack = racks.find((candidate) => pageOf(candidate.bay) === page);
    history.replaceState(null, '', rack && page > 0 ? `#${rack.hash}` : location.pathname + location.search);
    requestAnimationFrame(draw);
  });
  stage.addEventListener('rack-pages', () => { draw(); fromHash(); });
  window.addEventListener('hashchange', fromHash);
  // initRackRatio() fits the stage before this call, so its first 'rack-pages' event is already gone.
  draw();
  requestAnimationFrame(fromHash);
}
