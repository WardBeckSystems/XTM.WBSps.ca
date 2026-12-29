/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 3 of 16: the channel bank keys on the bar.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 */

import { bankKeyLabel, bankTo, BANKS, bankLabel } from '../../../SUB MODULE - Channels.WBSps.ca/web/channels';
import { openDotMenu } from '../../views/xtm/lib/dot-select';
import { bankPage } from './view-catalogue';
import type { Switcher } from './context';

/** Makes the channel bank keys on the bar. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildBankKeys(switcher: Switcher): void {
  const { trigger } = switcher;
  // FADER ROUTE and FADERS stacked: the channel banks as keys on the bar, beside the view's name (user, 2026-12-10: "when
  // this pair of modules are stacked, the footer should show the channel banks 1-8 as buttons"), the bank on screen lit
  const banksElement = document.createElement('div');
  banksElement.className = 'footer-banks';
  banksElement.hidden = true;
  banksElement.setAttribute('role', 'group');
  banksElement.setAttribute('aria-label', 'Console channel banks');
  // 16 banks since the console is 128 wide (#146): BACK · the bank(s) on screen · NEXT, a click on the bank gives the
  // list of all of them (setting-rings), not 16 keys on the bar
  banksElement.innerHTML = '<button type="button" class="footer-view-btn footer-bank-key" data-bank-step="-1" title="BACK: the bank before">BACK</button>'
    + '<button type="button" class="footer-view-btn footer-bank-key active" data-bank-pick aria-haspopup="listbox" title="CHANNELS: the bank on screen; click for the list"><span class="footer-view-led lit-green"></span><span class="footer-bank-on">1-8</span></button>'
    + '<button type="button" class="footer-view-btn footer-bank-key" data-bank-step="1" title="NEXT: the bank after">NEXT</button>';
  trigger?.after(banksElement);
  /** the banks lit on the bar: every bank on the console's tab (a tall rack may hold two) */
  let litBanks: number[] = [0];
  const showLit = (lit: number[]) => {
    litBanks = lit.length ? lit : [0];
    const label = litBanks.map(bankKeyLabel).join(' · ');
    const on = banksElement.querySelector<HTMLElement>('.footer-bank-on');
    if (on && on.textContent !== label) on.textContent = label;
  };
  const goBank = (bank: number) => {
    showLit([bank]); // the bank lit at once, the banking after that paint (#75)
    switcher.switchSoon('bank', () => bankTo(bank));
  };
  banksElement.addEventListener('click', (clickEvent) => {
    const key = (clickEvent.target as Element).closest<HTMLElement>('[data-bank-step], [data-bank-pick]');
    if (!key) return;
    clickEvent.preventDefault(); clickEvent.stopPropagation();
    if (key.dataset.bankStep) {
      const direction = +key.dataset.bankStep;
      const from = direction > 0 ? litBanks[litBanks.length - 1]! : litBanks[0]!;
      goBank((from + direction + BANKS) % BANKS);
      return;
    }
    openDotMenu(key, Array.from({ length: BANKS }, (_, bank) => ({ value: String(bank), label: bankKeyLabel(bank), title: `CHANNELS ${bankLabel(bank)}: both console buckets to this bank` })),
      String(litBanks[0]), (value) => goBank(+value), banksElement, 'Console channel banks');
  });
  window.addEventListener('xtm-bank-names', () => showLit(litBanks)); // a bank renamed on an M470B
  function paintBanks(show: boolean): void {
    const was = banksElement.hidden;
    banksElement.hidden = !show;
    showLit(show ? Array.from({ length: BANKS }, (_, bank) => bank).filter((bank) => bankPage(switcher.firstRack, bank) === switcher.firstPage) : [switcher.consoleBank]);
    if (was !== banksElement.hidden && switcher.bar) switcher.fitSoon(); // the bar's row changed width
  }
  switcher.paintBanks = paintBanks;
}
