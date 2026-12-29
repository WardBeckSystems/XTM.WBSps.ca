/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The shell's door to the router's outputs and flows (SUB MODULE - WebRouter/src): OUTPUTS, MXL_FLOW and the RouterLink type.
 *
 * Why: module faces patch to the router's outputs and read its flow ids. A module does not import another module
 * (docs/DOCUMENTATION.md §4). Only this file knows where the WebRouter repository is.
 *
 * Used by: SUB MODULE - Monitor.WBSps.ca/web/headphones-module.ts (RouterLink), SUB MODULE - Sprockets.WBSps.ca/web/kit.ts (OUTPUTS, MXL_FLOW).
 */

export { OUTPUTS, MXL_FLOW, type RouterLink } from '../../SUB MODULE - WebRouter/src';
