/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The revision of a module as the page shows it: its number, the build that carried it, the hours since, and how well it is
 * proven (XTM (Ward-Beck XTM console) #396).
 *
 * Why: the site has one version for everything. public/module-revisions.json (tools/module-revisions.mjs) has one revision
 * for each module, given by the deploy. The hours are worked out here, when they are shown, so they are never old.
 * Used by: module-board.ts (the GUIDE board), views/members/members-view.ts (the catalogue).
 */
import { escapeMarkup } from '../core/escape-markup';
import type { Card } from './board-meters';

/** What a check on the computer of the deploy passed for this revision: the version of the build, or the date of the run. */
interface Proven { build?: string; unit?: string; golden?: string; tap?: string }
/** One revision in the ledger; site, commit and build are null until a deploy carries it. */
export interface Revision { revision: number; hash: string; time: string; site: string | null; commit: string | null; build: number | null; proven: Proven }
/** The contents of module-revisions.json, as far as the page needs them. */
export interface Ledger { rules: { buildsForPoint: number }; builds: number; shared: { revisions: Revision[] }; modules: Record<string, { revisions: Revision[] }> }
/** The parts of a card that name it in the ledger. */
export type Named = Pick<Card, 'repo' | 'model' | 'name' | 'view' | 'foot'>;
/** One point of the build strength. */
export interface Point { name: string; given: boolean; why: string }

/** The key of a card in the ledger: the one of tools/module-revisions.mjs (revisionKey). */
export const revisionKey = (card: Named): string => [(card.repo ?? '').split('/').pop()!.replace(/\.WBSps\.ca$/, ''), card.model ?? '', card.name, card.view, [card.foot ?? ''].flat()[0]].join(' | ');

/** The revision of a card now, or null: no ledger, or a module that is not in it. */
export const revisionOf = (ledger: Ledger | null, card: Named | null): Revision | null => (card && ledger?.modules[revisionKey(card)]?.revisions[0]) || null;

/** The whole hours since the revision. */
export const hoursSince = (time: string, now = Date.now()): number => Math.max(0, Math.floor((now - Date.parse(time)) / 3_600_000));

/** The later deploys that the revision survived. */
export const survived = (ledger: Ledger, revision: Revision): number => (revision.build === null ? 0 : Math.max(0, ledger.builds - revision.build));

/** The five points of the build strength. A point is given only by a check that is recorded in the ledger for this revision. */
export function strengthOf(ledger: Ledger, revision: Revision): Point[] {
  const { proven } = revision, builds = survived(ledger, revision), wanted = ledger.rules.buildsForPoint;
  const point = (name: string, proof: string | undefined, what: string): Point => ({ name, given: !!proof, why: proof ? `${what}: passed (${proof})` : `${what}: not proven for this revision` });
  return [
    point('BUILD', proven.build, 'it builds'),
    point('TESTS', proven.unit, 'its unit tests'),
    point('FACE', proven.golden, 'its face against the golden snapshot'),
    point('TAP', proven.tap, 'it runs against the Audio Tap'),
    { name: 'TIME', given: builds >= wanted, why: `it survived ${builds} later builds (${wanted} give the point)` },
  ];
}

const given = (points: Point[]): string => `${points.filter((point) => point.given).length}/${points.length}`;

/** The revision in one line, for a small card: REV 3 · 12 h · 4/5. Empty when there is none. */
export function revisionLine(ledger: Ledger | null, card: Named): string {
  const revision = revisionOf(ledger, card);
  return ledger && revision ? `REV ${revision.revision} · ${hoursSince(revision.time)} h · ${given(strengthOf(ledger, revision))}` : '';
}

/** The revision of the open board: four values, and a mark for each point. */
export function revisionHtml(ledger: Ledger | null, card: Named | null): string {
  const revision = revisionOf(ledger, card);
  if (!ledger || !revision) return '';
  const points = strengthOf(ledger, revision), builds = survived(ledger, revision);
  const value = (label: string, text: string, title: string) => `<div title="${escapeMarkup(title)}"><dt>${escapeMarkup(label)}</dt><dd class="notranslate">${escapeMarkup(text)}</dd></div>`;
  return `<dl class="pcb-revision">${value('REVISION', String(revision.revision), `the files of this module: ${revision.hash}`)
    }${value('SINCE', `${hoursSince(revision.time)} h`, `hours since the last revision: ${revision.time}`)
    }${value('BUILT', revision.site ?? 'NOT YET', revision.site ? `site version ${revision.site}, commit ${revision.commit}` : 'no build carried this revision yet')
    }${value('STRENGTH', given(points), `the points that are proven; it survived ${builds} later builds`)
    }${value('SURVIVED', `${builds} ${builds === 1 ? 'BUILD' : 'BUILDS'}`, 'the later builds without a new revision')
    }</dl><ul class="pcb-points" aria-label="build strength">${points.map((point) => `<li class="${point.given ? 'given' : ''}" title="${escapeMarkup(point.why)}" aria-label="${escapeMarkup(point.why)}">${escapeMarkup(point.name)}</li>`).join('')}</ul>`;
}
