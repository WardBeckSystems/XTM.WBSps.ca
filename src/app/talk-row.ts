/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The TALK row in the footer: four talk keys of the intercom, at hand in each view (XTM (Ward-Beck XTM console)
 * issue 435).
 *
 * Why: the row belongs on the meter bridge (XTM issue 454), which is not built yet, so it starts in the footer. The
 * row itself is the COMS module's (`mountTalkRow(host)`, SUB MODULE - COMS.WBSps.ca/web/talk-row.ts): this file only
 * gives it a place and loads it after the first paint, so the footer does not wait for it.
 *
 * The host is `#footerTalkRow`. It is hidden until an Audio Tap with talk groups answers: no Tap or an older Tap
 * shows no row.
 *
 * Used by: src/app.ts. Checked by: tools/check-talk-row.mjs.
 */
import { afterPaint } from './after-paint';
import '../../css/components/talk-row.css';

/**
 * Mounts the TALK row in the footer after the first paint. Gives a promise of the function that takes it out again
 * (it does nothing when the page has no host).
 */
export function initialiseTalkRow(): Promise<() => void> {
  const host = document.getElementById('footerTalkRow');
  if (!host) return Promise.resolve(() => {});
  return new Promise((resolve) => {
    afterPaint(() => {
      void import('../../SUB MODULE - COMS.WBSps.ca/web/talk-row').then(({ mountTalkRow }) => resolve(mountTalkRow(host)));
    });
  });
}
