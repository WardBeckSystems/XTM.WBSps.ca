/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * ASSETS (the first module of the face): the question, the ranked takes, and why each one was found.
 *
 * It asks GET /api/catalogue/takes with the words, the category, the tempo and the key (WBSps.ca-Site-building-tools
 * #151). With an empty question it lists the assets, the last changed one first (GET /api/catalogue?assets=).
 * The status line of the whole face is on this module.
 *
 * Acronyms: UUID (Universally Unique Identifier).
 */
import { ask } from './tap';
import { groupOf, keyIn, keyOf, keysOf, make, moduleOf, rowOf, screenIn, screenOf, show, WIDE } from './parts';
import { reasonWords, short, type Reason } from './words';
import type { Audition, Panel, Shared } from './shared';

/** The lines of the list. */
export const TAKE_ROWS = 8;
const WHY_ROWS = 3;
/** The parts of the question: [name in the request, legend, title of the keyboard, characters]. */
const PARTS = [['words', 'WORDS', 'FIND WORDS', 48], ['category', 'CATEGORY', 'CATEGORY', 32], ['tempo', 'TEMPO', 'TEMPO IN BEATS A MINUTE', 6], ['key', 'KEY', 'MUSICAL KEY', 10]] as const;
type Part = (typeof PARTS)[number][0];

interface Row { uuid: string; words: string; reasons: string[]; audition: Audition | null }
interface TakesReply { count: number; takes: { uuid: string; grade: number; title: string | null; reasons: Reason[]; audition: Audition }[] }
interface AssetsReply { assets: { uuid: string; role: string; revision: number; changed_at: string }[] }

export function findPanel(shared: Shared): Panel {
  const question: Record<Part, string> = { words: '', category: '', tempo: '', key: '' };
  let rows: Row[] = [], count = 0, offset = 0;

  const takeScreens = Array.from({ length: TAKE_ROWS }, (_, place) => {
    const screen = screenOf(`take-${place}`, `Take ${place + 1}`, WIDE, 'find-pick');
    screen.dataset.acRow = String(place);
    return screen;
  });
  const element = moduleOf('ASSETS', 'Assets', 2,
    screenOf('says', 'Status'),
    groupOf('FIND', ...PARTS.map(([name, legend]) => rowOf(legend, screenOf(`find-${name}`, legend, WIDE - 8, `find-type-${name}`))),
      keysOf(keyOf('FIND', 'find-run', 'Ask the Audio Tap again'), keyOf('CLEAR', 'find-clear', 'Empty the question: the list is then every asset, the last changed one first'))),
    groupOf('TAKES', make('div', 'ac-list', { role: 'listbox', 'aria-label': 'Found takes' }, takeScreens),
      keysOf(keyOf('BACK', 'find-back', 'The takes before these'), keyOf('NEXT', 'find-next', 'The next takes')), screenOf('find-count', 'Which takes of how many')),
    groupOf('WHY', ...Array.from({ length: WHY_ROWS }, (_, place) => screenOf(`why-${place}`, `Reason ${place + 1}`))));

  /** Asks the Tap for this page of the list. */
  async function read(): Promise<void> {
    const asked = PARTS.map(([name]) => [name, question[name]] as [string, string]).filter(([, value]) => value);
    if (asked.length) {
      const query = new URLSearchParams([...asked, ['limit', String(TAKE_ROWS)], ['offset', String(offset)]]);
      const answer = await ask<TakesReply>(`/api/catalogue/takes?${query}`);
      if (answer.error) { shared.say(answer.error, 'dead'); return; }
      count = answer.body.count ?? 0;
      rows = (Array.isArray(answer.body.takes) ? answer.body.takes : []).map((take) => ({
        uuid: take.uuid, audition: take.audition ?? null, reasons: (take.reasons ?? []).map(reasonWords),
        words: `${Math.round(take.grade * 100)}% ${take.title ?? short(take.uuid)}`,
      }));
    } else {
      const answer = await ask<AssetsReply>(`/api/catalogue?assets=${offset}&limit=${TAKE_ROWS}`);
      if (answer.error) { shared.say(answer.error, 'dead'); return; }
      count = shared.assets;
      rows = (Array.isArray(answer.body.assets) ? answer.body.assets : []).map((asset) => ({
        uuid: asset.uuid, audition: null, words: `${short(asset.uuid)} ${asset.role}`,
        reasons: ['NO QUESTION: NEWEST FIRST', `CHANGED ${asset.changed_at}`, `REVISION ${asset.revision}`],
      }));
    }
    shared.paint();
  }
  const turn = (step: number): void => {
    const next = offset + step * TAKE_ROWS;
    if (next < 0 || (step > 0 && rows.length < TAKE_ROWS)) return;
    offset = next;
    void read();
  };

  const actions: Panel['actions'] = {
    'find-run': () => read(),
    'find-clear': () => { for (const [name] of PARTS) question[name] = ''; offset = 0; return read(); },
    'find-back': () => turn(-1),
    'find-next': () => turn(1),
    'find-pick': (pressed) => {
      const row = rows[Number(pressed.dataset.acRow)];
      if (row) return shared.pick(row.uuid, row.audition);
    },
  };
  for (const [name, , title, maximum] of PARTS) {
    actions[`find-type-${name}`] = async () => {
      question[name] = await shared.type(title, question[name], maximum);
      offset = 0;
      await read();
    };
  }

  function paint(): void {
    for (const [name] of PARTS) show(screenIn(element, `find-${name}`), question[name] || '-', question[name] ? 'nominal' : 'off');
    const chosen = rows.find((row) => row.uuid === shared.picked?.uuid);
    takeScreens.forEach((screen, place) => {
      const row = rows[place];
      show(screen, row?.words ?? '-', row && row === chosen ? 'nominal' : 'off');
      screen.setAttribute('aria-selected', String(!!row && row === chosen));
      if (row) screen.title = `${row.uuid} · ${row.reasons.join(' · ')}`;
    });
    show(screenIn(element, 'find-count'), rows.length ? `${offset + 1}-${offset + rows.length} OF ${count}` : shared.online ? 'NOTHING FOUND' : '-', rows.length ? 'nominal' : 'off');
    for (let place = 0; place < WHY_ROWS; place += 1) show(screenIn(element, `why-${place}`), chosen?.reasons[place] ?? '-', chosen?.reasons[place] ? 'nominal' : 'off');
    for (const action of ['find-back', 'find-next']) (keyIn(element, action) as HTMLButtonElement).disabled = !shared.online || (action === 'find-back' ? offset === 0 : rows.length < TAKE_ROWS);
  }

  return { element, paint, actions, refresh: read };
}
