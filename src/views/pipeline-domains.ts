/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The order of the MXL (Media eXchange Layer) SHARED MEMORY lane on the DMF tab: every MXL DOMAIN card on the first rack (issue #60).
 *
 * Why a separate file: pipeline-graph.ts draws the lane. This file only gives the order and the rack-edge rule, so
 * that tools/check-pipeline-domains.mjs can test them without a DOM (Document Object Model).
 *
 * Why: the domain of the TAP can have 330 flows. In domain order, its flows fill the ten modules of DMF 1, and the
 * next domains start on DMF 2. The owner asked why the second domain was not visible (product review 2.6, S8).
 */

/**
 * Moves the domain cards (hubs) to the start of the lane, at most `room` of them. The flows keep their order.
 *
 * Why: each domain card takes one module. When all cards come first, DMF (Dynamic Media Facility of the EBU (European Broadcasting Union)) 1 shows each domain. A hub after the first
 * `room` stays before its own flows (the old order), so that the cards alone never push the rack past ten modules.
 *
 * Parameters:
 * - `lane`: The lane in domain order: a hub, then its flows, then the next hub.
 * - `room`: The number of modules on DMF 1 that the domain cards can use.
 */
export function domainCardsFirst<Card extends { hub?: boolean }>(lane: readonly Card[], room: number): Card[] {
  const first = lane.filter((card) => card.hub).slice(0, Math.max(1, room));
  const keep = new Set(first);
  return [...first, ...lane.filter((card) => !keep.has(card))];
}

/**
 * Tells if a group of cards must start on the next rack, so that the rack edge does not cut it.
 *
 * Why: a group of similar names stays together (user, 2026-12-11). A group that starts in the last module of a rack,
 * after other cards, and does not fit in that module goes to the first module of the next rack.
 *
 * Parameters:
 * - `column`: The module of the whole drawing where the group starts (0 = the first module).
 * - `perRack`: The number of modules in a rack (PER_RACK).
 * - `rowTop`: The top of the group in its module.
 * - `top`: The top of the first card in an empty module.
 * - `need`: The height of the group.
 * - `limit`: The lowest top that a card can use.
 */
export function startsNextRack(column: number, perRack: number, rowTop: number, top: number, need: number, limit: number): boolean {
  return (column + 1) % perRack === 0 && rowTop > top && rowTop + need > limit;
}
