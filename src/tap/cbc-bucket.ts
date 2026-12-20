/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The CBC (Canadian Broadcasting Corporation) bucket of the XTM (TONES ▸ CBC): the CBC / Radio-Canada MXL (Media eXchange Layer) test set, the same faces as the Tap page's CBC
 * bucket: the checks (MXL, SAP (Session Announcement Protocol), PTP (Precision Time Protocol), SIP, Tap API (Application Programming Interface)) and the four red applications (TEST GENERATOR, FILE PLAYER, WEBRTC (Web Real-Time Communication)
 * RECEIVER, `MXL INFO`), all driven by the Tap's /api/cbc routes.
 *
 * Why: user, 2026-12-19: "under Tones, I would like a bucket for the CBC modules". Why a separate file: the XTM (Ward-Beck XTM console) loads
 * it only when the bucket first shows (src/app.ts mountLater).
 * Used by: src/app.ts.
 */
import './cbc.css';
import { CbcChecks } from './cbc-checks';
import { CbcApps } from './cbc-apps';

/** Draws the CBC bucket into `el`. Why: src/app.ts calls it once, the first time the bucket shows. */
export function mountCbc(element: HTMLElement): void {
  element.innerHTML = `<div class="wbs-bay tap-bay cbc-bay" aria-label="CBC test set">
      <div class="wbs-contents" data-slot="checks"></div>
      <div class="wbs-contents" data-slot="cbc"></div>
    </div>`;
  new CbcChecks(element.querySelector<HTMLElement>('[data-slot="checks"]')!);
  new CbcApps(element.querySelector<HTMLElement>('[data-slot="cbc"]')!);
}
