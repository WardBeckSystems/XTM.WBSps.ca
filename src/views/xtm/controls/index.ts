/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The index of the controls and hardware panels of the XTM (Ward-Beck XTM console) shell:
 * - The Ward-Beck Systems M405 rotary knobs and filters.
 * - The McCurdy extended-range attenuator, range switch and dual-knob assembly.
 * - The McCurdy chrome bat-handle toggle switch.
 * - The McCurdy dual-channel centre section (knob, toggle below the knob, range switch).
 * - The 1/4" patch-bay jacks and the hardware markings.
 * - The MONITOR level knob (it shows while the Audio Tap is online).
 *
 * Why: the shell imports all controls from one path. Each control has its own file.
 */

export * from './wbs-m405-knob';
export * from './wbs-m405-filter';
export * from './mccurdy-attenuator';
export * from './mccurdy-range-switch';
export * from './mccurdy-dual-knobs';
export * from './mccurdy-toggle-switch';
export * from './mccurdy-dual-channel-center';
export * from './mccurdy-jacks';
export * from './monitor-knob';
