/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * UNREGISTERED (the fifth module of the face): the audio files in the media folders of the Audio Tap that the
 * catalogue does not know, and REGISTER for the picked one (GET and POST /api/catalogue/unregistered,
 * WBSps.ca-Site-building-tools #141). Nothing here deletes, moves or changes a file.
 *
 * Acronyms: UUID (Universally Unique Identifier).
 */
import { ask, send } from './tap';
import { groupOf, keyIn, keyOf, keysOf, make, moduleOf, screenIn, screenOf, show, WIDE } from './parts';
import { bytesWords, fileName, short } from './words';
import type { Panel, Shared } from './shared';

export const FILE_ROWS = 8;

interface FileReply { path: string; folder: string; bytes: number; uuid: string | null; in_catalogue: boolean }
interface UnregisteredReply { files: FileReply[]; count: number; complete: boolean; being_recorded?: number | unknown[]; not_read?: unknown[] }

export function unregisteredPanel(shared: Shared): Panel {
  let reply: UnregisteredReply | null = null;
  let offset = 0, chosen = '';

  const rows = Array.from({ length: FILE_ROWS }, (_, place) => {
    const screen = screenOf(`file-${place}`, `File ${place + 1}`, WIDE, 'file-pick');
    screen.dataset.acRow = String(place);
    return screen;
  });
  const element = moduleOf('UNREGISTERED', 'Unregistered Files', 2,
    screenOf('file-count', 'How many files'),
    groupOf('FILES', make('div', 'ac-list', { role: 'listbox', 'aria-label': 'Unregistered files' }, rows),
      keysOf(keyOf('BACK', 'file-back', 'The files before these'), keyOf('NEXT', 'file-next', 'The next files'))),
    groupOf('PICKED FILE', screenOf('file-folder', 'Folder of the picked file'), screenOf('file-facts', 'Size and identity of the picked file'),
      keysOf(keyOf('LOOK', 'file-look', 'Ask the Tap to look in its folders again'), keyOf('REGISTER', 'file-register', 'Put the picked file into the catalogue. A file with no UUID gets one in a record beside it; the file is not changed'))));

  async function read(): Promise<void> {
    const answer = await ask<UnregisteredReply>(`/api/catalogue/unregistered?limit=${FILE_ROWS}&offset=${offset}`);
    if (answer.error) { reply = null; shared.say(`UNREGISTERED: ${answer.error}`, 'dead'); return; }
    reply = { ...answer.body, files: answer.body.files ?? [] };
    if (!reply.files.some((file) => file.path === chosen)) chosen = '';
    shared.paint();
  }
  const turn = (step: number): void | Promise<void> => {
    const next = offset + step * FILE_ROWS;
    if (next < 0 || (step > 0 && (reply?.files.length ?? 0) < FILE_ROWS)) return;
    offset = next;
    return read();
  };
  async function register(): Promise<void> {
    const file = reply?.files.find((each) => each.path === chosen);
    if (!file) { shared.say('PICK A FILE FIRST', 'caution'); return; }
    const answer = await send<{ uuid?: string }>('/api/catalogue/unregistered', { path: file.path });
    if (answer.error) { shared.say(`NOT REGISTERED: ${answer.error}`, 'dead'); return; }
    await read();
    shared.say(`REGISTERED ${fileName(file.path)}`);
    if (answer.body.uuid) await shared.pick(answer.body.uuid);
  }

  const actions: Panel['actions'] = {
    'file-look': () => read(),
    'file-back': () => turn(-1),
    'file-next': () => turn(1),
    'file-register': register,
    'file-pick': (pressed) => {
      chosen = reply?.files[Number(pressed.dataset.acRow)]?.path ?? '';
      paint();
    },
  };

  function paint(): void {
    const files = reply?.files ?? [];
    const count = reply ? `${reply.count} FILE${reply.count === 1 ? '' : 'S'}${reply.complete ? '' : ' AND MORE'}${reply.not_read?.length ? `, ${reply.not_read.length} NOT READ` : ''}` : '-';
    show(screenIn(element, 'file-count'), count, !reply ? 'off' : reply.complete && !reply.not_read?.length ? 'nominal' : 'caution');
    rows.forEach((screen, place) => {
      const file = files[place];
      show(screen, file ? fileName(file.path) : '-', file && file.path === chosen ? 'nominal' : 'off');
      screen.setAttribute('aria-selected', String(!!file && file.path === chosen));
      if (file) screen.title = file.path;
    });
    const file = files.find((each) => each.path === chosen);
    show(screenIn(element, 'file-folder'), file ? file.folder : '-', file ? 'nominal' : 'off');
    const facts = file ? `${bytesWords(file.bytes)} ${file.uuid ? short(file.uuid) : 'NO UUID'}${file.in_catalogue ? ' ASSET KNOWN' : ''}` : '-';
    show(screenIn(element, 'file-facts'), facts, file ? 'nominal' : 'off');
    (keyIn(element, 'file-back') as HTMLButtonElement).disabled = !shared.online || offset === 0;
    (keyIn(element, 'file-next') as HTMLButtonElement).disabled = !shared.online || files.length < FILE_ROWS;
  }

  return { element, paint, actions, refresh: read };
}
