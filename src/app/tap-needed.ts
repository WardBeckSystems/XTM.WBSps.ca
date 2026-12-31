/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The footer groups that need an Audio Tap have dim keys until one answers (#311; user, 2026-12-26: "keep every group
 * in place; dim the keys of groups that need a Tap until one answers").
 *
 * Why: a first visitor with no Tap met many buckets that can only say NO TAP. Nothing is hidden and every key still
 * works. A group needs a Tap when every one of its views does: one view that works in the page alone keeps its key bright.
 * The views below were found by opening each one in a browser with no Tap (2026-12-26); add a new view that is useless
 * without a Tap here.
 * Used by: src/app.ts.
 * Acronyms: IP (Internet Protocol), MOIP (Media over IP (Internet Protocol)).
 */
import { onTapVersion } from '../core/tap-version';
import { viewGroups } from './lower-unit-switcher';

/** The views that can do nothing without a Tap. The video and protocol buckets (vb…) are all control of the Tap, too. */
const NEEDS_TAP = new Set([
  'monitoring', 'ifb', 'loudspeakers', 'crossover', 'cinema', // MONITORING
  'filters', 'echo', 'shuffler', 'changeover', // FILTERS: inserts that run in the Tap
  'telephone', // INTERCOM: the telephone lines run in the Tap
  'assets', // RECORDING: the asset catalogue is in the Tap
  'compressor', 'level', 'trim', // DYNAMICS
  'reverb', 'longdelay', 'cld', // EFFECTS
  'anc', 'scte', // CAPTIONING
  'ndi', 'webrtc', 'codec', 'transportstream', // MOIP
  'mxlexplorer', 'pipeline', 'cbc', // MXL (Media eXchange Layer)
  'discovery', 'nmosexplorer', 'rpc', // NMOS (Networked Media Open Specifications)
  'distribution', 'mxl', // OUTPUTS
  'ltc', 'timeframe', 'timing', // SYNCH
  'obs', // VIDEO
]);

/** Tells if a view is useless without a Tap. */
const needsTap = (view: string): boolean => NEEDS_TAP.has(view) || view.startsWith('vb');

/** What the dim key says in its tooltip. */
const SAYS = 'Needs the Ward-Beck Audio Tap';
/** The class of the page once a Tap has answered. */
const ANSWERS = 'xtm-tap-answers';

/** Dims the keys of the groups that need a Tap, until one answers. Why: src/app.ts calls it once, after the footer is built. */
export function initialiseTapNeeded(): void {
  const groups = viewGroups().filter(([, views]) => views.length && views.every(needsTap)).map(([name]) => CSS.escape(name));
  const keys = groups.flatMap((name) => [`#footerViewMenu .fv-group[data-group="${name}"] > .fv-group-btn`, `.apk-side-group[data-group="${name}"] > .apk-side-key`]);
  const titled = () => document.querySelectorAll<HTMLElement>(keys.join(', '));
  document.head.append(Object.assign(document.createElement('style'), {
    id: 'xtm-tap-needed',
    textContent: `${keys.map((key) => `body:not(.${ANSWERS}) ${key}`).join(',\n')} { opacity: 0.5 !important; }`,
  }));
  titled().forEach((key) => { key.title = SAYS; });
  onTapVersion((state) => {
    if (!state || document.body.classList.contains(ANSWERS)) return;
    document.body.classList.add(ANSWERS);
    titled().forEach((key) => { if (key.title === SAYS) key.removeAttribute('title'); });
  });
}
