/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Vite entry of the Ward-Beck Systems XTM-4 page: it loads the CSS (Cascading Style Sheets) and gives initApp to the page.
 *
 * Why: Vite needs one entry module. This file is separate from app.ts so that the CSS import and the
 * Local Network Access patch run before any other module code.
 * Used by: vite.config.ts (the build entry).
 */

import '../css/xtm.css';
import { installLocalNetworkFetch } from './core/local-network';
import { initialiseApplication } from './app';

// Install the patch before any module polls the TAP on localhost (Chrome Local Network Access).
installLocalNetworkFetch();

// When the document is not "loading", put initApp on window for the page bootstrap. While it loads, do nothing.
if (document.readyState === 'loading') {
} else {
  window.initApp = initialiseApplication;
}
