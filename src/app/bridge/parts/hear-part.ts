/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The part `hear` of a meter bridge: HEAR 1 to 4 and the loudspeaker keys A and B of the control room (XTM
 * (Ward-Beck XTM console) issues 436 and 454).
 *
 * It is the Monitor module's `mountPreselectRow`, which was made for the bridge. Why in the shell: a module does not
 * import another module. Why a file of its own: a member build that does not name the part leaves it out.
 */
import { mountPreselectRow } from '../../../../SUB MODULE - Monitor.WBSps.ca/web/preselect-row';
import type { MountPart } from '../bridge-parts';

/** The part `hear`. */
export const mountHear: MountPart = (host) => mountPreselectRow(host);
