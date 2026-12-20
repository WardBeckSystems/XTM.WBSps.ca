/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The time check of the studio clock: it gets the real time receipts and keeps the latest 120.
 *
 * Why: the clock window and the dBFS scope show time-check dots with receipts. A separate file, because it holds
 * the checks and their history, and no drawing.
 *
 * How a check works (issue #95: no receipt is made up):
 * - A browser cannot send NTP (Network Time Protocol) over UDP (User Datagram Protocol) port 123. First, the check asks the Tap: GET /api/ntp gives the log of the NTP
 *   answers that chrony took. Each one becomes a receipt (ntp-receipts.ts), with its real server and values.
 * - With no Tap, the check sends HEAD to this page's own URL (Uniform Resource Locator) and takes the time from the Date header. The receipt
 *   names the page host and says COARSE (1 s steps).
 * - When both fail, there is no receipt and no dot.
 * - At start, the first check loads the Tap log, so the scope shows the past answers at once.
 * - After each check that gives a receipt, it sends the window event xtm:ntp-sync with the newest receipt.
 *
 * Used by: time-module.ts and the dBFS scope (through window.xtmNtp and the event).
 */

import type { NtpReceipt } from './ntp-types';
import { tapReceipts, httpDateReceipt } from './ntp-receipts';
import { tapBase } from '../core/tap-base';

/** The time-out of each request (milliseconds). Why: a check must not hang the NOW key. */
const TIMEOUT_MILLISECONDS = 1500;

/** Fetches `url` with a time-out. Why: both checks need the same time-out. */
async function fetchWithTimeout(url: string, requestOptions: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MILLISECONDS);
  try {
    return await fetch(url, { ...requestOptions, cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** The time check and its receipts. Why: one object keeps the history for the clock and the scope. */
export class NtpService {
  private receipts: NtpReceipt[] = [];
  private autoSyncTimer: ReturnType<typeof setInterval> | null = null;
  private isSyncing: boolean = false;
  private maximumHistory: number = 120;

  /**
   * Does one time check now and gives the newest receipt, or null when there is none. During a check, it gives the
   * latest receipt.
   *
   * Why: the NOW time key and the timer call it.
   */
  public async syncNow(): Promise<NtpReceipt | null> {
    if (this.isSyncing) return this.getLatestReceipt() ?? null;
    this.isSyncing = true;
    try {
      const receipt = (await this.fromTap()) ?? (await this.fromHttpDate());
      if (receipt) window.dispatchEvent(new CustomEvent('xtm:ntp-sync', { detail: receipt }));
      return receipt;
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Gets the NTP log of the Tap and adds the new receipts. Gives the newest, or null when the Tap is off or has none.
   *
   * Why: the Tap's chrony is the only real NTP client this page can read.
   */
  private async fromTap(): Promise<NtpReceipt | null> {
    try {
      const response = await fetchWithTimeout(`${tapBase()}/api/ntp`, { method: 'GET' });
      if (!response.ok) return null;
      const got = tapReceipts(await response.json());
      if (got.length === 0) return null;
      this.add(got);
      return got[got.length - 1];
    } catch {
      return null;
    }
  }

  /**
   * Sends HEAD to this page and makes a COARSE receipt from the Date header. Gives null when it fails.
   *
   * Why: with no Tap, the page's web server is the only clock the page can ask.
   */
  private async fromHttpDate(): Promise<NtpReceipt | null> {
    try {
      const sentAt = Date.now();
      const response = await fetchWithTimeout(`${location.origin}${location.pathname}?_ntp=${sentAt}`, { method: 'HEAD' });
      const receivedAt = Date.now();
      const serverEpoch = Date.parse(response.headers.get('date') ?? '');
      if (isNaN(serverEpoch)) return null;
      const receipt = httpDateReceipt(location.host, sentAt, receivedAt, serverEpoch);
      this.add([receipt]);
      return receipt;
    } catch {
      return null;
    }
  }

  /** Adds the receipts that are new (by id), in time order, and keeps the latest 120. Why: each check gets the whole Tap log. */
  private add(list: NtpReceipt[]): void {
    const have = new Set(this.receipts.map(receipt => receipt.id));
    for (const receipt of list) if (!have.has(receipt.id)) this.receipts.push(receipt);
    this.receipts.sort((first, second) => first.timestamp - second.timestamp);
    if (this.receipts.length > this.maximumHistory) this.receipts.splice(0, this.receipts.length - this.maximumHistory);
  }

  /**
   * Does a check now, and then each `intervalMs` (default 45 s). A second call does nothing.
   *
   * Why: the first check loads the past answers of the Tap; the timer keeps the dots up to date.
   */
  public startAutoSync(intervalMilliseconds = 45000): void {
    if (this.autoSyncTimer) return;
    void this.syncNow();
    this.autoSyncTimer = setInterval(() => { void this.syncNow(); }, intervalMilliseconds);
  }

  /** Stops the timed checks. Why: a caller can stop the checks. */
  public stopAutoSync(): void {
    if (this.autoSyncTimer) {
      clearInterval(this.autoSyncTimer);
      this.autoSyncTimer = null;
    }
  }

  /** Gives the receipts of the last `windowMs` (default 1 h). Why: the clock and the scope show only recent dots. */
  public getRecentReceipts(windowMilliseconds: number = 3600000): NtpReceipt[] {
    const cutoff = Date.now() - windowMilliseconds;
    return this.receipts.filter(receipt => receipt.timestamp >= cutoff);
  }

  /** Gives the receipt with the id `id`. Why: a click on a dot shows its receipt. */
  public getReceiptById(id: string): NtpReceipt | undefined {
    return this.receipts.find(receipt => receipt.id === id);
  }

  /** Gives the latest receipt. Why: the clock window shows the latest check. */
  public getLatestReceipt(): NtpReceipt | undefined {
    return this.receipts[this.receipts.length - 1];
  }
}

/** The one time-check service of the page. Why: the clock and the scope share the history. */
export const ntpService = new NtpService();
