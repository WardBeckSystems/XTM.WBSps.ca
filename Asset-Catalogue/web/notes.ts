/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * NOTES (the fourth module of the face): the review notes of the picked asset on its waveform, each at a sample.
 *
 * It lists them, writes one, answers one and closes one (GET and POST /api/catalogue/notes,
 * WBSps.ca-Site-building-tools #157). A note of a source of the recording shows too, at its place in this recording.
 * AT is the sample of a new note: a press on the waveform sets it, HERE takes the place of player 1, and a press on
 * the screen types it. A change names the revision that was read, so nobody is written over.
 *
 * Acronyms: UUID (Universally Unique Identifier).
 */
import { ask, addressOf, send } from './tap';
import { groupOf, keyIn, keyOf, keysOf, make, moduleOf, rowOf, screenIn, screenOf, show, WIDE } from './parts';
import { clockWords, lengthOf, newIdentifier } from './words';
import type { Panel, Shared } from './shared';

export const NOTE_ROWS = 5;
const ANSWER_ROWS = 2;

interface Place { sample: number; sample_rate: number; duration_samples?: number; certainty?: string; cut?: boolean }
interface NoteReply {
  asset: string; steps: number; revision: number; places: Place[]; reason: string | null;
  note: { identifier: string; text: string; state: string; answers?: { identifier: string; text: string }[] };
}
interface NotesReply { uuid: string; sample_rate: number; notes: NoteReply[]; cut_away: number; not_followed?: string[] }

/** One line of the list: the time, the state and the text. */
export function noteWords(note: NoteReply): string {
  const place = note.places[0];
  return `${place ? clockWords(place.sample, place.sample_rate) : '--:--:--'} ${note.note.state} ${note.note.text}`;
}

/** The whole of a note for the tooltip: what is special about its place. */
function noteTitle(note: NoteReply): string {
  const place = note.places[0];
  const marks = [
    place ? `sample ${place.sample}` : `place not known: ${note.reason ?? 'no reason given'}`,
    place?.certainty === 'nearest' ? 'nearest sample' : '', place?.cut ? 'a part of it is cut away' : '', note.steps ? 'from the source' : '',
  ];
  return [note.note.text, ...marks.filter(Boolean)].join(' · ');
}

export function notesPanel(shared: Shared): Panel {
  let reply: NotesReply | null = null;
  let offset = 0, chosen = '', at = 0;

  const wave = make('img', 'ac-wave', { alt: 'Waveform with the review notes', hidden: '' });
  wave.addEventListener('error', () => { wave.hidden = true; });
  const marks = make('div', 'ac-marks');
  const box = make('div', 'wbs-mod-meter ac-wave-box', { 'data-ac': 'note-place', title: 'Press: a new note goes at this place' }, [wave, marks]);
  const rows = Array.from({ length: NOTE_ROWS }, (_, place) => {
    const screen = screenOf(`note-${place}`, `Note ${place + 1}`, WIDE, 'note-pick');
    screen.dataset.acRow = String(place);
    return screen;
  });
  const element = moduleOf('NOTES', 'Asset Notes', 2, box,
    groupOf('NEW NOTE', rowOf('AT', screenOf('at', 'Sample of a new note', WIDE - 8, 'note-at')),
      keysOf(keyOf('HERE', 'note-here', 'AT becomes the place of player 1'), keyOf('WRITE', 'note-write', 'Type a note; it goes at AT'))),
    groupOf('NOTES', make('div', 'ac-list', { role: 'listbox', 'aria-label': 'Review notes' }, rows), screenOf('note-count', 'How many notes'),
      keysOf(keyOf('BACK', 'note-back', 'The notes before these'), keyOf('NEXT', 'note-next', 'The next notes'))),
    groupOf('PICKED NOTE', ...Array.from({ length: ANSWER_ROWS }, (_, place) => screenOf(`answer-${place}`, `Answer ${place + 1}`)),
      keysOf(keyOf('ANSWER', 'note-answer', 'Type an answer to the picked note'), keyOf('DONE', 'note-done', 'Close the picked note, or open it again'))));

  const rate = (): number => reply?.sample_rate || lengthOf(shared.picked?.asset?.entries ?? {})?.rate || 48000;
  /** The length of the recording in samples: declared, or what player 1 says. null: nobody knows, and no mark is drawn. */
  const length = (): number | null => lengthOf(shared.picked?.asset?.entries ?? {})?.samples ?? (shared.playhead?.last ? shared.playhead.last + 1 : null);
  const noteOf = (identifier: string): NoteReply | undefined => reply?.notes.find((note) => note.note.identifier === identifier);

  async function read(): Promise<void> {
    const uuid = shared.picked?.uuid;
    reply = null;
    if (!uuid || !shared.picked?.asset) return;
    const answer = await ask<NotesReply>(`/api/catalogue/notes?uuid=${encodeURIComponent(uuid)}`);
    if (answer.error) { shared.say(`NOTES: ${answer.error}`, 'dead'); return; }
    reply = { ...answer.body, notes: answer.body.notes ?? [] };
    if (!noteOf(chosen)) chosen = '';
  }
  /** Sends one change of the notes, reads them again, and says what the Tap refused. */
  async function act(body: Record<string, unknown>, done: string): Promise<void> {
    const answer = await send('/api/catalogue/notes', body);
    await read();
    if (answer.status === 409) shared.say('NOTE NOT CHANGED: SOMEBODY ELSE CHANGED OR ANSWERED IT. IT IS READ AGAIN', 'caution');
    else if (answer.error) shared.say(`NOTE: ${answer.error}`, 'dead');
    else shared.say(done);
    shared.paint();
  }
  const needsAsset = (): string | null => {
    if (shared.picked?.asset) return shared.picked.uuid;
    shared.say('PICK AN ASSET FIRST', 'caution');
    return null;
  };
  const needsNote = (): NoteReply | null => {
    const note = noteOf(chosen);
    if (!note) shared.say('PICK A NOTE FIRST', 'caution');
    return note ?? null;
  };
  const turn = (step: number): void => {
    const next = offset + step * NOTE_ROWS;
    if (next >= 0 && next < (reply?.notes.length ?? 0)) { offset = next; paint(); }
  };

  const actions: Panel['actions'] = {
    'note-place': (pressed, pressedAcross) => {
      const total = length();
      if (!total) { shared.say('THE LENGTH OF THE RECORDING IS NOT KNOWN: TYPE THE SAMPLE AT AT', 'caution'); return; }
      const bounds = pressed.getBoundingClientRect();
      const across = bounds.width > 0 ? (pressedAcross - bounds.left) / bounds.width : 0;
      at = Math.round(Math.max(0, Math.min(1, across)) * (total - 1));
      paint();
    },
    'note-at': async () => {
      const typed = await shared.type('SAMPLE OF THE NOTE', String(at), 12);
      if (!/^\d+$/.test(typed)) { shared.say('AT IS A WHOLE NUMBER OF SAMPLES', 'caution'); return; }
      at = Number(typed);
      paint();
    },
    'note-here': () => {
      if (!shared.playhead) { shared.say('PLAYER 1 DOES NOT HOLD THE PICKED ASSET: LOAD IT IN AUDITION', 'caution'); return; }
      at = shared.playhead.sample;
      paint();
    },
    'note-write': async () => {
      const uuid = needsAsset();
      if (!uuid) return;
      const text = await shared.type('NOTE', '', 64);
      if (text) await act({ action: 'add', uuid, note: { identifier: newIdentifier('note'), text, position: { sample: at, sample_rate: rate() } } }, 'NOTE KEPT');
    },
    'note-answer': async () => {
      const note = needsNote();
      if (!note) return;
      const text = await shared.type('ANSWER', '', 64);
      if (text) await act({ action: 'answer', uuid: note.asset, note: note.note.identifier, answer: { identifier: newIdentifier('answer'), text } }, 'ANSWER KEPT');
    },
    'note-done': async () => {
      const note = needsNote();
      if (!note) return;
      const state = note.note.state !== 'done' ? 'done' : note.note.answers?.length ? 'answered' : 'open';
      await act({ action: 'change', uuid: note.asset, note: note.note.identifier, state, revision: note.revision }, state === 'done' ? 'NOTE CLOSED' : 'NOTE OPEN AGAIN');
    },
    'note-pick': (pressed) => {
      const note = reply?.notes[offset + Number(pressed.dataset.acRow)];
      if (!note) return;
      chosen = note.note.identifier;
      if (note.places[0]) at = note.places[0].sample;
      paint();
    },
    'note-back': () => turn(-1),
    'note-next': () => turn(1),
  };

  /** Draws a mark for each note that has a place, across the waveform. */
  function paintMarks(): void {
    const total = length();
    const placed = total ? (reply?.notes ?? []).filter((note) => note.places[0]) : [];
    const drawn = JSON.stringify([total, at, chosen, placed.map((note) => [note.note.identifier, note.places[0]!.sample, note.note.state])]);
    if (marks.dataset.acDrawn === drawn) return;
    marks.dataset.acDrawn = drawn;
    const markOf = (sample: number, className: string, title: string): HTMLElement => {
      const mark = make('i', className, { title });
      mark.style.left = `${(Math.max(0, Math.min(1, sample / Math.max(1, total! - 1))) * 100).toFixed(3)}%`;
      return mark;
    };
    marks.replaceChildren(
      ...placed.map((note) => markOf(note.places[0]!.sample, `ac-mark${note.note.identifier === chosen ? ' ac-mark-picked' : ''}${note.note.state === 'done' ? ' ac-mark-done' : ''}`, noteTitle(note))),
      ...(total ? [markOf(at, 'ac-mark ac-mark-at', `AT: sample ${at}`)] : []));
  }

  function paint(): void {
    const address = shared.picked?.asset && shared.online ? addressOf(`/api/proxies/picture?uuid=${encodeURIComponent(shared.picked.uuid)}`) : '';
    if (wave.dataset.acAddress !== address) {
      wave.dataset.acAddress = address;
      wave.hidden = !address;
      if (address) wave.src = address; else wave.removeAttribute('src');
    }
    paintMarks();
    show(screenIn(element, 'at'), `${clockWords(at, rate())} SAMPLE ${at}`, shared.picked?.asset ? 'nominal' : 'off');
    const notes = reply?.notes ?? [];
    rows.forEach((screen, place) => {
      const note = notes[offset + place];
      show(screen, note ? noteWords(note) : '-', note && note.note.identifier === chosen ? 'nominal' : 'off');
      screen.setAttribute('aria-selected', String(!!note && note.note.identifier === chosen));
      if (note) screen.title = noteTitle(note);
    });
    const count = reply ? `${notes.length} NOTE${notes.length === 1 ? '' : 'S'}${reply.cut_away ? `, ${reply.cut_away} CUT AWAY` : ''}` : '-';
    show(screenIn(element, 'note-count'), count, notes.length ? 'nominal' : 'off');
    const note = noteOf(chosen), answers = note?.note.answers ?? [];
    for (let place = 0; place < ANSWER_ROWS; place += 1) {
      const more = place === ANSWER_ROWS - 1 && answers.length > ANSWER_ROWS ? ` +${answers.length - ANSWER_ROWS}` : '';
      show(screenIn(element, `answer-${place}`), answers[place] ? `ANSWER: ${answers[place]!.text}${more}` : place || !note ? '-' : 'NO ANSWER YET', answers[place] ? 'nominal' : 'off');
    }
    keyIn(element, 'note-done')!.textContent = note?.note.state === 'done' ? 'REOPEN' : 'DONE';
  }

  return { element, paint, actions, picked: read };
}
