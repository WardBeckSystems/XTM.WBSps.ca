/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The sheets of the SCHEMATIC after the signal flow: the public entry of the sheet files.
 *
 * Why: the user asked for them (user, 2026-12-08: "there should be a page two that explains all the routing for the
 * mixer racks", "each rack should get a … page", "the intercome needs a page as well", "think big architectural", "all
 * buttons all API (Application Programming Interface) calls should be drawn as dotted url lines … like an external control", "all level values should be
 * drawn as an api external control … knobs, values and so on").
 * Why a separate file: the sheets are in one file for each job. This file re-exports them, so that schematic-view.ts
 * and schematic-sheet-list.ts import from one place.
 *
 * The sheets:
 * - MIXER ROUTING (schematic-routing.ts): each mixer rack is a block, with the flows that it takes on its left and
 *   the flows that it makes on its right. A flow that one rack makes and another rack takes is a wire between them.
 *   The other flows come from and go to the AoIP NETWORK rails. Each block connects to the EXTERNAL CONTROL bus by
 *   its URL (Uniform Resource Locator).
 * - One sheet for each rack (schematic-racks.ts, drawn by schematic-mixer.ts), drawn as a console:
 *   - Each channel is a strip. Its input drops from the AoIP NETWORK rail.
 *   - Each control is in the signal line: knob = a pot with its wiper at its setting, key = a switch open or closed,
 *     selector = its value in a box.
 *   - The summing buses go across the foot, with an assign switch at each crossing.
 *   - The masters are on the right, each to its VU (Volume Unit) and its output flow.
 *   - EXTERNAL CONTROL: the API, drawn as a Ward-Beck drawing draws an external control: a dotted line. The bus
 *     across the top is the URL (GET for the status, POST to set). The dotted drop of each strip carries its POST body
 *     (`{ch: 3}`). A dotted link goes to the actuator of each control, with its JSON (JavaScript Object Notation) key and its value beside it.
 *   - The drawing shows what the TAP said, live.
 * - INTERCOM (schematic-intercom.ts): the crosspoint matrix. Sources go across and destinations go down, with a
 *   switch at each crosspoint (closed when routed, with its level). The receivers go into the rows and the
 *   destinations go out to their flows. The stations and the IFBs are strips. Each one is a dotted external control.
 * - SIGNAL MAP (schematic-signal-map.ts): every flow of the Tap and what feeds it, origins left, outputs right, the
 *   root faults marked (GET /api/graph). MOIP (Media over Internet Protocol) → SIGNAL MAP shows this sheet too.
 * - INPUT LIST, OUTPUT LIST and LOGIC (schematic-lists.ts).
 */

export { DAEMON_URL } from './schematic-ink';
export { vuFace, mixer, type Control as Ctl, type Assign, type Strip, type Bus, type PlanMap, type TalkRow, type PatchCell, type Mixer, type Drawn } from './schematic-mixer';
export { fadersMixer, summingMixer, premixMixer, podsMixer, a566Mixer, insertsMixer, recorderMixer, placeMixer } from './schematic-racks';
export { intercom, intercomStations } from './schematic-intercom';
export { positionTaped as posTaped, rackIO, routing, type RackIO } from './schematic-routing';
export { inputList, outputList, logicSheet, type RouterIO, type LogicCard } from './schematic-lists';
export { signalMap } from './schematic-signal-map';
