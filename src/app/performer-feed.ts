/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the names of the performers (SUB MODULE - Performers.WBSps.ca/web/store.ts).
 *
 * Why: an intercom turret shows who has the microphone, and a module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the repository is.
 *
 * Used by: SUB MODULE - COMS.WBSps.ca/web/panels/turret-panel.ts, and SUB MODULE - Lab-Bench.WBSps.ca/web/lab-spectrum.ts.
 */
import { carriersOf, markOf, type Carrier } from '../../SUB MODULE - Performers.WBSps.ca/web/spectrum';
import { groups } from '../../SUB MODULE - Performers.WBSps.ca/web/store';

export { CHANGED as CARRIERS_CHANGED, keepSpeaker, performerOfMicrophone } from '../../SUB MODULE - Performers.WBSps.ca/web/store';

/** The frequency of each microphone and in-ear of the performers, the lowest first, with the colour of its group. */
export const performerCarriers = (): (Carrier & { colour: string })[] => carriersOf(groups(), []).map((carrier) => ({ ...carrier, colour: markOf(carrier.slot).colour }));
