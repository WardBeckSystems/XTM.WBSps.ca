/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * METERS (ANALYZERS): the top panel of the XTM (Ward-Beck XTM console) as a bucket: its VU meters, the POD-22 with its
 * channel strips and the computer's bars.
 *
 * Why: the user asked for it (user, 2026-12-24: "the first analyzer should be the XTM vu meter panel"). The panel is
 * one set of live parts, so it moves into the bucket while the bucket shows, and goes home when the bucket hides.
 */
import './meter-bunch.css';
import { onShown } from '../modules/visible-loop';

/** Connects the METERS bucket `stage`. Why: the XTM calls it once. */
export function installMeterPanel(stage: HTMLElement): void {
  const parts = ['visualizerStage', 'pod22Wrap'].map((id) => document.getElementById(id)).filter((part): part is HTMLElement => !!part);
  const home = parts[0]?.parentElement;
  if (!home) return;
  const marks = parts.map((part) => home.insertBefore(document.createComment(part.id), part));
  let onScreen = false;
  let inBucket = false;
  /* A bucket that hides is parked at 0 × 0 (class xtm-parked), which still counts as on screen: the class is read too,
   * or the panel stays in the parked bucket and is gone from its own place. */
  const place = (): void => {
    const wanted = onScreen && !stage.classList.contains('xtm-parked') && stage.style.display !== 'none';
    if (wanted === inBucket) return;
    inBucket = wanted;
    parts.forEach((part, index) => (wanted ? stage.append(part) : marks[index]!.after(part)));
    window.dispatchEvent(new Event('resize')); // the meters fit their new room
  };
  onShown(stage, (shown) => { onScreen = shown; place(); });
  new MutationObserver(place).observe(stage, { attributes: true, attributeFilter: ['class', 'style'] });
}
