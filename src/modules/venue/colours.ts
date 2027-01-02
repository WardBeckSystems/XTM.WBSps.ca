/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The theme colours that a place is drawn in. Used by: set.ts, and the AIR SPACE of the performers
 * (SUB MODULE - Performers.WBSps.ca/web/air-space.ts), so that a floor has the same colours in both.
 */
import type { Colours } from './set';

/** Reads the theme colours from the CSS (Cascading Style Sheets) of the canvas. */
export function readColours(canvas: HTMLCanvasElement): Colours {
  const style = getComputedStyle(canvas);
  const colourOf = (property: string, fallback: string) => style.getPropertyValue(property).trim() || fallback;
  return {
    screen: colourOf('--stage-screen', 'transparent'), /* no black: the plate shows through (user, 2026-12-17: "no black `BG`") */ floor: colourOf('--stage-floor', '#3b2a1d'), board: colourOf('--stage-board', 'rgba(0,0,0,0.35)'),
    edge: colourOf('--stage-edge', '#1b130c'), drop: colourOf('--stage-drop', '#20120f'), ink: colourOf('--stage-ink', colourOf('--wbs-ink', 'rgba(236,230,214,0.9)')), // the theme's ink ("themed")
    legend: colourOf('--wbs-legend', '#ea580c'), live: colourOf('--stage-live', '#22c55e'), pick: colourOf('--stage-pick', '#facc15'),
    off: colourOf('--stage-off', '#6b7280'), speaker: colourOf('--stage-speaker', '#16181b'), field: colourOf('--venue-field', '#1f5130'),
    seat: colourOf('--venue-seat', '#2a2f38'), glass: colourOf('--venue-glass', 'rgba(150,190,220,0.08)'),
  };
}
