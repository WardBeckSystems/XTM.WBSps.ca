/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, module: a popped-out window, a module alone at its own address, and the windows that open them.
 *
 * Why: one job of the view switcher in one file; src/app/lower-unit-switcher.ts is the door the rest of the console uses.
 */

import { clockAt } from '../../../SUB MODULE - Studio-Clock.WBSps.ca/web/clock-list';
import { ONLY } from '../rack-ratio';
import { type LowerUnitMode, STAGES } from './view-table';

/** A popped-out window (?popout, a URL (Uniform Resource Locator) query): only its rack, no meter bridge, bars or footer (css/components/popout.css) */
/**
 * One module alone at its own address, the module id (user, 2026-12-06: "each intercom needs a POP OUT", "for each user
 * to have their own URL for their panel", "it should be the module id"): ward-beck.ca/M494.3 (or ?panel=M494.3) is the
 * rack pop-out of that module's view with only that module in it, as big as the window allows (rack-ratio.ts).
 */
// every intercom panel is also a socket of its own on the Tap (host/src/http.rs serve_panels, user 2026-12-06: "a local
// port per panel", "each is served as a URL with a socket"): :788n = the M7880 (coms line n), :789n = M7886 announcer n
const PORT_PANEL = ((port) => (port > 7880 && port < 7889 ? `M494.${port - 7880}` : port > 7890 && port < 7899 ? `M7886.${port - 7890}` : ''))(+location.port);
export const PANEL = (PORT_PANEL || (/\/(M494\.[1-8]|M7880\.[1-8]|M7886\.[1-8])\/?$/i.exec(location.pathname)?.[1] ?? new URLSearchParams(location.search).get('panel') ?? '').toUpperCase())
  .replace(/^M7880\./, 'M494.');  // the M7880 is the line panel alone (M494.<n>)
/** the view each lone panel lives in */
const PANEL_VIEW: Record<string, string> = { M494: 'coms', M7880: 'coms', M7886: 'coms' };
/** One clock alone at its own address (user, 2026-12-17: "each of these clocks needs a URL"): leitchclocks.com/DTD-5200,
 *  /M752C-V, ?clock=… (SUB MODULE - Studio-Clock.WBSps.ca/web/clock-list.ts); the clocks view draws only it (ClocksView). */
export const CLOCK_SOLO = PANEL ? undefined : clockAt(location.pathname, location.search);
export const POPOUT = new URLSearchParams(location.search).has('popout') || !!PANEL || !!CLOCK_SOLO;
if (CLOCK_SOLO) {
  document.documentElement.classList.add('xtm-clock-solo');
  const skin = location.hash.slice(1).split('/')[1] ?? '';
  if (location.hash.slice(1).split('/')[0] !== 'clocks') history.replaceState(null, '', `${location.pathname}${location.search}#clocks${skin ? `/${skin}` : ''}`);
  const leitch = /(^|\.)(leitchclocks\.com|leitchtechnology\.(com|ca))$/i.test(location.hostname) || skin === 'leitch';
  // the look names the clock; the domain names the site (user, 2026-12-19: "the title is not reflecting the domain it's on")
  document.title = `${leitch ? CLOCK_SOLO.homage : CLOCK_SOLO.model} · ${CLOCK_SOLO.name} · ${(window as { xtmSiteTitle?: () => string }).xtmSiteTitle?.().split(' - ')[0] ?? 'XTM'}`;
}
if (POPOUT) document.documentElement.classList.add('xtm-popout');
/** A placement view's own window (its POP OUT, ?popout&place-window): it keeps its map. It neither follows the
 *  console's pick nor writes its own: the console, gone to another map, came straight back, and moved this window. */
export const PLACE_WINDOW = new URLSearchParams(location.search).has('place-window');
// only one module or one rack in the window (rack-ratio.ts ONLY)
if (ONLY) document.documentElement.classList.add('xtm-only', `xtm-only-${ONLY.stage}`);
if (PANEL) {
  document.documentElement.classList.add('xtm-panel');
  document.documentElement.dataset.panel = PANEL;
  const view = PANEL_VIEW[PANEL.split('.')[0]!] ?? 'coms';
  const skin = location.hash.slice(1).split('/')[1] ?? '';
  if (location.hash.slice(1).split('/')[0] !== view) history.replaceState(null, '', `${location.pathname}${location.search}#${view}${skin ? `/${skin}` : ''}`);
  // a line alone is the M7880, the M494's big station panel (user, 2026-12-06: "this module that is popped out should be called the M7880")
  document.title = PANEL.startsWith('M494.') ? `M7880 · LINE ${PANEL.slice(5)} · XTM` : PANEL.startsWith('M7886.') ? `M7886 · ANNOUNCER ${PANEL.slice(6)} · XTM` : `${PANEL} · XTM`;
  // every theme's logo down the right (user, 2026-12-06: "on the right there should be links for the logos … all logos
  // on the right and this changes the intercom panel"): the footer's own logo keys, moved, so each does what it does there
  const logos = () => {
    const keys = [...document.querySelectorAll<HTMLElement>('.footer-style-btn')];
    if (!keys.length) return;
    const navigation = document.createElement('nav');
    navigation.className = 'xtm-panel-logos';
    navigation.setAttribute('aria-label', 'Themes');
    navigation.append(...keys);
    document.body.append(navigation);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', logos, { once: true }); else logos();
}
/** a module's own address (ward-beck.ca/M494.4) */
/** A panel's own Tap socket (host/src/http.rs serve_panels): M494.<n> (the M7880) on :788n, M7886.<n> on :789n. */
export const panelPort = (id: string): number => {
  const panelMatch = /^(M494|M7880|M7886)\.([1-8])$/i.exec(id);
  return panelMatch ? (panelMatch[1]!.toUpperCase() === 'M7886' ? 7890 : 7880) + +panelMatch[2]! : 0;
};
/** where a panel lives: its own socket on the Tap when one is running (tap), else its address on this site */
export const panelUrl = (id: string, tap = false) => (tap && panelPort(id)
  ? `http://127.0.0.1:${panelPort(id)}/`
  : `${location.origin}${location.pathname.replace(/[^/]*$/, '')}${id}`);
/** Open a module alone in its own window, at its own address (again: the same window brought forward). */
export function popOutPanel(id: string, tap = false): void {
  const url = `${panelUrl(id, tap)}${location.hash.split('/')[1] ? `#x/${location.hash.split('/')[1]}` : ''}`;
  const panelWindow = window.open(url, `xtm-${id}`, `popup,width=${Math.min(screen.availWidth, 1400)},height=${Math.min(screen.availHeight, 940)}`);
  panelWindow?.focus();
}

/**
 * Which modules are out in their own windows (user, 2026-12-06: "when it is popped out there should be a link and there
 * should be something indicating they moved it"): each lone panel says so on a BroadcastChannel every 2 s and when it
 * closes; the console covers that module with MOVED and its link while it hears it.
 */
const panelsOut = new Map<string, number>();
const panelWatchers = new Set<() => void>();
export const panelOut = (id: string) => panelsOut.has(id.toUpperCase());
export const onPanels = (listener: () => void) => { panelWatchers.add(listener); };
const panelBus = typeof BroadcastChannel === 'function' ? new BroadcastChannel('xtm-panels') : null;
const panelsChanged = () => panelWatchers.forEach((watcher) => watcher());
if (panelBus && PANEL) {
  const say = (out: boolean) => panelBus.postMessage({ id: PANEL, out });
  say(true);
  setInterval(() => say(true), 2000);
  panelBus.onmessage = (messageEvent) => { if (messageEvent.data?.ask) say(true); };
  addEventListener('pagehide', () => say(false));
} else if (panelBus) {
  panelBus.onmessage = (messageEvent) => {
    const { id, out } = messageEvent.data ?? {};
    if (typeof id !== 'string') return;
    const had = panelsOut.has(id);
    if (out) panelsOut.set(id, Date.now()); else panelsOut.delete(id);
    if (had !== !!out) panelsChanged();
  };
  panelBus.postMessage({ ask: true });
  setInterval(() => { // a window that died without a word
    let gone = false;
    for (const [id, lastHeard] of panelsOut) if (Date.now() - lastHeard > 6000) { panelsOut.delete(id); gone = true; }
    if (gone) panelsChanged();
  }, 2000);
}

/** Open a view in its own window: the same console at that view and skin, as a pop-out */
export function popOut(mode: LowerUnitMode, page: number, name: string): void {
  const skin = location.hash.slice(1).split('/')[1] || (() => { try { return localStorage.getItem('xtm.mode') || ''; } catch { return ''; } })();
  const url = `${location.pathname}?popout#${mode}${page ? `-${page + 1}` : ''}${skin ? `/${skin}` : ''}`;
  const popOutWindow = window.open(url, `xtm-${mode}-${page}`, `popup,width=${Math.min(screen.availWidth, 1800)},height=${Math.min(screen.availHeight, 760)}`);
  popOutWindow?.focus();
  if (popOutWindow) popOutWindow.addEventListener('load', () => { popOutWindow.document.title = `${name || mode} · XTM`; });
  // (the Control key on AUTOMATION is the editor popped out too, as its own POP OUT key)
  if (popOutWindow && mode === 'automation') window.dispatchEvent(new CustomEvent('xtm-popped-out', { detail: { view: mode } }));
}

/**
 * Opens only the pieces `only` (first place, last place, module in it or -1) of the rack `stage` in a window of its own, `windowWidth` × `windowHeight` pixels inside
 * (null: the full view). The user can give the window any size; the modules grow with it.
 * Why: a held maker name (module-pop.ts; user, 2026-12-16: "pop out to a new screen and be sizable").
 */
/** `app`: the window offers to install itself as an app of its own (index.html gives a pop-out its own manifest, named
 * by `name`; pwa-install.ts initPopApp shows the key). Why: user, 2026-12-19: "each module COULD be an application",
 * "POP OUT AS APP ON PHONE". `placeWindow`: a placement view's own window (PLACE_WINDOW above; index.html gives it the
 * console's theme changes). Gives the window, or null when there is none. */
export function popOutRack(stage: HTMLElement, only: [number, number, number] | null, name: string, windowWidth: number, windowHeight: number, app = false, placeWindow = false): Window | null {
  const url = popOutUrl(stage, only, name, app, placeWindow);
  if (!url) return null;
  const mode = url.split('#')[1]!.split('/')[0]!;
  const rackWindow = window.open(url, `xtm-${stage.id}-${only?.join('_') ?? 'all'}`,
    `popup,resizable=yes,width=${Math.round(Math.min(screen.availWidth, windowWidth))},height=${Math.round(Math.min(screen.availHeight, windowHeight))}`);
  rackWindow?.focus();
  rackWindow?.addEventListener('load', () => { rackWindow.document.title = `${name || mode.toUpperCase()} · XTM`; });
  return rackWindow;
}

/** The address of a pop-out: the rack of `stage`, or only its modules `only` [from, to, part]. Why: popOutRack and
 * the floating window (module-pop.ts float) open the same page. */
export function popOutUrl(stage: HTMLElement, only: [number, number, number] | null, name: string, app = false, placeWindow = false): string | null {
  const mode = (Object.keys(STAGES) as LowerUnitMode[]).find((candidate) => STAGES[candidate].ids.includes(stage.id));
  if (!mode) return null;
  const skin = location.hash.slice(1).split('/')[1] || (() => { try { return localStorage.getItem('xtm.mode') || ''; } catch { return ''; } })();
  const part = only ? `&in=${stage.id}&only=${only[0]}-${only[1]}&across=${stage.dataset.rackAcross || 10}${only[2] < 0 ? '' : `&part=${only[2]}`}` : '';
  const label = `&name=${encodeURIComponent(name || mode.toUpperCase())}${app ? '&app' : ''}${placeWindow ? '&place-window' : ''}`;
  return `${location.pathname}?popout${part}${label}#${mode}${skin ? `/${skin}` : ''}`;
}
