/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the M475A wheel drawing (SUB MODULE - Monitor.WBSps.ca/web/headphones-module.ts, `wheelArt`).
 *
 * Why: other module faces draw the same wheel (the STREAM DECK PAGES wheel and its knobs). A module does not import
 * another module (docs/DOCUMENTATION.md §4). Each face imports the wheel from this file. Only this file knows where
 * the Monitor repository is.
 *
 * Used by: SUB MODULE - Stream-Deck.WBSps.ca/web/index.ts.
 */

// From the file of the wheel, not from the repository's index: the index carries the whole MONITOR view, which loads with
// its first show (#100).
export { wheelArt } from '../../SUB MODULE - Monitor.WBSps.ca/web/wheel';
