/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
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
