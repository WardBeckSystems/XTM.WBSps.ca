/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The intercom definitions of XTM (Ward-Beck XTM console) as two sheets of the documentation: PANELS (what each panel of the production has on its
 * keys) and CREW (the groups, and who is at each position).
 *
 * Why: the user asked for it (user, 2026-12-25: "the crew and panel definitions shall be a part of the documentation …
 * what panel has what and the assignments shall be there, the groups and crew assignment as well").
 *
 * The panels are read from the programming that the matrix starts with (buildVenues), not from a copy of it, so a sheet
 * cannot say something that the matrix does not do. The production is the venue chosen in PLACEMENT.
 */

import { cut, svgText, inkLine } from './schematic-ink';
import type { Drawn } from './schematic-mixer';
import { crewEdited, crewGroups, crewNames, productionNow } from '../core/crew';
import { placeNow } from '../modules/venue/intercom-show';
import { buildVenues } from '../../SUB MODULE - COMS.WBSps.ca/SUB MODULE - Microcom-Simulator/src/local/demo';
import { Profile } from '../../SUB MODULE - COMS.WBSps.ca/SUB MODULE - Microcom-Simulator/src/local/profile';
import { KEY_LABELS, TERMINALS, FacilityConfiguration } from '../../SUB MODULE - COMS.WBSps.ca/SUB MODULE - Microcom-Simulator/src/local/config';
import { VENUES, CREW_PORT, FRONT_ROW } from '../../SUB MODULE - COMS.WBSps.ca/SUB MODULE - Microcom-Simulator/src/local/venues';
import { keyTarget } from '../../SUB MODULE - COMS.WBSps.ca/web/keys';
import { LINES } from '../../SUB MODULE - COMS.WBSps.ca/web/coms';
import { escapeMarkup } from '../core/escape-markup';

/** The programming of all productions, made once. Why: it is the same for the life of the window. */
let programmed: FacilityConfiguration[] | null = null;

/** Gives the production now: its number (from 0), its name and its programming; a pick with no venue of its own reads as the first. */
function production(): { number: number; name: string; configuration: FacilityConfiguration } {
  programmed ??= buildVenues(new Profile())[0];
  const [rack, key] = placeNow();
  const number = Math.max(0, VENUES.findIndex((venue) => venue.rack === rack && venue.key === key));
  return { number, name: VENUES[number]!.name, configuration: programmed[number]! };
}

/** A box with a heading line, as wide and as high as given. */
const box = (left: number, top: number, width: number, height: number, title: string) =>
  `<rect x="${left}" y="${top}" width="${width}" height="${height}" class="sc-box"/>` + inkLine(left, top + 24, left + width, top + 24) + svgText(left + 8, top + 17, escapeMarkup(title), 'sc-tiny sc-bold');

/** Draws the PANELS sheet: each of the panels of the production with its keys, then the other ports, then the XTM key faces. */
export function panelSheet(): Drawn {
  const { number, name, configuration } = production();
  const mnemonic = (port: number) => (configuration.mnemonic[port] ?? '').trim();
  const role = (port: number) => (configuration.desc[port] ?? '').replace(`${name} `, '');
  const panelPorts = Array.from({ length: 24 }, (_, index) => index + 1);
  const keysOf = (port: number) => KEY_LABELS[configuration.term[port]!]!.flatMap((label, slot) => {
    const target = configuration.keys[port]?.[slot]?.[0];
    return label && target ? [{ label, target }] : [];
  });
  const columns = 6, width = 390, gap = 16, left = 90, rowHeight = 14;
  const mostKeys = Math.max(...panelPorts.map((port) => keysOf(port).length));
  const height = 34 + Math.ceil(mostKeys / 2) * rowHeight;
  let markup = svgText(left, 74, `PANEL ASSIGNMENTS · PRODUCTION ${number + 1} · ${escapeMarkup(name)}`, 'sc-head');
  panelPorts.forEach((port, index) => {
    const panelLeft = left + (index % columns) * (width + gap), panelTop = 100 + Math.floor(index / columns) * (height + gap);
    markup += box(panelLeft, panelTop, width, height, cut(`PORT ${port} · ${mnemonic(port)} · ${role(port).toUpperCase()} · ${TERMINALS[configuration.term[port]!]![3]}`, 56));
    const keys = keysOf(port), perColumn = Math.ceil(keys.length / 2);
    keys.forEach((key, keyIndex) => {
      markup += svgText(panelLeft + 8 + (keyIndex < perColumn ? 0 : width / 2), panelTop + 38 + (keyIndex % perColumn) * rowHeight,
        `KEY ${key.label.padEnd(3)} ${escapeMarkup(mnemonic(key.target))} · ${escapeMarkup(cut(role(key.target).toUpperCase(), 14))}`, 'sc-tiny sc-mono');
    });
  });
  let top = 100 + 4 * (height + gap) + 20;
  const others = Array.from({ length: CREW_PORT - 25 }, (_, index) => index + 25);
  markup += box(left, top, 6 * width + 5 * gap, 34 + Math.ceil(others.length / columns) * rowHeight, 'TALENT, SUB MICROPHONE AND AUXILIARY · PORTS 25-34');
  others.forEach((port, index) => { markup += svgText(left + 8 + (index % columns) * (width + gap), top + 38 + Math.floor(index / columns) * rowHeight, `${port} ${escapeMarkup(mnemonic(port))} · ${escapeMarkup(role(port).toUpperCase())}`, 'sc-tiny sc-mono'); });
  top += 34 + Math.ceil(others.length / columns) * rowHeight + 24;
  // The key faces of this console: nine cells each, the lines and ALL unless a cell was given something else.
  const faces = (['LINE', 'PNL'] as const).flatMap((kind) => LINES.map((face) => ({ face: `${kind}${face}`, own: face })));
  const cells = [...LINES, 'ALL'] as const;
  markup += box(left, top, 6 * width + 5 * gap, 34 + faces.length * rowHeight, 'XTM KEY FACES · LINE n (M7887) AND PNL n (M7880) · KEYS 1-9 AS THEY ARE NOW');
  faces.forEach(({ face, own }, index) => {
    const faceTop = top + 38 + index * rowHeight;
    markup += svgText(left + 8, faceTop, face, 'sc-tiny sc-bold') + cells.map((cell, cellIndex) =>
      svgText(left + 120 + cellIndex * 250, faceTop, `${cellIndex + 1} ${escapeMarkup(keyTarget(face, cellIndex) || (cell === own ? 'PARTY' : cell === 'ALL' ? 'ALL' : `${face.replace(/\d+$/, '')}${cell}`))}`, 'sc-tiny sc-mono')).join('');
  });
  return { width: 2560, height: Math.max(1400, top + 34 + faces.length * rowHeight + 380), body: markup, notes: [
    `PRODUCTION = THE VENUE CHOSEN IN PLACEMENT (${name}). PANELS ARE PORTS 1-24 OF ITS PROGRAMMING AS THE MATRIX STARTS; EACH KEY TALKS AND LISTENS.`,
    'OF THE CREW, A PANEL HAS KEYS FOR THE CONTROL ROOM FRONT ROW ONLY. SHEET CREW LISTS EVERY POSITION.',
  ] };
}

/** Draws the CREW sheet: the groups of the production, each position with its port, its mnemonic and who is there. */
export function crewSheet(): Drawn {
  const { number, name } = production(), names = crewNames(), crewProduction = productionNow().name;
  const width = 770, gap = 30, left = 90, rowHeight = 20, height = 34 + 4 * rowHeight;
  let markup = svgText(left, 74, `CREW AND GROUPS · PRODUCTION ${number + 1} · ${escapeMarkup(crewProduction)}`, 'sc-head');
  let port = CREW_PORT;
  crewGroups().forEach((group, groupIndex) => {
    const groupLeft = left + (groupIndex % 3) * (width + gap), groupTop = 100 + Math.floor(groupIndex / 3) * (height + gap);
    markup += box(groupLeft, groupTop, width, height, `${crewProduction} · ${group.name}`);
    group.positions.filter((position) => position.title).forEach((position, index) => {
      const textTop = groupTop + 42 + index * rowHeight;
      markup += svgText(groupLeft + 8, textTop, `PORT ${port}`, 'sc-tiny sc-mono') + svgText(groupLeft + 90, textTop, escapeMarkup(position.mnemonic), 'sc-tiny sc-bold')
        + svgText(groupLeft + 170, textTop, escapeMarkup(position.title), 'sc-tiny') + svgText(groupLeft + 380, textTop, escapeMarkup(names[position.seat] ?? '—'), 'sc-tiny sc-bold')
        + svgText(groupLeft + width - 8, textTop, FRONT_ROW.includes(port - CREW_PORT) ? 'ON EVERY PANEL' : '', 'sc-tiny', 'end');
      port++;
    });
  });
  return { width: 2560, height: 1400, body: markup, notes: [
    `${crewEdited() ? 'ROWS AS EDITED (THE AUDIO TAP\'S MATRIX KEEPS THE BUILT-IN CREW). ' : ''}ONE CREW FOR EVERY VENUE; THE PRODUCTION IS THE VENUE CHOSEN IN PLACEMENT (${name}). PANEL GROUPS = THE CONTROL ROOM FRONT ROW, PORTS ${FRONT_ROW.map((index) => CREW_PORT + index).join(', ')}.`,
    'NAMES ARE THE TAPES OF INTERCOM → CREW. A CREW POSITION HAS NO AUDIO FLOW YET.',
  ] };
}
