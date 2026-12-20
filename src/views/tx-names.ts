/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The names and groups of the X67 transmitters (MXL67 before 2026-12-17; the COMS and router keys still say so): the user's names (kept in this browser) and the group of each flow.
 *
 * Why a separate file: the names and groups are data with their own store. data-stream-view.ts draws the
 * transmitter modules with them, and lower-unit-switcher.ts names the transmitter pages by group (txGroup, through
 * data-stream-view.ts).
 */

/** The localStorage key of the transmitter names that the user set (flow id → name). */
export const TRANSMITTER_NAMES_KEY = 'xtm.tx.names';
/** The localStorage key of the group names that the user set (yellow; user: "a new group should have a yellow option"). */
export const TRANSMITTER_GROUPS_KEY = 'xtm.tx.groups';
/** The group names that the user set. data-stream-view.ts changes and saves this object. */
export const TRANSMITTER_GROUPS: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(TRANSMITTER_GROUPS_KEY) || '{}'); } catch { return {}; } })();
/**
 * Gives the group of a transmitter: where its flow comes from. A group starts its own module.
 *
 * Why: the user asked for groups (user, 2026-12-06: "MXL67 should be by Group").
 */
export function transmitterGroup(id: string, label = ''): string {
  const what = label.replace(/^(?:MXL|X)\d+-\d+ · /, ''); // Remove its own number.
  if (/^wbs-(flow-master|network|moip|router)-/.test(id)) return 'ROUTER';
  if (id.startsWith('wbs-flow-ref-')) return 'TONES';
  if (id.startsWith('wbs-ltc-')) return 'LTC';
  if (id.startsWith('wbs-pod-')) return 'AUTOFADER';
  if (id.startsWith('wbs-premix-')) return 'PRE-MIX';
  if (id.startsWith('wbs-carts-')) return 'CARTS';
  if (id.startsWith('wbs-stage-mix')) return 'STAGE';
  if (id === 'wbs-arena-mix') return 'ARENA';
  if (id === 'wbs-stadium-mix') return 'STADIUM';
  if (id === 'wbs-studio-mix') return 'STUDIO';
  if (id === 'wbs-gathering-mix') return 'GATHERING';
  if (id === 'wbs-concerthall-mix') return 'CONCERT HALL';
  if (id === 'wbs-openfield-mix') return 'OPEN FIELD';
  if (id === 'wbs-bobsleigh-mix') return 'BOBSLEIGH';
  if (id === 'wbs-tennis-mix') return 'TENNIS';
  if (id === 'wbs-pingpong-mix') return 'PING PONG';
  if (id === 'wbs-hockey-mix') return 'HOCKEY';
  if (id === 'wbs-boxing-mix') return 'BOXING';
  if (id === 'wbs-swimming-mix') return 'SWIMMING';
  if (id === 'wbs-sports-mix') return 'SPORTS';
  if (id === 'wbs-places-mix') return 'PLACES';
  if (id === 'wbs-audience-mix') return 'STUDIO AUDIENCE';
  if (id.startsWith('wbs-faders-')) return 'FADERS';
  if (id.startsWith('wbs-sprockets')) return 'SPROCKET';
  if (id.startsWith('wbs-rack-')) return /m46[67]|m406/i.test(id) ? 'DYNAMICS' : 'FILTERS';
  if (/bit.?spitter|wbs-bits|arpeggio/i.test(`${id} ${what}`)) return 'SPITTERS';
  if (/8-channel/i.test(what)) return 'TEST';
  return (what.split(/[ ·]/)[0] || 'OTHER').toUpperCase().slice(0, 8);
}
/** The transmitter names that the user set. data-stream-view.ts changes and saves this object. */
export const TRANSMITTER_NAMES: Record<string, string> = (() => { try { return JSON.parse(localStorage.getItem(TRANSMITTER_NAMES_KEY) || '{}'); } catch { return {}; } })();
