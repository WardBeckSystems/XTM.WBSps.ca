/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Blocks that another view puts on the LOGIC canvas: the TO LOGIC key of the TOUCH PANEL BUILDER.
 *
 * Why a separate file: Blockly is big and loads only when LOGIC shows. This file holds the blocks until then and does
 * not import Blockly. Used by: SUB MODULE - Touch-Panel-Builder.WBSps.ca/web/index.ts, index.ts (it takes them).
 */

/** The blocks that wait, as Blockly JSON (JavaScript Object Notation). */
const waiting: object[] = [];
/** Keeps the blocks for the canvas and opens LOGIC. */
export function blocksToLogic(blocks: object[]): void {
  waiting.push(...blocks);
  location.hash = 'logic';
}
/** Gives the blocks that wait, one time. Why: the LOGIC view puts them on the open program. */
export const takeBlocks = (): object[] => waiting.splice(0);
