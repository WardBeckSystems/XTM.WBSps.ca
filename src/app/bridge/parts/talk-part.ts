/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The part `talk` of a meter bridge: the TALK row of the intercom (XTM (Ward-Beck XTM console) issues 435 and 454).
 *
 * It is the COMS module's `mountTalkRow`, the same code as the row of the footer (src/app/talk-row.ts): shared, not
 * copied. Why in the shell: a module does not import another module; only the shell knows where each repository is.
 * Why a file of its own: a member build that does not name the part leaves this file and the COMS code out.
 */
import { mountTalkRow } from '../../../../SUB MODULE - COMS.WBSps.ca/web/talk-row';
import '../../../../css/components/talk-row.css';
import type { MountPart } from '../bridge-parts';

/** The part `talk`. */
export const mountTalk: MountPart = (host) => mountTalkRow(host);
