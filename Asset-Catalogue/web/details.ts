/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * DETAILS (the second module of the face): one asset. Its waveform, its titles, people and descriptions, its format
 * and loudness, its state and holds, its tier and place, and what it was made from and made into.
 *
 * TITLE and DESCRIPTION are typed on the keyboard of the console and sent with the revision that was read, so two
 * people cannot write over each other (WBSps.ca-Site-building-tools #152, #161). A technical or a rights field is
 * shown locked, and a press on it says why. Which is which comes from the Tap (GET /api/catalogue, `data_types`).
 *
 * Acronyms: UUID (Universally Unique Identifier).
 */
import { addressOf, send } from './tap';
import { groupOf, keyIn, make, moduleOf, rowOf, screenIn, screenOf, show, WIDE } from './parts';
import { fileName, firstText, formatWords, loudnessWords, personWords, short, titleEntry, type Entry } from './words';
import type { Panel, Relative, Shared } from './shared';

const FIELD = WIDE - 8;
/** The fields that can be typed here: [data type, legend, title of the keyboard]. */
const TYPED = [['titles', 'TITLE', 'TITLE'], ['descriptions', 'DESCRIBED', 'DESCRIPTION']] as const;
/** The fields that are only shown: [data type, legend]. */
const SHOWN = [['formats', 'FORMAT'], ['loudness', 'LOUDNESS'], ['rights', 'RIGHTS']] as const;
const PEOPLE_ROWS = 2;

/** Why a field of this tier cannot be typed here. */
export function lockWords(legend: string, tier: string | undefined): string {
  if (tier === 'technical') return `${legend} IS LOCKED: A TECHNICAL FIELD CHANGES ONLY BY A PRIVILEGED ACTION WITH A REASON, ON THE COMPUTER OF THE TAP WITH ITS TOKEN`;
  if (tier === 'rights') return `${legend} IS LOCKED: A RIGHTS FIELD CHANGES ONLY BY A PRIVILEGED ACTION WITH A REASON, ON THE COMPUTER OF THE TAP WITH ITS TOKEN`;
  return `${legend} IS LOCKED: THE TAP DID NOT SAY THAT IT MAY BE EDITED`;
}

export function detailsPanel(shared: Shared): Panel {
  const wave = make('img', 'ac-wave', { alt: 'Waveform of the recording', hidden: '' });
  wave.addEventListener('error', () => { wave.hidden = true; });
  const lock = (name: string): HTMLElement => make('span', 'ac-lock', { 'data-ac-lock': name, hidden: '' }, ['LOCKED']);
  const fieldRow = (name: string, legend: string, action: string): HTMLElement => {
    const row = rowOf(legend, screenOf(name, legend, FIELD, action));
    row.querySelector('.ac-legend')!.append(lock(name));
    return row;
  };
  const element = moduleOf('DETAILS', 'Asset Details', 2,
    make('div', 'wbs-mod-meter ac-wave-box', {}, [wave]),
    screenOf('asset', 'Asset'),
    groupOf('DESCRIPTIVE', ...TYPED.map(([name, legend]) => fieldRow(name, legend, `edit-${name}`)),
      ...Array.from({ length: PEOPLE_ROWS }, (_, place) => rowOf(place ? '' : 'PEOPLE', screenOf(`people-${place}`, `Person ${place + 1}`, FIELD, 'people-list')))),
    groupOf('TECHNICAL AND RIGHTS', ...SHOWN.map(([name, legend]) => fieldRow(name, legend, `locked-${name}`))),
    groupOf('STATE', rowOf('STATE', screenOf('state', 'State', FIELD)), rowOf('HOLD', screenOf('hold', 'Legal hold', FIELD)), rowOf('PLACE', screenOf('place', 'Tier and place', FIELD))),
    groupOf('LINEAGE', rowOf('FROM', screenOf('ancestors', 'Made from', FIELD, 'lineage-ancestors')), rowOf('INTO', screenOf('descendants', 'Made into', FIELD, 'lineage-descendants'))));

  const entriesOf = (name: string): Entry[] => shared.picked?.asset?.entries[name] ?? [];
  const entryOf = (name: string): Entry | undefined => (name === 'titles' ? titleEntry(shared.picked?.asset?.entries ?? {}) : entriesOf(name)[0]);
  const editable = (name: string): boolean => shared.dataTypes[name]?.editable === true;

  /** Types one text of a title or a description and sends it with the revision that was read. */
  async function edit(name: (typeof TYPED)[number][0], legend: string, title: string): Promise<void> {
    const asset = shared.picked?.asset;
    if (!asset) { shared.say('PICK AN ASSET FIRST', 'caution'); return; }
    if (!editable(name)) { shared.say(lockWords(legend, shared.dataTypes[name]?.tier), 'caution'); return; }
    const entry = entryOf(name), before = firstText(entry);
    const text = await shared.type(title, before, 64);
    if (!text || text === before) return;
    const kept = Array.isArray(entry?.value.texts) ? (entry.value.texts as Record<string, unknown>[]) : [];
    const texts = [{ ...kept[0], text }, ...kept.slice(1)];
    const change = entry
      ? { action: 'change', entry_id: entry.entry_id, value: { ...entry.value, texts } }
      : { action: 'add', data_type: name, value: name === 'titles' ? { kind: 'main', texts } : { texts } };
    const answer = await send('/api/catalogue', { ...change, uuid: asset.uuid, revision: asset.revision, source: { kind: 'operator' } });
    await shared.reload();
    if (answer.status === 409) shared.say(`${legend} NOT CHANGED: SOMEBODY ELSE CHANGED THE ASSET. IT IS READ AGAIN; TYPE IT AGAIN`, 'caution');
    else if (answer.error) shared.say(`${legend} NOT CHANGED: ${answer.error}`, 'dead');
    else shared.say(`${legend} KEPT`);
  }

  /** Opens the list of what the asset was made from, or made into; a pick goes to that asset. */
  async function relatives(pressed: HTMLElement, side: 'ancestors' | 'descendants', label: string): Promise<void> {
    const list: Relative[] = shared.picked?.lineage?.[side] ?? [];
    if (!list.length) { shared.say(`${label}: NOTHING ON RECORD`, 'caution'); return; }
    const choices = list.map((relative) => ({
      value: relative.uuid, label: `${short(relative.uuid)} ${relative.steps} STEP${relative.steps === 1 ? '' : 'S'}`,
      disabled: !relative.in_catalogue, title: relative.in_catalogue ? relative.uuid : `${relative.uuid}: not in the catalogue`,
    }));
    await shared.pick(await shared.choose(pressed, label, choices, ''));
  }

  const actions: Panel['actions'] = {
    'people-list': async (pressed) => {
      const people = entriesOf('people');
      if (people.length) await shared.choose(pressed, 'PEOPLE', people.map((person, place) => ({ value: String(place), label: personWords(person) })), '');
    },
    'lineage-ancestors': (pressed) => relatives(pressed, 'ancestors', 'MADE FROM'),
    'lineage-descendants': (pressed) => relatives(pressed, 'descendants', 'MADE INTO'),
  };
  for (const [name, legend, title] of TYPED) actions[`edit-${name}`] = () => edit(name, legend, title);
  for (const [name, legend] of SHOWN) actions[`locked-${name}`] = () => shared.say(lockWords(legend, shared.dataTypes[name]?.tier), 'caution');

  function paintFields(): void {
    for (const [name, legend] of TYPED) {
      const text = firstText(entryOf(name));
      show(screenIn(element, name), text || 'NOT DECLARED', text ? 'nominal' : 'off');
      keyIn(element, `edit-${name}`)?.setAttribute('aria-disabled', String(!editable(name)));
      element.querySelector<HTMLElement>(`[data-ac-lock=${JSON.stringify(name)}]`)!.hidden = editable(name);
      if (!editable(name)) screenIn(element, name)!.title = lockWords(legend, shared.dataTypes[name]?.tier);
    }
    const people = entriesOf('people');
    for (let place = 0; place < PEOPLE_ROWS; place += 1) {
      const more = place === PEOPLE_ROWS - 1 && people.length > PEOPLE_ROWS ? ` +${people.length - PEOPLE_ROWS}` : '';
      show(screenIn(element, `people-${place}`), people[place] ? `${personWords(people[place]!)}${more}` : place ? '-' : 'NOT DECLARED', people[place] ? 'nominal' : 'off');
    }
    const words: Record<string, string> = {
      formats: formatWords(entriesOf('formats')[0]), loudness: loudnessWords(entriesOf('loudness')[0]),
      rights: entriesOf('rights').length ? `${entriesOf('rights').length} ON RECORD` : 'NOT DECLARED',
    };
    for (const [name, legend] of SHOWN) {
      show(screenIn(element, name), words[name]!, entriesOf(name).length ? 'nominal' : 'off');
      screenIn(element, name)!.setAttribute('aria-disabled', 'true');
      screenIn(element, name)!.title = `${words[name]} · ${lockWords(legend, shared.dataTypes[name]?.tier)}`;
      element.querySelector<HTMLElement>(`[data-ac-lock=${JSON.stringify(name)}]`)!.hidden = false;
    }
  }

  function paintState(): void {
    const { lifecycle, address, lineage } = shared.picked ?? { lifecycle: null, address: null, lineage: null };
    show(screenIn(element, 'state'), lifecycle ? (lifecycle.state ?? 'NOBODY DECLARED ONE').replace(/_/g, ' ') : '-', lifecycle?.state ? 'nominal' : 'off');
    show(screenIn(element, 'hold'), lifecycle ? (lifecycle.held ? `HELD: ${lifecycle.reason ?? 'no reason given'}` : 'NOT HELD') : '-', lifecycle?.held ? 'caution' : lifecycle ? 'nominal' : 'off');
    const place = address?.files[0];
    const placeWords = !address ? '-' : place ? `${place.tier ? `${place.tier}: ` : ''}${fileName(place.path)}` : `${address.state}${address.reason ? `: ${address.reason}` : ''}`;
    show(screenIn(element, 'place'), placeWords, !address ? 'off' : place ? 'nominal' : address.state === 'away' ? 'caution' : 'dead');
    if (place) screenIn(element, 'place')!.title = `${address!.state}: ${address!.files.map((file) => file.path).join(' · ')}`;
    for (const side of ['ancestors', 'descendants'] as const) {
      const list = lineage?.[side];
      show(screenIn(element, side), list ? (list.length ? `${list.length} RECORDING${list.length === 1 ? '' : 'S'}${lineage?.complete === false ? ' AND MORE' : ''}` : 'NONE') : '-', list?.length ? 'nominal' : 'off');
    }
  }

  function paint(): void {
    const picked = shared.picked;
    const address = picked?.asset && shared.online ? addressOf(`/api/proxies/picture?uuid=${encodeURIComponent(picked.uuid)}`) : '';
    if (wave.dataset.acAddress !== address) {
      wave.dataset.acAddress = address;
      wave.hidden = !address;
      if (address) wave.src = address; else wave.removeAttribute('src');
    }
    show(screenIn(element, 'asset'), picked ? (picked.asset ? `${short(picked.uuid)} ${picked.asset.role} REVISION ${picked.asset.revision}` : `${short(picked.uuid)} NOT IN THE CATALOGUE`) : 'PICK A TAKE IN ASSETS', picked?.asset ? 'nominal' : picked ? 'dead' : 'off');
    if (picked) screenIn(element, 'asset')!.title = picked.uuid;
    paintFields();
    paintState();
  }

  return { element, paint, actions };
}
