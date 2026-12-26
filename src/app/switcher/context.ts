/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, the shared context: what the parts of the switcher share.
 *
 * Why: the parts are in their own files; this is the one object that they all read and write.
 */

import type { LowerUnitMode } from './view-table';

export type Slot = [LowerUnitMode, number];
export type Row = 'a' | 'b' | 'l' | 'm';

/** What the parts of initialiseLowerUnitSwitcher share: the keys, what each rack shows and the calls between parts. */
export interface Switcher {
  stepRackNow: (direction: 1 | -1) => void;
  menu: HTMLElement | null;
  trigger: HTMLElement | null;
  currentName: HTMLElement | null;
  all: () => HTMLElement[];
  currentMode: LowerUnitMode;
  currentPage: number;
  firstRack: LowerUnitMode;
  firstPage: number;
  sideAlone: boolean;
  beforeSettings: [LowerUnitMode, number];
  firstBefore: [LowerUnitMode, number];
  secondBefore: [LowerUnitMode, number];
  secondRack: LowerUnitMode;
  secondPage: number;
  consoleBank: number;
  bankLead: number | null;
  leadIf: (view: LowerUnitMode, page: number) => void;
  topRightRack: LowerUnitMode;
  topRightPage: number;
  topLeftRack: LowerUnitMode;
  topLeftPage: number;
  FILL: [LowerUnitMode, LowerUnitMode][];
  extra: Record<'a' | 'b', Slot>[];
  segmentCount: number;
  slotOf: (segment: number, row: Row) => Slot;
  setSlot: (segment: number, row: "a" | "b", slot: Slot) => void;
  fillSegments: (count: number) => void;
  place: (segment: number, row: "a" | "b", slot: Slot) => void;
  pageOf: (key: HTMLElement) => number;
  setTab: number;
  tabId: (view: LowerUnitMode, page: number) => string;
  tabPage: (view: string, id: string) => number | null;
  tabPending: Partial<Record<'main' | 'a' | 'b' | 'l' | 'm', [string, string]>>;
  paintBanks: (show: boolean) => void;
  groups: HTMLElement[];
  openGroup: (group: HTMLElement | null) => void;
  remember: (group: HTMLElement, key: HTMLElement) => void;
  lastKey: (group: HTMLElement, keys: HTMLElement[]) => HTMLElement | undefined;
  showList: (group: HTMLElement) => void;
  focusGroupKey: (clickEvent: MouseEvent, key: HTMLElement) => void;
  pageFor: (view: string, page: number) => number;
  isOpen: () => boolean;
  setOpen: (open: boolean) => void;
  bar: HTMLElement | null;
  isInline: () => boolean;
  barSignature: string;
  barWidth: number;
  fitSoon: () => void;
  wantPage: number;
  secondFromAddress: boolean;
  banking: boolean;
  settingMode: number;
  addressDue: string | null;
  userSwitch: number;
  hashNow: () => string;
  addressSoon: (want: string) => void;
  switchSoon: (kind: string, job: () => void) => void;
  lightNow: (key: HTMLElement, second: boolean) => void;
  leftOut: (view: LowerUnitMode) => boolean;
  setMode: (mode: LowerUnitMode, page?: number, asked?: boolean) => void;
  setTopRight: (view: LowerUnitMode, page: number) => void;
  setTopLeft: (view: LowerUnitMode, page: number) => void;
  putCorner: (corner: "l" | "m", view: LowerUnitMode, page: number) => void;
  putSecond: (view: LowerUnitMode, page: number) => void;
  sides: HTMLElement[];
  makeSide: (row: Row, segment: number) => HTMLDivElement;
  apkGrid: (starts: number[], three?: boolean, meters?: boolean, pod?: boolean) => void;
  paintSides: () => void;
  tabWanted: string;
  fromHash: () => LowerUnitMode;
}
