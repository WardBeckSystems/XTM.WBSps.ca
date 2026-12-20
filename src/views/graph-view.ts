/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * SIGNAL MAP (MOIP (Media over Internet Protocol) → SIGNAL MAP): every flow of the Tap and what feeds it, from the origins on the left to the
 * outputs on the right, from GET /api/graph (Ward-Beck-Audio-Tap apps/mxl/src/graph.rs), as the SIGNAL MAP sheet of
 * the SCHEMATIC on its own desk.
 *
 * Why: XTM (Ward-Beck XTM console) #25 / #107: the user must see where each signal comes from, and a fault upstream must show one time, at
 * its root, not on each flow below it. The Tap folds the faults (faults.rs); this view only shows them. The map is a
 * full-page drawing like the schematics (user, 2026-12-13: "this signal map should be in the documentation AND should
 * be a full page experience like the schematics"): the whole window, wheel or pinch to zoom, drag to pan,
 * double-click to fit, CLOSE or the Escape key to go back, and a PDF (Portable Document Format) of the sheet.
 *
 * Why a separate file: app.ts builds this view on its first show (mountLazy). It is the schematic desk pinned to one
 * sheet (schematic-view.ts SchematicPin), plus the live fault alarm over it.
 *
 * - The sheet (schematic-signal-map.ts) draws the columns, the turret boxes and the marked root faults; graph-layout.ts
 *   gives their places (no DOM (Document Object Model): tools/check-graph-layout.mjs tests it).
 * - The desk polls /api/graph only while the view shows, and hands each answer here: the first root fault is a yellow
 *   dot alarm over the sheet (`faults[0]`, and the count when there are more). One poll serves both.
 * - DOCUMENTATION pressed here opens the full schematic set on the same sheet (schematic-sheet-list.ts SHEET_OF).
 */
import { setDotAlarm, clearDotAlarm } from './xtm/lib/dot-name';
import { SchematicView } from './schematic-view';
import { alarmText, type MapReply } from './graph-layout';

/** Characters of the alarm. Why: two lines of big yellow letters fit over the corner of the sheet. */
const ALARM_COLUMNS = 18;

/**
 * The view of SIGNAL MAP: the desk on the SIGNAL MAP sheet, and the fault alarm over it.
 *
 * Why: the XTM shows this view under MOIP → SIGNAL MAP.
 */
export class GraphView {
  constructor(private element: HTMLElement) {}

  /** Builds the desk pinned to the SIGNAL MAP sheet and the alarm that its answers light. Why: app.ts calls it once. */
  build(): this {
    const desk = document.createElement('div');
    desk.className = 'sm-desk';
    const alarm = document.createElement('div');
    alarm.className = 'sm-alarm';
    this.element.append(desk, alarm);
    new SchematicView(desk, null, {
      sheet: 'signalmap', view: 'signalmap',
      // No answer: the sheet itself says /api/graph is not answering, so the alarm only carries faults.
      onData: (reply) => {
        const mapReply = reply as MapReply | null, faults = mapReply?.faults ?? [];
        if (faults.length) setDotAlarm(alarm, alarmText(faults, mapReply!.nodes ?? []), ALARM_COLUMNS); else clearDotAlarm(alarm);
      },
    }).build();
    return this;
  }
}
