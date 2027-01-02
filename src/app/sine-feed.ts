/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the sine tone of the generators (SUB MODULE - Generators.WBSps.ca/web/dsp/sine).
 *
 * Why: the audio analyzer measures with that tone, and a module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the repository is.
 *
 * Used by: SUB MODULE - Norcy-Analyzer.WBSps.ca/web/instrument.ts.
 */
export { startSineTone } from '../../SUB MODULE - Generators.WBSps.ca/web/dsp/sine';
