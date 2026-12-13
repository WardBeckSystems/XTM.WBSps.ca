/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The order of the MXL SHARED MEMORY lane on the DMF tab: every MXL DOMAIN card on the first rack (issue #60).
 *
 * Why a separate file: pipeline-graph.ts draws the lane. This file only gives the order and the rack-edge rule, so
 * that tools/check-pipeline-domains.mjs can test them without a DOM.
 *
 * Why: the domain of the TAP can have 330 flows. In domain order, its flows fill the ten modules of DMF 1, and the
 * next domains start on DMF 2. The owner asked why the second domain was not visible (product review 2.6, S8).
 */

/**
 * Moves the domain cards (hubs) to the start of the lane, max. `room` of them. The flows keep their order.
 *
 * Why: each domain card takes one module. When all cards come first, DMF 1 shows each domain. A hub after the first
 * `room` stays before its own flows (the old order), so that the cards alone never push the rack past ten modules.
 *
 * @param lane The lane in domain order: a hub, then its flows, then the next hub.
 * @param room The number of modules on DMF 1 that the domain cards can use.
 */
export function domainCardsFirst<T extends { hub?: boolean }>(lane: readonly T[], room: number): T[] {
  const first = lane.filter((n) => n.hub).slice(0, Math.max(1, room));
  const keep = new Set(first);
  return [...first, ...lane.filter((n) => !keep.has(n))];
}

/**
 * Tells if a group of cards must start on the next rack, so that the rack edge does not cut it.
 *
 * Why: a group of similar names stays together (user, 2026-12-11). A group that starts in the last module of a rack,
 * after other cards, and does not fit in that module goes to the first module of the next rack.
 *
 * @param col The module of the whole drawing where the group starts (0 = the first module).
 * @param perRack The number of modules in a rack (PER_RACK).
 * @param y The top of the group in its module.
 * @param top The top of the first card in an empty module.
 * @param need The height of the group.
 * @param limit The lowest y that a card can use.
 */
export function startsNextRack(col: number, perRack: number, y: number, top: number, need: number, limit: number): boolean {
  return (col + 1) % perRack === 0 && y > top && y + need > limit;
}
