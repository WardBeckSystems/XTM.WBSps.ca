/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the C303 Captioning Modules and their C304 remotes (SUB MODULE - Captioner.WBSps.ca/web).
 *
 * Why: the INTERCOM shows them in its buckets and on its terminals, and a module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the repository is.
 *
 * Used by: SUB MODULE - COMS.WBSps.ca/web/index.ts.
 */
export { captioner, c303Html, c304Html, paint as paintCaptions, press as pressCaptions, api as captionsApiOf } from '../../SUB MODULE - Captioner.WBSps.ca/web';
