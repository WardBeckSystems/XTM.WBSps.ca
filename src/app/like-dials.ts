/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Like.audio's top meter bar beside the POD-22 bars: LVU · L · LPPM on the left, RVU · R · RPPM on the right, and the
 * 4-way meter input selector (INPUT 1–4) at the right end (user, 2026-12-19: "IN LIKE.AUDIO MODE i would like two mini
 * VU (Volume Unit) meters in the top right one for right vu and one for right ppm then on the left the same", "LVU LPPM
 * RVU RPPM"; "in like.audio I would like the L pod 22 vertical meter and the R one between the VU and PPM"; 2026-12-20:
 * "this should have a 4 way selector switch somewhere for the inputs").
 *
 * Why copies: they are the XTM (Ward-Beck XTM console)'s own four dials (meter-shell.ts, xtm_meter_group_0…3: L VU, L PPM (Peak Programme Meter), R VU, R PPM), drawn
 * once in the meter bridge and shown here through <use>. The bridge stays drawn (Like.audio only makes it see-through,
 * apk-layout.css), so its needles move and its gradients paint, and every copy follows the theme, the dial and the
 * meter style picked for the big meters: nothing new to draw or keep in step.
 * Between the VU and the PPM of each side stands that side's POD-22 bar: L on the left, R on the right. They are
 * the 5.1 strip's L / R pair, moved: the strip hides its pair in Like.audio (apk-layout.css), and renderLikeBars draws
 * the same levels each frame.
 * Because Like.audio hides the XTM-4 centre console, the 4-way input selector (INPUT 1–4, the router's meter 1–4 feeds)
 * stands beside the right dials, wired to the same front-panel handler, input picker (hold or right-click), and wheel step.
 * Shown only in Like.audio (html.xtm-apk-pod-on, css/components/apk-layout.css .like-dials, .like-inputs).
 * Used by: src/app.ts (initialiseLikeDials), src/views/xtm-view.ts (renderLikeBars).
 */
import { METER_CENTRES_LEFT, METER_WIDTH, METER_HEIGHT, METER_CENTRE_TOP } from '../views/xtm/layout/wbs-layout';
import { Pod22Micro, pairFrame, type ChannelLevels } from '../../SUB MODULE - POD22.WBSps.ca/web/pod22-micro';
import type { XtmModel } from '../models/xtm-model';
import { inputAssignment, inputCaption } from './input-assign';
import { registerApiHover } from './api-hover';
import { wheelNotches } from '../modules/knob-drag';

const SVG = 'http://www.w3.org/2000/svg';
/** The dials of each side, in the order the user gave: VU then PPM. [meter id, its name]. */
const SIDES: [side: 'l' | 'r', dials: [number, string][], channel: number, label: string][] = [
  ['l', [[0, 'LVU'], [1, 'LPPM']], 0, 'L'],
  ['r', [[2, 'RVU'], [3, 'RPPM']], 1, 'R'],
];
/** The width of a bar, in the units of the micro POD-22: the 5.1 strip's wide bar. */
const BAR_WIDTH = 26;
/** The four meter input numbers (router meter 1–4). */
const INPUT_NUMBERS = [1, 2, 3, 4] as const;
/** Interval (milliseconds) between caption checks for the 4-way input selector. */
const CAPTION_REFRESH_MILLISECONDS = 500;
/** The bar of each side and the channel it shows (0 = L, 1 = R). Empty before initialiseLikeDials. */
const bars: { meter: Pod22Micro; channel: number; box: HTMLElement }[] = [];
/** The four input selector button elements (index 0 = INPUT 1). */
const inputButtons: HTMLButtonElement[] = [];
/** Cached active input number so the frame loop writes the DOM (Document Object Model) only on a change. */
let lastActiveInput = -1;
/** Cached caption signature for the four selector keys. */
let lastCaptionsKey = '';
/** Last timestamp (milliseconds) when the selector captions were checked. */
let lastCaptionCheck = 0;

/** The globals exposed by src/app.ts for front-panel button presses and model access. */
interface ConsoleGlobals {
  xtmModel?: XtmModel;
  xtmView?: { onButtonPressed?: (buttonName: string) => unknown };
}

/** Gives one mini dial: a window on meter `id` of the bridge, its face and bezel only. */
function dial(id: number, name: string): SVGSVGElement {
  const pad = 6, left = METER_CENTRES_LEFT[id]! - METER_WIDTH / 2 - pad, top = METER_CENTRE_TOP - METER_HEIGHT / 2 - pad;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `${left} ${top} ${METER_WIDTH + 2 * pad} ${METER_HEIGHT + 2 * pad}`);
  svg.setAttribute('class', 'like-dial');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', name);
  const title = document.createElementNS(SVG, 'title');
  title.textContent = name;
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', `#xtm_meter_group_${id}`);
  svg.append(title, use);
  return svg;
}

/** Sends an INPUT 1–4 button press through the XTM front-panel handler, turning power on first if needed. */
function triggerInput(inputNumber: number, newPick = false): void {
  const globals = window as unknown as ConsoleGlobals;
  if (globals.xtmModel && !globals.xtmModel.power) globals.xtmModel.togglePower();
  void globals.xtmView?.onButtonPressed?.(newPick ? `NEW_INPUT_${inputNumber}` : `INPUT_${inputNumber}`);
}

/** Updates the four selector captions, empty states and tooltips when any assignment or router alias changes. */
function refreshInputCaptions(): void {
  if (!inputButtons.length) return;
  const captions = INPUT_NUMBERS.map((inputNumber) => inputCaption(inputNumber));
  const assignments = INPUT_NUMBERS.map((inputNumber) => inputAssignment(inputNumber));
  const key = `${captions.join('|')}::${assignments.join('|')}`;
  if (key === lastCaptionsKey) return;
  lastCaptionsKey = key;
  inputButtons.forEach((button, buttonIndex) => {
    const inputNumber = buttonIndex + 1;
    const caption = captions[buttonIndex] ?? `INPUT ${inputNumber}`;
    const empty = assignments[buttonIndex] === 'none';
    const captionElement = button.querySelector('.like-input-cap');
    if (captionElement) captionElement.textContent = caption;
    button.classList.toggle('empty', empty);
    button.setAttribute('aria-label', `Input ${inputNumber} (${caption})`);
    button.title = `Input ${inputNumber}: ${caption} — click to select, right-click or hold to assign, control-click for the POOL MANAGER`;
  });
}

/** Updates the lit state of the four selector keys when the active input changes. */
function paintActiveInput(activeInput: number): void {
  if (activeInput === lastActiveInput || !inputButtons.length) return;
  lastActiveInput = activeInput;
  inputButtons.forEach((button, buttonIndex) => {
    const selected = buttonIndex + 1 === activeInput;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
  });
}

/** Builds the 4-way meter input selector panel (INPUT 1–4) for the Like.audio top bar. */
function buildInputSelector(): HTMLElement {
  const panel = document.createElement('div');
  panel.className = 'like-inputs';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Meter input selector');

  const heading = document.createElement('div');
  heading.className = 'like-inputs-head';
  heading.textContent = 'INPUT';

  const grid = document.createElement('div');
  grid.className = 'like-inputs-grid';

  inputButtons.length = 0;
  for (const inputNumber of INPUT_NUMBERS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'like-input-btn';
    button.dataset.btn = `INPUT_${inputNumber}`;
    button.dataset.input = String(inputNumber);
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `<span class="like-input-led" aria-hidden="true"></span><span class="like-input-num">${inputNumber}</span><span class="like-input-cap"></span>`;
    // the small arrow that opens the key's list, beside the key so that a press on it does not choose the input (#335)
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'like-input-list';
    arrow.dataset.list = String(inputNumber);
    arrow.dataset.btn = `LIST_INPUT_${inputNumber}`; // the list opens where this arrow is (model-bindings.ts)
    arrow.textContent = '▾';
    arrow.title = `Input ${inputNumber}: choose what it plays`;
    arrow.setAttribute('aria-label', arrow.title);
    arrow.setAttribute('aria-haspopup', 'menu');
    const cell = document.createElement('div');
    cell.className = 'like-input-cell';
    cell.append(button, arrow);
    grid.append(cell);
    inputButtons.push(button);
  }

  panel.append(heading, grid);

  panel.addEventListener('click', (clickEvent) => {
    const arrow = (clickEvent.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-list]');
    if (arrow) {
      void (window as unknown as ConsoleGlobals).xtmView?.onButtonPressed?.(`LIST_INPUT_${arrow.dataset.list}`);
      return;
    }
    const button = (clickEvent.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-input]');
    if (!button) return;
    const inputNumber = Number(button.dataset.input);
    if (inputNumber >= 1 && inputNumber <= 4) {
      triggerInput(inputNumber, clickEvent.ctrlKey || clickEvent.metaKey);
      lastCaptionCheck = 0;
    }
  });

  panel.addEventListener('wheel', (wheelEvent) => {
    if (!wheelEvent.deltaY && !wheelEvent.deltaX) return;
    wheelEvent.preventDefault();
    // a notch of the wheel or the pad (knob-drag.ts wheelNotches: the Mac's natural scrolling undone, a pad's flick
    // not a run through every input)
    const notches = wheelNotches(wheelEvent);
    if (!notches) return;
    const globals = window as unknown as ConsoleGlobals;
    const model = globals.xtmModel;
    const current = model?.power ? model.getSelectedInput() : 0;
    const direction = notches < 0 ? 1 : -1;
    for (let step = 1; step <= 4; step++) {
      const candidate = ((((current || (direction > 0 ? 0 : 1)) - 1 + direction * step) % 4) + 4) % 4 + 1;
      if (inputAssignment(candidate) === 'none' && step < 4) continue;
      triggerInput(candidate);
      break;
    }
  }, { passive: false });

  window.addEventListener('wr-input-names', () => {
    lastCaptionsKey = '';
    refreshInputCaptions();
  });

  registerApiHover((element) => {
    const button = element.closest<HTMLButtonElement>('.like-input-btn');
    if (!button) return null;
    const inputNumber = Number(button.dataset.input);
    return {
      module: 'XTM-4 meter',
      does: 'Like.audio 4-way meter input selector (router MTR 1–4)',
      control: button.getAttribute('aria-label') ?? `INPUT ${inputNumber}`,
      value: button.getAttribute('aria-pressed') === 'true' ? 'on' : 'off',
      range: 'one at a time; hold or right-click: choose; scroll wheel: step; Ctrl-click: new pick',
      method: 'LOCAL',
      path: `plays what the router routes to MTR ${inputNumber}`,
      javascript: `xtmView.onButtonPressed('INPUT_${inputNumber}')`,
    };
  });

  refreshInputCaptions();
  return panel;
}

/** Puts the two pairs of mini dials and the 4-way input selector beside the POD-22 bars. Why: called once at start; CSS (Cascading Style Sheets) shows them in Like.audio only. */
export function initialiseLikeDials(): void {
  const pod = document.getElementById('pod22Wrap');
  if (!pod?.parentElement || document.querySelector('.like-dials')) return;
  let afterPod: Element = pod;
  for (const [side, dials, channel, label] of SIDES) {
    const box = document.createElement('div');
    box.className = `like-dials like-dials-${side}`;
    box.setAttribute('aria-hidden', 'true');
    const [vu, ppm] = dials.map(([id, name]) => dial(id, name));
    const slot = document.createElement('div');
    slot.className = 'like-bar';
    slot.title = `POD-22 ${label}`;
    bars.push({ meter: new Pod22Micro(slot, [label], BAR_WIDTH), channel, box });
    box.append(vu!, slot, ppm!);
    pod.parentElement.insertBefore(box, side === 'l' ? pod : pod.nextSibling);
    if (side === 'r') afterPod = box;
  }
  pod.parentElement.insertBefore(buildInputSelector(), afterPod.nextSibling);
}

/**
 * Draws the L and R bars with the levels of the 5.1 strip (dBFS, L first) and keeps the 4-way input selector in step.
 * on = false: no signal. Why: the view's frame loop calls it beside Surround51.render; it does nothing while Like.audio is not shown.
 */
export function renderLikeBars(model: XtmModel, levelsDecibels: number[], on: boolean): void {
  if (!bars.length || !document.documentElement.classList.contains('xtm-apk-pod-on')) return;
  const levels: ChannelLevels | null = on ? { peak: levelsDecibels, rms: levelsDecibels } : null;
  for (const bar of bars) if (bar.box.isConnected) bar.meter.render(model, pairFrame(levels, bar.channel, bar.channel));
  paintActiveInput(on ? model.getSelectedInput() : 0);
  const now = performance.now();
  if (now - lastCaptionCheck >= CAPTION_REFRESH_MILLISECONDS) {
    lastCaptionCheck = now;
    refreshInputCaptions();
  }
}
