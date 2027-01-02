/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The part `dark` of a meter bridge: the DARK key (XTM (Ward-Beck XTM console) issues 448 and 454).
 *
 * It is the key of the footer (`makeDarkKey`, src/app/dark-key.ts): a press gives the wireframe look, a hold of 600
 * milliseconds darkens each console window of this browser; any touch wakes.
 */
import { makeDarkKey } from '../../dark-key';
import { startScreenDark } from '../../../core/screen-dark';
import type { MountPart } from '../bridge-parts';

/** The part `dark`. */
export const mountDark: MountPart = (host) => {
  startScreenDark();
  const key = makeDarkKey(host);
  return () => key.remove();
};
