/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * CLOCK in the footer: which clock the computer follows, always in view: `CLOCK PTP`, `CLOCK NETWORK TIME`,
 * `CLOCK INTERNAL` (XTM (Ward-Beck XTM console) issue 447). Red while the clock fell below its first source.
 *
 * Why: a console that fell from PTP (Precision Time Protocol) to network time or to no reference still plays, and
 * nobody sees it from another view. The Tap judges; the line only reads GET /api/clock-source while the footer shows.
 *
 * - The line is not in the page at launch. It is built when a Tap first gives a clock source.
 * - After that, a Tap that is gone shows `CLOCK -`.
 * - No Tap from the start, or a Tap from before the clock source (404): no line.
 * - A press opens TIMING, where the M319 has the list.
 *
 * Used by: src/app.ts. Checked by: tools/check-clock-source.mjs.
 */
import { askClockSource, clockLineTitle, clockLineWords, isClockSource, type ClockAnswer } from '../core/clock-source';
import { ShownTimer } from '../modules/visible-loop';

/** The time between two questions while the footer shows, in milliseconds. */
const AGAIN_MILLISECONDS = 2000;

/** Builds the line under the console state, one time. */
function build(column: HTMLElement): HTMLButtonElement {
  const line = document.createElement('button');
  line.type = 'button';
  line.className = 'clock-line';
  line.id = 'btnClockLine';
  line.addEventListener('click', (clickEvent) => {
    clickEvent.stopPropagation();
    document.getElementById('btnViewTiming')?.click();
  });
  const after = column.querySelector('#footerShowState');
  if (after) after.after(line); else column.append(line);
  return line;
}

/** Writes an answer on the line. An older Tap hides it. */
function paint(line: HTMLElement, answer: ClockAnswer): void {
  const words = clockLineWords(answer);
  line.hidden = !words;
  if (!words) return;
  if (line.textContent !== words) line.textContent = words;
  line.toggleAttribute('data-fallen', isClockSource(answer) && answer.fallen);
  line.title = clockLineTitle(answer);
  line.setAttribute('aria-label', `${words}${isClockSource(answer) && answer.alarm ? `. ${answer.alarm}` : ''}`);
}

/**
 * Starts the question while the footer shows. Gives the function that stops it. No footer column in the page:
 * nothing happens.
 */
export function initialiseClockLine(): () => void {
  const column = document.querySelector<HTMLElement>('.footer-changes-column');
  const footer = column?.closest<HTMLElement>('.drawer-toggle') ?? column?.parentElement;
  if (!column || !footer) return () => {};
  let line = column.querySelector<HTMLButtonElement>('#btnClockLine');
  const ask = async (): Promise<void> => {
    const answer = await askClockSource();
    // nothing is built until a Tap gives a clock source
    if (!line && !isClockSource(answer)) return;
    line ??= build(column);
    paint(line, answer);
  };
  return new ShownTimer(AGAIN_MILLISECONDS, () => void ask()).watch(footer);
}
