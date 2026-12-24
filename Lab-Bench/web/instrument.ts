/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A LAB TEST BENCH face bound to its instrument through the lab host's instrument API (Application Programming
 * Interface; LAB/API.md of github.com/WardBeckSystems/APK.audio): the address box, the identity and error line, the
 * keys and knobs of the controls the instrument reports, and its readings.
 *
 * With no host, or with no controls, the blank face stays as index.ts drew it. The face knows no instrument's
 * controls: it draws what the answer lists. A value is sent only by a press or a change made by hand: nothing is sent
 * when the face is drawn or polled, so a power output never switches on by itself.
 *
 * Why a separate file: index.ts draws the blank panels; this file is the only one that talks to the host.
 */
import { elmaKnobSvg } from '../../src/modules/insert-rack';
import { shownEvery } from '../../src/modules/visible-loop';

const HOST = 'http://127.0.0.1:8791/api/lab/instruments';
const POLL_MILLISECONDS = 1500;
/** A request that has no answer after this time is given up. */
const ANSWER_MILLISECONDS = 8000;
const NO_VALUE = '- - . - - -';

interface Control { id: string; label: string; kind: 'choice' | 'number' | 'action'; choices?: string[] | null; minimum?: number | null; maximum?: number | null; unit?: string | null }
interface Reading { id: string; label: string; unit: string | null; value: number | string | null }
interface Answer { model: string; address: string; connected: boolean; identity: string | null; error: string | null; controls: Control[]; readings: Reading[] }

const escapeText = (value: string): string => value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The address box and the two lines under it, for the top of the screen module. */
export const addressHtml = (title: string): string =>
  `<form class="bench-address"><input type="text" name="address" spellcheck="false" autocomplete="off" placeholder="tcp:host:port · usb:/dev/usbtmc0 · gpib:0:22" aria-label="${escapeText(title)} address" disabled>
    <button type="submit" class="wbs-key bench-connect" disabled>CONNECT</button></form>
    <div class="bench-identity" role="status">LOOKING FOR THE LAB HOST</div><div class="bench-error" role="alert"></div>`;

/** Gives the HTML (HyperText Markup Language) of one control; `place` is its place in the list of controls. */
function controlHtml(control: Control, place: number): string {
  const label = escapeText(control.label), unit = escapeText(control.unit ?? '');
  const key = (words: string, attributes: string): string =>
    `<button type="button" class="wbs-key bench-key bench-live" data-control="${place}" ${attributes}>${escapeText(words)}</button>`;
  const body = control.kind === 'choice'
    ? `<div class="bench-keys">${(control.choices ?? []).map((choice) => key(choice, `data-choice="${escapeText(choice)}" aria-pressed="false"`)).join('')}</div>`
    : control.kind === 'action'
      ? `<div class="bench-keys">${key(control.label, '')}</div>`
      : `<div class="bench-knob"><div class="wr-pan" style="--rot:-135deg"><span class="wr-elma ir-knob">${elmaKnobSvg('white')}</span>
          <input type="range" class="wr-mix-pan bench-live" data-control="${place}" min="${control.minimum ?? 0}" max="${control.maximum ?? 1}" step="${((control.maximum ?? 1) - (control.minimum ?? 0)) / 1000 || 'any'}" value="${control.minimum ?? 0}" aria-label="${label}" title="${label}: ${control.minimum} to ${control.maximum} ${unit}"></div>
          <span class="bench-set"><input type="number" class="bench-live" data-control="${place}" min="${control.minimum ?? ''}" max="${control.maximum ?? ''}" step="any" placeholder="—" aria-label="${label} value"><b>${unit}</b></span></div>`;
  return `<div class="wbs-mod-grp" data-title="${label}">${body}</div>`;
}

const readingHtml = (reading: Reading): string =>
  `<div class="bench-readout"><span class="bench-label">${escapeText(reading.label)}</span><output>${NO_VALUE}</output><b>${escapeText(reading.unit ?? '')}</b></div>`;

/**
 * Binds the face on `stage` to the instrument `id`, and polls it while the stage shows. `controlModule` gives the HTML
 * of the module that holds the live controls in place of the blank control modules.
 */
export function bind(stage: HTMLElement, id: string, controlModule: (body: string) => string): void {
  const bay = stage.querySelector<HTMLElement>('.bench-bay')!;
  const screenModule = bay.firstElementChild as HTMLElement;
  const blankModules = [...bay.children].slice(1) as HTMLElement[];
  const form = stage.querySelector<HTMLFormElement>('.bench-address')!;
  const box = form.querySelector('input')!, connect = form.querySelector('button')!;
  const identity = stage.querySelector<HTMLElement>('.bench-identity')!, errorLine = stage.querySelector<HTMLElement>('.bench-error')!;
  const nothing = stage.querySelector<HTMLElement>('.bench-nothing')!;
  const blankReadouts = screenModule.querySelector<HTMLElement>('.bench-readouts');

  let controls: Control[] = [], controlsDrawn = '', readingsDrawn = '', addressShown = '';
  let liveModule: HTMLElement | null = null, liveReadouts: HTMLElement | null = null;
  /** The host's refusal of the last thing sent; a poll must not wipe it. */
  let refusal = '';
  /** Answers are taken in the order of their requests: a late answer to an older request is dropped. */
  let requested = 0, taken = 0, waiting = 0;

  /** Puts out the lit keys and empties the number boxes: they are of another instrument, or of a lost one. */
  const forgetSent = (): void => {
    liveModule?.querySelectorAll('.bench-key.active').forEach((key) => { key.classList.remove('active'); key.setAttribute('aria-pressed', 'false'); });
    liveModule?.querySelectorAll<HTMLInputElement>('input[type="number"]').forEach((number) => { number.value = ''; });
  };

  const drawControls = (next: Control[]): void => {
    const drawing = JSON.stringify(next);
    if (drawing === controlsDrawn) return;
    controlsDrawn = drawing;
    controls = next;
    liveModule?.remove();
    liveModule = null;
    blankModules.forEach((module) => { module.style.display = next.length ? 'none' : ''; });
    if (!next.length) return;
    bay.insertAdjacentHTML('beforeend', controlModule(`<div class="bench-controls">${next.map(controlHtml).join('')}</div>`));
    liveModule = bay.lastElementChild as HTMLElement;
  };

  const drawReadings = (readings: Reading[]): void => {
    const drawing = JSON.stringify(readings.map((reading) => [reading.id, reading.label, reading.unit]));
    if (drawing !== readingsDrawn) {
      readingsDrawn = drawing;
      liveReadouts?.remove();
      liveReadouts = null;
      if (blankReadouts) blankReadouts.style.display = readings.length ? 'none' : '';
      if (readings.length) {
        liveReadouts = document.createElement('div');
        liveReadouts.className = `bench-readouts bench-live-readouts${blankReadouts ? '' : ' bench-under-screen'}`;
        liveReadouts.innerHTML = readings.map(readingHtml).join('');
        screenModule.querySelector('.wbs-mod-does')!.before(liveReadouts);
      }
    }
    liveReadouts?.querySelectorAll('output').forEach((output, place) => { output.textContent = String(readings[place].value ?? NO_VALUE); });
  };

  /** Puts the face back to blank: no host, or a host with no such instrument. */
  const blank = (words: string): void => {
    drawControls([]);
    drawReadings([]);
    identity.textContent = words;
    identity.title = '';
    errorLine.textContent = refusal = '';
    nothing.textContent = 'NOT CONNECTED';
    nothing.style.display = '';
    box.disabled = connect.disabled = true;
  };

  const show = (answer: Answer): void => {
    box.disabled = connect.disabled = false;
    if (answer.address !== addressShown) {
      forgetSent();
      // Typed words that are not sent yet stay in the box.
      if (box.value === addressShown) box.value = answer.address ?? '';
      addressShown = answer.address;
    }
    identity.textContent = answer.identity || (answer.connected ? `${answer.model} · NO IDENTITY` : 'NO INSTRUMENT');
    identity.title = answer.model;
    errorLine.textContent = refusal || answer.error || '';
    nothing.textContent = 'NOT CONNECTED';
    nothing.style.display = answer.connected ? 'none' : '';
    drawControls(answer.controls ?? []);
    drawReadings(answer.readings ?? []);
    liveModule?.querySelectorAll<HTMLInputElement | HTMLButtonElement>('.bench-live').forEach((element) => { element.disabled = !answer.connected; });
    if (!answer.connected) forgetSent();
  };

  /** Asks the host and shows its answer. Gives true when the host took the request. `body` makes it a POST. */
  const ask = async (path: string, body?: object): Promise<boolean> => {
    const sequence = ++requested;
    waiting++;
    try {
      const response = await fetch(`${HOST}/${id}${path}`, {
        cache: 'no-store', signal: AbortSignal.timeout(ANSWER_MILLISECONDS),
        ...(body && { method: 'POST', headers: { 'X-Lab-Manager': '1' }, body: JSON.stringify(body) }),
      });
      const answer = await response.json() as Answer & { error?: string };
      if (body) refusal = response.ok ? '' : answer.error || `REFUSED (${response.status})`;
      if (sequence < taken) return response.ok;
      taken = sequence;
      if (response.ok && Array.isArray(answer.controls)) show(answer);
      else if (body) errorLine.textContent = refusal;
      else blank(`THE LAB HOST HAS NO INSTRUMENT HERE (${response.status})`);
      return response.ok;
    } catch {
      if (sequence >= taken) { taken = sequence; blank('NO LAB HOST ON THIS COMPUTER'); }
      return false;
    } finally {
      waiting--;
    }
  };

  form.addEventListener('submit', (submitEvent) => {
    submitEvent.preventDefault();
    const address = box.value.trim();
    if (!address) return;
    forgetSent();
    void ask('/address', { address });
  });
  stage.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLButtonElement>('button.bench-live');
    // Only a press by hand (pointer or keyboard): a click made by a script sends nothing.
    if (!key || !clickEvent.isTrusted) return;
    const control = controls[Number(key.dataset.control)];
    void ask('/set', { control: control.id, ...(control.kind === 'choice' && { value: key.dataset.choice }) }).then((accepted) => {
      if (!accepted || control.kind !== 'choice') return;
      // The API reports no setting of a control: the lit key is the last one sent from this face.
      key.parentElement!.querySelectorAll('.bench-key').forEach((other) => { other.classList.toggle('active', other === key); other.setAttribute('aria-pressed', String(other === key)); });
    });
  });
  /** Moves the knob and fills the number box of one number control. */
  const follow = (input: HTMLInputElement): void => {
    const knob = input.closest<HTMLElement>('.bench-knob')!;
    const range = knob.querySelector<HTMLInputElement>('input[type="range"]')!, number = knob.querySelector<HTMLInputElement>('input[type="number"]')!;
    if (input === range) number.value = String(Number(Number(range.value).toPrecision(6)));
    else range.value = number.value;
    const span = Number(range.max) - Number(range.min) || 1;
    knob.querySelector<HTMLElement>('.wr-pan')!.style.setProperty('--rot', `${((Number(range.value) - Number(range.min)) / span) * 270 - 135}deg`);
  };
  stage.addEventListener('input', (inputEvent) => {
    const input = inputEvent.target as HTMLInputElement;
    if (input.matches('input.bench-live[type="range"]')) follow(input);
  });
  stage.addEventListener('change', (changeEvent) => {
    const input = changeEvent.target as HTMLInputElement;
    if (!input.matches('input.bench-live') || !changeEvent.isTrusted) return;
    // An empty box or a number out of range is not sent.
    if (input.value === '' || !input.checkValidity() && input.type === 'number') return;
    follow(input);
    const value = Number(input.closest('.bench-knob')!.querySelector<HTMLInputElement>('input[type="number"]')!.value);
    void ask('/set', { control: controls[Number(input.dataset.control)].id, value });
  });
  shownEvery(stage, POLL_MILLISECONDS, () => { if (!waiting) void ask(''); });
}
