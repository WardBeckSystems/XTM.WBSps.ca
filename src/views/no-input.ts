/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * NO INPUT (or `MIC` BLOCKED) on a dot screen, with the TONE key beside it, while the meters have no source.
 *
 * Why: with no microphone, a refused one, a cancelled share or a device that fails, the meters showed an internal tone
 * as if it were the signal (#162). The meters stay at rest now, and a new visitor gets the next step: the key starts the
 * tone, only when the user asks for it.
 * - The place is the POD-22, under the middle of the meter. With no POD-22 on the page (the APK (APK.audio (the two-rack APK.audio layout and site)) look) it is at the top edge.
 * - Ward-Beck.com and the MXL (Media eXchange Layer) look have a screen on the meter, and it says the words (xtm/runtime/vfd.ts). There only the
 *   key shows here.
 * - It goes away when a source is on the meters.
 *
 * Used by: src/app/device-selector.ts (bindAudioCallbacks), which loads this file at the first error. Why not in the main
 * bundle: most visits never need it.
 */
import '../../css/components/no-input.css';
import type { AppContext } from '../app/app-context';
import type { dotName } from './xtm/lib/dot-name';

/** What the strip needs from the main bundle. Why: an import of it here would cut the main bundle into more files to load at the start. */
export interface NoInputParts { dotName: typeof dotName; startTone: () => void }

/** The strip on the page, or null. */
let strip: HTMLElement | null = null;

/** Shows the strip, and keeps it current until a source is on the meters. Why: the page calls it at each failed source. */
export function showNoInput(context: AppContext, parts: NoInputParts): void {
  if (strip) { paint(context, parts); return; }
  strip = document.createElement('div');
  strip.className = 'no-input';
  strip.innerHTML = '<span class="no-input-say" role="status"></span><button type="button" class="wbs-key no-input-key" title="Start the 1 kHz tone">TONE</button>';
  strip.querySelector('button')!.addEventListener('click', parts.startTone);
  paint(context, parts);
  const timer = setInterval(() => {
    if (context.audio.sourceType === 'none' && !context.audio.mxlFeed) { paint(context, parts); return; }
    clearInterval(timer);
    context.model.noInput = null;
    strip?.remove();
    strip = null;
  }, 250);
}

/** Puts the strip in its place in this look, with the text of now. Why: the look, the layout and the reason can change while it shows. */
function paint(context: AppContext, parts: NoInputParts): void {
  if (!strip) return;
  const pod = document.getElementById('pod22Wrap');
  const host = pod?.getClientRects().length ? pod : document.body;
  if (strip.parentElement !== host) host.append(strip);
  const bodyClasses = document.body.classList, vfd = host === pod && !!document.getElementById('xvfd_group')?.getClientRects().length;
  if (bodyClasses.contains('no-input-vfd') !== vfd) bodyClasses.toggle('no-input-vfd', vfd);
  const say = strip.firstElementChild as HTMLElement, text = context.model.noInput ?? 'NO INPUT';
  strip.hidden = !context.model.power;
  if (say.dataset.say === text) return;
  say.dataset.say = text;
  say.innerHTML = parts.dotName(text, text.length);
}
