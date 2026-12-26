/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lays out the foot title of each module: the text that tells what the module does, on the line of the foot screw.
 *
 * Why: the user asked for this layout (user, 2026-12-06: "this title should try to be 1 line bottom right. if 2 split
 * it left right. center on the 1/4 and 3/4 spacing"). When the title fits the right half, it is one line, centred
 * on the 3/4 of the module. When it does not fit, the code splits it at the word nearest its middle. The first half
 * is centred on the 1/4 and the second half on the 3/4. The screw is between them
 * (css/components/wbs-modules.css .wbs-mod-does).
 *
 * Why a separate file: all racks use the same layout after they fit.
 * Used by: src/app/rack-ratio.ts and Browser.WBSps.ca/web/index.ts.
 */

import { englishText } from '../../Rosetta.WBSps.ca/web/rosetta';

/** Escapes text for HTML (HyperText Markup Language). Why: the title text goes back into innerHTML. */
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/**
 * The part of its room that a title leaves free, in pixels: half of it on each side, so 2 pixels more than the padding.
 *
 * Why: a title that filled its room stood hard against the foot screw (PARAMETRIC on the M462B).
 */
const SPARE = 4;

/**
 * Gives the width of the text of `p` and the room for it, in pixels of the layout, with their fractions. It only reads.
 *
 * Why: scrollWidth and clientWidth are whole numbers, and they count the padding. The browser cuts the text at the
 * padding. Thus a title up to 4 pixels too long seemed to fit, and lost its last letters (IS-04 DEVIC…). The rectangles
 * are in pixels of the screen, after the rack's zoom: `scale` brings them back.
 */
function measure(title: HTMLElement): { need: number; room: number; font: number; air: number } {
  const cs = getComputedStyle(title), width = parseFloat(cs.width);
  const text = document.createRange();
  text.selectNodeContents(title);
  const scale = title.getBoundingClientRect().width / width || 1;
  return {
    need: text.getBoundingClientRect().width / scale,
    room: width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - SPARE,
    font: parseFloat(cs.fontSize),
    // What the title is shorter without the space between its letters (normal, 0 or a negative space: nothing).
    air: Math.max(0, parseFloat(cs.letterSpacing) || 0) * (title.textContent ?? '').length,
  };
}

/** How a title was laid out: its two halves (null: one line) and the letter spacing and size set on it ('' none). */
interface Layout { halves: [string, string] | null; spacing: string; size: string }
/**
 * The layout of each title, by its text, its module (classes and width), its view, the theme and the language.
 *
 * Why: a rack shown again, or a module of the same width with the same title, is put in its layout with no measure
 * (XTM.WBSps.ca#355: one title pass of a trace took up to 137 milliseconds).
 */
const kept = new Map<string, Layout>();
/** The largest number of layouts kept. */
const KEPT_MAXIMUM = 2000;
// a font that arrives late changes what fits
if (typeof document !== 'undefined') document.fonts?.addEventListener('loadingdone', () => kept.clear());

/** Gives the key of a title's layout (see kept). `width` is the width of its module: the title's own changes with the split. */
function keyOf(title: HTMLElement, text: string, width: number, look: string): string {
  const module = title.parentElement!;
  return [look, title.closest('.meter-unit')?.id ?? '', module.className.replace(/\brack-\S+/g, ''), module.dataset.irFace ?? '', width, text].join('|');
}

/** Gives the spans of a split title. */
const halvesHtml = ([left, right]: [string, string]): string => `<span class="does-l">${escapeHtml(left)}</span><span class="does-r">${escapeHtml(right)}</span>`;

/** Puts a kept layout on a title. Writes only what differs. */
function putLayout(title: HTMLElement, text: string, layout: Layout): void {
  const split = !!layout.halves;
  if (title.dataset.does !== text) title.dataset.does = text;
  if (title.classList.contains('does-split') !== split || (split && !title.querySelector(':scope > .does-l'))) {
    title.classList.toggle('does-split', split);
    if (layout.halves) title.innerHTML = halvesHtml(layout.halves); else title.textContent = text;
  } else if (!split && title.innerHTML !== escapeHtml(text)) title.textContent = text;
  // `important`: the one lettering size of css/components/wbs-modules.css is `!important`; only the fit goes over it.
  if (title.style.letterSpacing !== layout.spacing) title.style.setProperty('letter-spacing', layout.spacing, 'important');
  if (title.style.fontSize !== layout.size) title.style.setProperty('font-size', layout.size, 'important');
}

/**
 * Lays out each foot title under `roots` (none: the whole page). Call it after a layout, because it measures the titles.
 *
 * Why: a rack shows many titles. The function writes all, then reads all, then writes all. This gives one layout
 * for all titles of the rack, not one layout for each title (#67, a trace 2026-12-11: approximately 380 milliseconds for each
 * change of view). A title whose layout is kept (kept) is not measured.
 */
export function layoutFootTitles(...roots: ParentNode[]): void {
  // Do not change hidden titles. Their rack lays them out again when it fits on show.
  // Do not change masked titles (rack-ratio.ts liftMasks). A measurement in a mask lays out the whole module.
  const all = new Set((roots.length ? roots : [document]).flatMap((root) => Array.from(root.querySelectorAll<HTMLElement>('.wbs-mod-does'))));
  const shown = Array.from(all).filter((title) => !title.closest('.rack-mask') && title.offsetWidth > 0);
  // Read all the module widths before any write (one layout).
  const look = `${document.documentElement.lang}|${document.documentElement.className}|${Array.from(document.body.classList).filter((name) => name.startsWith('theme-')).join(' ')}`;
  const widths = shown.map((title) => title.parentElement!.offsetWidth);
  // The text as it was last written. A module that writes its title again writes plain text, also into a split title
  // (the class stays, the halves are gone). Keep the English text: the page can show a translation
  // (Rosetta.WBSps.ca/web/rosetta.ts), and the spans get the translation when they go in.
  const texts = shown.map((title) => (title.querySelector(':scope > .does-l') && title.dataset.does ? title.dataset.does : englishText(title).trim()));
  const keys = shown.map((title, titleIndex) => keyOf(title, texts[titleIndex]!, widths[titleIndex]!, look));
  const titles: HTMLElement[] = [], plain: string[] = [], titleKeys: string[] = [];
  shown.forEach((title, titleIndex) => {
    const layout = kept.get(keys[titleIndex]!);
    if (layout) putLayout(title, texts[titleIndex]!, layout);
    else { titles.push(title); plain.push(texts[titleIndex]!); titleKeys.push(keys[titleIndex]!); }
  });
  if (!titles.length) return;
  // 1. Set each title back to one line.
  titles.forEach((title, titleIndex) => { title.dataset.does = plain[titleIndex]; });
  titles.forEach((title, titleIndex) => {
    title.classList.remove('does-split');
    title.style.fontSize = title.style.letterSpacing = '';
    if (title.innerHTML !== escapeHtml(plain[titleIndex])) title.textContent = plain[titleIndex];
  });
  // 2. Find the titles that are too long for one line.
  const over = titles.map((title) => { const measured = measure(title); return measured.need > measured.room; });
  // 3. Split these titles. A " / " is the split point (`COMP / LIMITER` → `COMP | LIMITER`; the screw replaces the
  //    slash). If there is no slash, split at the word nearest the middle. One long word stays in the right half.
  const halves: ([string, string] | null)[] = titles.map(() => null);
  titles.forEach((title, titleIndex) => {
    if (!over[titleIndex]) return;
    const text = plain[titleIndex];
    const slash = text.split(/\s*\/\s*/);
    let leftPart: string, rightPart: string;
    if (slash.length === 2 && slash[0] && slash[1]) [leftPart, rightPart] = slash;
    else {
      const words = text.split(/\s+/);
      if (words.length < 2) return;
      let best = 1, smallestDifference = Infinity;
      for (let splitAt = 1; splitAt < words.length; splitAt++) {
        const difference = Math.abs(words.slice(0, splitAt).join(' ').length - words.slice(splitAt).join(' ').length);
        if (difference < smallestDifference) { smallestDifference = difference; best = splitAt; }
      }
      leftPart = words.slice(0, best).join(' '); rightPart = words.slice(best).join(' ');
    }
    title.classList.add('does-split');
    halves[titleIndex] = [leftPart, rightPart];
    title.innerHTML = halvesHtml(halves[titleIndex]!);
  });
  // 4. A title still too long (a half with one long word: FEEDBACK | SUPPRESSOR, AMBIENT | COMPENSATOR on a module one
  //    unit wide; or one long word alone) first closes the space between its letters. Only if that is not enough it
  //    takes smaller letters until it fits, down to 70 %; nothing is cut short then. Read all, then write all (one
  //    layout). Why: the M401F and M417 titles were cut ("SUPPRESS…", "COMPENS…"), and the shared layout must not
  //    change a title that fits. Why the space first: the letters stay 7 pixels high or more on a 1600 × 900 screen.
  const parts = titles.map((title, titleIndex) => (over[titleIndex] ? (title.classList.contains('does-split') ? Array.from(title.children) as HTMLElement[] : [title]) : []));
  const fit = parts.map((ps) => {
    const measures = ps.map(measure);
    if (measures.every((measured) => measured.need <= measured.room)) return null;
    return { close: measures.some((measured) => measured.air > 0), size: measures[0].font * Math.max(0.7, Math.min(1, ...measures.map((measured) => measured.room / (measured.need - measured.air)))) };
  });
  titles.forEach((title, titleIndex) => {
    const fitted = fit[titleIndex];
    if (!fitted) return;
    // `important`: the one lettering size of css/components/wbs-modules.css is `!important`; only the fit goes over it.
    if (fitted.close) title.style.setProperty('letter-spacing', '0', 'important');
    // Rounded down, so that the text never grows past its room.
    title.style.setProperty('font-size', `${Math.floor(fitted.size * 100) / 100}px`, 'important');
  });
  titles.forEach((title, titleIndex) => {
    if (kept.size >= KEPT_MAXIMUM) kept.clear();
    kept.set(titleKeys[titleIndex]!, { halves: halves[titleIndex]!, spacing: title.style.letterSpacing, size: title.style.fontSize });
  });
}

/**
 * Gives the foot titles of a module drawn again (`nu`) the layout of the same titles in the old one: the halves and the
 * size of the letters. It measures nothing, so it also works in a hidden rack. Returns false when a title is new.
 *
 * Why: rack-ratio.ts swapPiece puts the new module in the same place at the same size. Without this, each module that a
 * TAP answer drew again lost the half left of the screw (VARIABLE F…, ECHO CANC…, XTM (Ward-Beck XTM console) #163).
 */
export function keepFootTitles(old: Element, nu: Element): boolean {
  const was = old.querySelectorAll<HTMLElement>('.wbs-mod-does'), now = Array.from(nu.querySelectorAll<HTMLElement>('.wbs-mod-does'));
  if (now.some((part, partIndex) => !was[partIndex]?.dataset.does || was[partIndex]!.dataset.does !== part.textContent?.trim())) return false;
  now.forEach((part, partIndex) => {
    const oldPart = was[partIndex]!;
    part.dataset.does = oldPart.dataset.does;
    part.classList.toggle('does-split', oldPart.classList.contains('does-split'));
    part.style.setProperty('font-size', oldPart.style.fontSize, oldPart.style.getPropertyPriority('font-size'));
    part.style.setProperty('letter-spacing', oldPart.style.letterSpacing, oldPart.style.getPropertyPriority('letter-spacing'));
    part.replaceChildren(...Array.from(oldPart.childNodes)); // The nodes, not their text: Rosetta knows their English by node.
  });
  return true;
}
