/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * no-tap.mjs: keeps a headless Chrome of a tool away from the Audio Tap of this computer.
 *
 * Why: a page of the XTM (Ward-Beck XTM console) talks to the Tap by itself and sends commands. A list of blocked
 * addresses in one page (Network.setBlockedURLs) does not stop the page's workers, and a list with localhost and
 * 127.0.0.1 misses [::1]. The rule here is Chrome's own: it holds for each page, frame and worker, for each method and
 * for each name of this computer, before the first page loads.
 *
 * Give NO_TAP to each Chrome that a tool starts. tools/check-no-tap.mjs tries the rule and looks for a tool without it.
 */

/** The Tap, Ember+, NMOS (Networked Media Open Specifications), ST 2138 and RPC (Remote Procedure Call). */
export const TAP_PORTS = [8467, 9000, 9012, 9013, 9014, 9015, 9016, 9017];

/** The argument of Chrome that shuts these ports, whatever the host is. */
export const shutPorts = (ports) => `--host-resolver-rules=${ports.map((port) => `MAP *:${port} ~NOTFOUND`).join(',')}`;

/** The argument for each Chrome of a tool. */
export const NO_TAP = shutPorts(TAP_PORTS);
