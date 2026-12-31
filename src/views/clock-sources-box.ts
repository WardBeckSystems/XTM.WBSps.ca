/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * CLOCK SOURCES on the M319: the clock sources in order, the one in use lit, FIRST and RETURN (XTM (Ward-Beck XTM
 * console) issue 447).
 *
 * Why a separate file: the box has its own question and its own keys. data-stream-view.ts places it in the M319 and
 * gets each answer for CLOCK MASTER.
 *
 * - The box is built when a Tap first gives a clock source. An older Tap or no Tap: no box.
 * - FIRST on a source makes it the one that should be in use (PTP (Precision Time Protocol) removed on purpose, so
 *   that network time is no fall). Internal is always last and has no key.
 * - RETURN shows only when the Tap controls the order (the clock list is installed on its computer) and a source is
 *   held. The Tap refuses it while the source is not ready, and the box says so.
 * - One press each. The two presses while ON AIR of issue 400 are not built here yet.
 */
import { CLOCK_STATE_WORDS, askClockSource, isClockSource, sendClockSource, type ClockAnswer, type ClockSource } from '../core/clock-source';
import { ShownTimer } from '../modules/visible-loop';

/** The time between two questions while the M319 shows, in milliseconds. */
const AGAIN_MILLISECONDS = 2000;

/** Makes an element with a class and a text. */
function piece<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string, text = ''): HTMLElementTagNameMap[Tag] {
  const made = document.createElement(tag);
  made.className = className;
  made.textContent = text;
  return made;
}

export class ClockSourcesBox {
  /** The box, made with the first answer. */
  private box: HTMLElement | null = null;
  /** What the last drawing showed. Why: the rows are drawn again only when the answer changes. */
  private drawn = '';
  /** The refusal of the last press, shown until the next press. */
  private refusal = '';

  /** `module` is the M319; `told` gets each answer (CLOCK MASTER reads it). */
  constructor(private module: HTMLElement, private told: (answer: ClockAnswer) => void) {
    new ShownTimer(AGAIN_MILLISECONDS, () => void this.ask()).watch(module);
  }

  /** Asks the Tap, tells the answer and draws it. */
  async ask(): Promise<void> {
    const answer = await askClockSource();
    this.told(answer);
    if (isClockSource(answer)) this.draw(answer);
    else if (this.box) this.box.hidden = true;
  }

  /** Sends a key and draws the answer or the refusal. */
  private async press(body: { first: string } | { return: true }): Promise<void> {
    const answer = await sendClockSource(body);
    if (typeof answer === 'string') {
      this.refusal = `NOT DONE: ${answer}`;
      await this.ask();
      return;
    }
    this.refusal = '';
    this.told(answer);
    this.draw(answer);
  }

  /** Draws the list. */
  private draw(answer: ClockSource): void {
    const key = JSON.stringify([answer.in_use, answer.first, answer.fallen, answer.reason, answer.controls, answer.sources, this.refusal]);
    if (!this.box) {
      this.box = piece('div', 'rc-telemetry-box clock-sources-box');
      this.box.addEventListener('click', (clickEvent) => {
        const pressed = (clickEvent.target as Element).closest<HTMLElement>('[data-clock-first], [data-clock-return]');
        if (pressed) void this.press(pressed.dataset.clockFirst ? { first: pressed.dataset.clockFirst } : { return: true });
      });
      this.module.append(this.box);
    }
    this.box.hidden = false;
    if (key === this.drawn) return;
    this.drawn = key;
    const body = piece('div', 'rc-telemetry-box-body');
    answer.sources.forEach((source, place) => {
      const row = piece('div', 'clock-source-row');
      row.dataset.clockState = source.state;
      const isFirst = source.name === answer.first;
      row.append(piece('span', 'clock-source-place', String(place + 1)), piece('strong', 'clock-source-name', source.words),
        piece('span', 'clock-source-state', `${CLOCK_STATE_WORDS[source.state] ?? source.state}${source.held ? ' · HELD' : ''}`));
      if (source.name !== 'internal') {
        const first = piece('button', 'clock-source-key', 'FIRST');
        first.type = 'button';
        first.dataset.clockFirst = source.name;
        first.setAttribute('aria-pressed', String(isFirst && answer.chosen));
        first.toggleAttribute('data-learned', isFirst && !answer.chosen);
        first.title = isFirst ? (answer.chosen ? `${source.words} is the first source, chosen here` : `${source.words} is the first source: it was in use for a minute. Press to fix it`) : `Make ${source.words} the source that should be in use: a lower source is then an alarm, this one is not`;
        row.append(first);
      }
      body.append(row);
    });
    if (answer.fallen) body.append(piece('div', 'clock-source-alarm', `${answer.alarm}${answer.reason ? `: ${answer.reason}` : ''}`));
    if (answer.controls && answer.sources.some((source) => source.held)) {
      const back = piece('button', 'clock-source-key clock-source-return', 'RETURN');
      back.type = 'button';
      back.dataset.clockReturn = '1';
      back.title = 'Return to the first source. The change of clock can be heard';
      body.append(back);
    }
    if (this.refusal) body.append(piece('div', 'clock-source-alarm', this.refusal));
    const note = answer.controls ? 'The Tap holds a lost source until RETURN' : 'The time service returns by itself';
    this.box.replaceChildren(piece('div', 'rc-telemetry-box-title', 'CLOCK SOURCES'), body, piece('div', 'clock-source-note', note));
  }
}
