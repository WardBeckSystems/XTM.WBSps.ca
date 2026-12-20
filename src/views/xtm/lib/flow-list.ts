/**
 * Tells a picker's list of flows from other long lists, without loading the POOL MANAGER.
 * Why: dot-select.ts asks this on every long list; the POOL MANAGER (pool-manager.ts) loads only when one opens,
 * so it stays out of the launch JS (performance budget mainJsKB, #100).
 */
import type { DotChoice } from './dot-select';

/** Gives the flow id in a picker's value. Why: the router writes a flow as "mxl:<id>" and "rxs:mxl:<id>". */
export const idOf = (value: string): string => value.replace(/^rxs:/, '').replace(/^mxl:/, '');
/** Tells if a list is a list of flows (three or more). Why: long lists of carts, keys or controls are not streams. */
export const isFlowList = (choices: DotChoice[]): boolean =>
  choices.filter((choice) => /^wbs-|^[0-9a-f]{8}-[0-9a-f]{4}-/.test(idOf(choice.value)) || /^(rxs:|mxl:)/.test(choice.value)).length >= 3;
