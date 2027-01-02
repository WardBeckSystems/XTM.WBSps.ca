/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The AIR SPACE bucket: the floors of the building, the drawing of them with each frequency where it is, and the list
 * that puts groups and performers on the floors.
 * Why: user, 2027-01-02: "a new bucket called Air Space. This is an overlay to the venue", "performers can be in venues".
 */
import { tell } from '../../src/app/ask';
import { escapeMarkup } from '../../src/core/escape-markup';
import { AirSpace } from './air-space';
import { bayHtml, moduleHtml, optionsHtml } from './face';
import { MOST_FLOORS, antennas, floors, newFloor, placeAll, placeOn, placedPerformers, repeatedFrequencies, saveAntennas, saveFloors, type Antenna, type Floor } from './floors';
import { CHANGED, findPerformer, groups, save, type PerformerGroup } from './store';
import { VENUES } from './venues';

/** The first tab has ten units: the drawing between its two lists. The other modules are on the second tab. */
const facesHtml = (): string => bayHtml(moduleHtml('FLOORS', 3, 'FLOORS', `
    <p>Each line is a venue, the top floor first. ACROSS and AHEAD put it beside a different venue: 1 is one venue further.</p>
    <div class="performer-table"><table><thead><tr><th>NAME</th><th>VENUE</th><th>FLOOR</th><th>ACROSS</th><th>AHEAD</th><th></th></tr></thead><tbody data-floors></tbody></table></div>
    <button type="button" class="wbs-key performer-key" data-add-floor>ADD VENUE</button>`, 'FLOORS')
  + moduleHtml('AIR', 5, 'AIR SPACE', `<canvas class="performer-air" role="img" aria-label="Air space"></canvas><p role="status"></p>`, 'AIR')
  + moduleHtml('ZONES', 2, 'ZONES', `
    <input type="search" data-zone-search placeholder="search" aria-label="Search">
    <div class="performer-table"><table><thead><tr><th>GROUP</th><th>VENUE</th></tr></thead><tbody data-zones></tbody></table></div>
    <button type="button" class="wbs-key performer-key" data-place-all>PLACE ALL</button>`, 'ZONES')
  + moduleHtml('ANTENNA', 3, 'ANTENNAS', `
    <label>NEW ANTENNA<input data-new-antenna maxlength="24" placeholder="name, then Enter"></label>
    <div class="performer-table"><table><tbody data-antennas></tbody></table></div>`, 'ANTENNAS')
  + moduleHtml('REPEATED', 5, 'SAME FREQUENCY', `
    <p>Each frequency that more than one performer has.</p>
    <div class="performer-table"><table><thead><tr><th>MHz</th><th>PERFORMERS</th></tr></thead><tbody data-repeated></tbody></table></div>`, 'REPEATED'));

const floorHtml = (floor: Floor, line: number, count: number): string => {
  const number = (field: 'level' | 'across' | 'ahead', step: number, label: string): string =>
    `<td><input type="number" data-floor-number="${escapeMarkup(field)}" step="${Number(step)}" value="${Number(floor[field])}" aria-label="${escapeMarkup(label)}"></td>`;
  return `<tr data-floor="${Number(line)}"><td><input data-floor-name value="${escapeMarkup(floor.name)}" maxlength="24" aria-label="Venue name"></td>
  <td><select data-floor-venue aria-label="Venue">${optionsHtml(VENUES, floor.venue)}</select></td>${number('level', 1, 'Floor')}${number('across', 0.5, 'Across')}${number('ahead', 0.5, 'Ahead')}
  <td><button type="button" class="wbs-key performer-key" data-floor-remove aria-label="Remove venue"${count > 1 ? '' : ' disabled'}>✕</button></td></tr>`;
};

/** The choices of a venue list, after a first choice that means no venue. */
const venueChoices = (none: string, building: Floor[]): [string, string][] => [['', none], ...building.map((floor): [string, string] => [floor.id, floor.name])];

const antennaHtml = (antenna: Antenna, place: number, building: Floor[]): string => `<tr data-antenna="${Number(place)}"><td>${escapeMarkup(antenna.name)}</td>
  <td><select data-antenna-floor aria-label="Venue of ${escapeMarkup(antenna.name)}">${optionsHtml(venueChoices('NOT PLACED', building), antenna.spot?.floor ?? '')}</select></td>
  <td><button type="button" class="wbs-key performer-key" data-antenna-remove aria-label="Remove antenna">✕</button></td></tr>`;

/** The lines of the groups that the search finds; the picked group shows its performers too. */
function zonesHtml(all: PerformerGroup[], building: Floor[], picked: string, search: string): string {
  const floorChoices = (none: string): [string, string][] => venueChoices(none, building);
  const wanted = search.toLowerCase(), has = (...texts: string[]): boolean => texts.some((text) => text.toLowerCase().includes(wanted));
  return all.map((group) => {
    const members = group.performers.filter((performer) => has(group.name, performer.name, performer.microphoneFrequency, performer.earFrequency));
    if (!members.length && !has(group.name)) return '';
    const open = group.name === picked;
    return `<tr class="performer-group-row" data-group="${escapeMarkup(group.name)}"><th><button type="button" class="wbs-key performer-key" data-zone aria-pressed="${open}">${escapeMarkup(group.name)} (${group.performers.length})</button></th>
      <th><select data-zone-floor aria-label="Floor of ${escapeMarkup(group.name)}">${optionsHtml(floorChoices('NOT PLACED'), group.spot?.floor ?? '')}</select></th></tr>${!open ? '' : members.map((performer) =>
      `<tr data-group="${escapeMarkup(group.name)}" data-performer="${escapeMarkup(performer.name)}"><td>${escapeMarkup(performer.microphoneFrequency || performer.earFrequency)} ${escapeMarkup(performer.name)}</td>
      <td><select data-zone-floor aria-label="Floor of ${escapeMarkup(performer.name)}">${optionsHtml(floorChoices('WITH THE GROUP'), performer.spot?.floor ?? '')}</select></td></tr>`).join('')}`;
  }).join('') || `<tr><td colspan="2">${all.length ? 'Nothing found.' : 'No groups yet. Use IMPORT or the EDITOR.'}</td></tr>`;
}

/** Does `change`; when the browser has no room to keep it, says so. */
function attempt(change: () => void): void {
  try { change(); } catch (failure) { void tell((failure as Error).message); window.dispatchEvent(new CustomEvent(CHANGED)); }
}

/** Draws the AIR SPACE bucket on `stage`. */
export function mountAirSpace(stage: HTMLElement): void {
  stage.innerHTML = facesHtml();
  const part = (selector: string): HTMLElement => stage.querySelector<HTMLElement>(selector)!;
  let picked = '', search = '';
  const pick = (group: string): void => { picked = group; draw(); };
  const airSpace = new AirSpace(stage.querySelector('canvas')!, {
    pick,
    move: ({ group, performer, antenna }, spot) => attempt(() => {
      if (antenna !== undefined) { editAntennas((list) => { list[antenna]!.spot = spot; }); return; }
      const all = groups(), placed = performer === undefined ? all.find((found) => found.name === group) : findPerformer(all, group, performer);
      if (placed) { placed.spot = spot; save(all); }
    }),
  });
  const editAntennas = (edit: (list: Antenna[]) => void): void => attempt(() => { const list = antennas(); edit(list); saveAntennas(list); });
  const drawZones = (): void => { part('[data-zones]').innerHTML = zonesHtml(groups(), floors(), picked, search); };
  function draw(): void {
    const all = groups(), building = floors(), masts = antennas(), repeated = repeatedFrequencies(all);
    part('[data-floors]').innerHTML = building.map((floor, line) => floorHtml(floor, line, building.length)).reverse().join('');
    part('[data-repeated]').innerHTML = [...repeated].map(([frequency, names]) => `<tr><th>${escapeMarkup(frequency)}</th><td>${escapeMarkup(names.join(', '))}</td></tr>`).join('') || '<tr><td>No frequency is used two times.</td></tr>';
    part('[data-add-floor]').toggleAttribute('disabled', building.length >= MOST_FLOORS);
    const count = all.reduce((sum, group) => sum + group.performers.length, 0);
    part('[role="status"]').textContent = `${placedPerformers(all, building).length} of ${count} performers placed in ${building.length} ${building.length === 1 ? 'venue' : 'venues'}.`;
    part('[data-antennas]').innerHTML = masts.map((antenna, place) => antennaHtml(antenna, place, building)).join('') || '<tr><td>No antennas.</td></tr>';
    drawZones();
    airSpace.show(all, building, masts, picked);
  }
  const editFloors = (control: HTMLElement, edit: (building: Floor[], line: number) => void): void => attempt(() => {
    const building = floors();
    edit(building, Number(control.closest<HTMLElement>('[data-floor]')?.dataset.floor));
    saveFloors(building);
  });
  const lineOf = (control: HTMLElement): number => Number(control.closest<HTMLElement>('[data-antenna]')!.dataset.antenna);
  const placeZone = (control: HTMLSelectElement): void => attempt(() => {
    const { group = '', performer } = control.closest<HTMLElement>('[data-group]')!.dataset, all = groups();
    const placed = performer === undefined ? all.find((found) => found.name === group) : findPerformer(all, group, performer);
    if (placed) { placeOn(placed, control.value); save(all); }
  });
  stage.addEventListener('change', (changeEvent) => {
    const control = changeEvent.target as HTMLInputElement;
    if ('floorName' in control.dataset) editFloors(control, (building, line) => { building[line]!.name = control.value.trim().toUpperCase() || building[line]!.name; });
    else if ('floorVenue' in control.dataset) editFloors(control, (building, line) => { building[line]!.venue = control.value; });
    else if (control.dataset.floorNumber) editFloors(control, (building, line) => { building[line]![control.dataset.floorNumber as 'level' | 'across' | 'ahead'] = Math.max(-50, Math.min(200, Number(control.value) || 0)); });
    else if ('newAntenna' in control.dataset) { const name = control.value.trim().toUpperCase(); control.value = ''; if (name) editAntennas((list) => { list.push({ name, spot: { floor: floors()[0]!.id, across: 0, ahead: 0 } }); }); }
    else if ('antennaFloor' in control.dataset) editAntennas((list) => placeOn(list[lineOf(control)]!, control.value));
    else if ('zoneFloor' in control.dataset) placeZone(changeEvent.target as HTMLSelectElement);
  });
  stage.addEventListener('input', (inputEvent) => {
    const control = inputEvent.target as HTMLInputElement;
    if ('zoneSearch' in control.dataset) { search = control.value.trim(); drawZones(); }
  });
  stage.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('button');
    if (!key) return;
    if ('zone' in key.dataset) { const name = key.closest<HTMLElement>('[data-group]')!.dataset.group!; pick(name === picked ? '' : name); }
    else if ('addFloor' in key.dataset) editFloors(key, (building) => { building.push(newFloor(building)); });
    else if ('floorRemove' in key.dataset) editFloors(key, (building, line) => { building.splice(line, 1); });
    else if ('antennaRemove' in key.dataset) editAntennas((list) => { list.splice(lineOf(key), 1); });
    else if ('placeAll' in key.dataset) attempt(() => { const made = placeAll(groups(), floors()); saveFloors(made.floors); save(made.all); });
  });
  window.addEventListener(CHANGED, draw);
  draw();
}
