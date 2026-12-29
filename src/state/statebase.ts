/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the STATEBASE client (SUB MODULE - Statebase.WBSps.ca/web/statebase.ts).
 *
 * Why: the app and many module faces keep names and picks in the STATEBASE of the TAP. The client is in its
 * module repository. Faces import it from this file, so that a face does not import another module
 * (docs/DOCUMENTATION.md §4).
 * Used by: app.ts, app/lower-unit-switcher.ts, modules/venue/*, modules/masking-tape.ts, SUB MODULE - WebRouter/src, and the
 * faces of Faders, A566, PLACE.STAGE and Statebase.
 */
export * from '../../SUB MODULE - Statebase.WBSps.ca/web/statebase';
