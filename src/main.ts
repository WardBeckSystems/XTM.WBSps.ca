/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Ward-Beck Systems XTM-4 Master Visualizer Suite
 * Vite Application Entrypoint
 */

import '../css/xtm.css';
import { installLocalNetworkFetch } from './core/local-network';
import { initApp } from './app';

// Before anything polls the TAP on localhost (Chrome Local Network Access).
installLocalNetworkFetch();

if (document.readyState === 'loading') {
} else {
  window.initApp = initApp;
}
