/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The yellow dot alarm on a key that the Tap refused: "TEST MODE" when TEST MODE is off (Ward-Beck-Audio-Tap #10).
 *
 * - The Tap answers 409 `{"refused": "<why>"}` to a start that it must not do (TEST MODE off, or an install profile
 *   that allows no transmitter). The face gives that reason here with the key that sent it.
 * - The alarm is two lines of blinking yellow dot matrix (setDotAlarm) over the key. The full reason is the tooltip.
 * - The face remembers the refused keys. Thus the alarm comes back after the face draws its keys again.
 * - The alarms go when the Tap's status no longer has `refused` (TEST MODE is on again).
 *
 * Why a separate file: the Generators faces (Bit Spitter set, arpeggio, batch), the Distribution face and the
 * Discovery view show the same alarm, and a module face must not import another module's face (docs/DOCUMENTATION.md
 * §4). Used by: Generators.WBSps.ca/web/views/*-panel.ts, Distribution.WBSps.ca/web/index.ts,
 * src/views/discovery-view.ts.
 */
import { setDotAlarm, clearDotAlarm } from './dot-name';

/** The refused keys of each root: the key's selector and the Tap's reason. Why: a redraw of the face makes new keys. */
const marks = new WeakMap<Element, Map<string, string>>();

/**
 * Gives the reason of a refusal: the `refused` text of a 409 reply, else null.
 *
 * Why: the faces call the Tap in different ways. All of them can give the HTTP status and the parsed body.
 */
export function refusedOf(status: number, body: unknown): string | null {
  const why = status === 409 ? (body as { refused?: unknown } | null)?.refused : null;
  return typeof why === 'string' && why ? why : null;
}

/**
 * Gives the alarm text of a reason. The head (before the ':') shows on the key; the whole text is the tooltip.
 *
 * Why: the user must see "TEST MODE" on the key and read in the tooltip where to switch it on.
 */
function message(why: string): string {
  if (/^TEST MODE/i.test(why)) return `TEST MODE: ${why}. The Tap sends no test signal. Switch TEST MODE on in SETTINGS.`;
  return why.includes(':') ? why : `REFUSED: ${why}`;
}

/** Draws (or draws again) the alarm on one key. Why: keyRefused and paintRefused. */
function draw(key: Element, why: string): void {
  const msg = message(why);
  const head = msg.split(':')[0].trim().split(/\s+/);
  const cols = Math.min(8, Math.max(4, ...head.map((w) => w.length)));
  let screen = key.querySelector(':scope > .dm-key-alarm');
  if (!screen) {
    screen = document.createElement('span');
    screen.className = 'dm-key-alarm';
    key.appendChild(screen);
  }
  key.classList.add('dm-key-refused');
  // The alarm lets the pointer through to the key, so the key carries the tooltip.
  (key as HTMLElement).title = msg;
  setDotAlarm(screen, msg, cols);
}

/** Takes the alarm off one key. Why: paintRefused when the Tap allows the start again. */
function undraw(key: Element): void {
  const screen = key.querySelector(':scope > .dm-key-alarm');
  const msg = (screen as HTMLElement | null)?.title;
  clearDotAlarm(screen);
  screen?.remove();
  key.classList.remove('dm-key-refused');
  if (msg && (key as HTMLElement).title === msg) key.removeAttribute('title');
}

/**
 * Remembers that the Tap refused the key `sel` (a selector in `root`) for `why`, and draws the alarm on it.
 *
 * Why: the face calls it with the 409 reason of the key that the user pressed.
 */
export function keyRefused(root: Element | null | undefined, sel: string, why: string): void {
  if (!root) return;
  let m = marks.get(root);
  if (!m) marks.set(root, (m = new Map()));
  m.set(sel, why);
  root.querySelectorAll(sel).forEach((k) => draw(k, why));
}

/**
 * Draws the alarms of `root` again after a redraw, or clears all of them when `refused` is null.
 *
 * - `refused`: the `refused` field of the Tap's status. null = the Tap refuses nothing now. undefined = not known
 *   (the face did not read it), so the alarms stay.
 *
 * Why: a face draws its keys again on each poll, and TEST MODE on must take the alarms away without a click.
 */
export function paintRefused(root: Element | null | undefined, refused?: string | null): void {
  const m = root && marks.get(root);
  if (!root || !m) return;
  if (refused === null) {
    for (const sel of m.keys()) root.querySelectorAll(sel).forEach(undraw);
    marks.delete(root);
    return;
  }
  for (const [sel, why] of m) root.querySelectorAll(sel).forEach((k) => draw(k, why));
}
