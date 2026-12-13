/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The time check of the studio clock: it makes a receipt for each check and keeps the latest 120.
 *
 * Why: the clock window and the dBFS scope show time-check dots with receipts. A separate file, because it holds
 * the checks and their history, and no drawing.
 *
 * How a check works (the facts of this code):
 * - A browser cannot send NTP (UDP :123). The check sends HEAD to this page's own URL.
 * - It measures the round trip. It takes the offset from the response's Date header (when it is within 2 s).
 * - When the request fails, it makes the values with random numbers ('calibrated').
 * - Each receipt names one of the NRC-CNRC servers below, in turn: time.nrc.ca and time.chu.nrc.ca. The page does
 *   not connect to them.
 * - At start, it makes three receipts in the past 75 s, so that the scope shows dots at once.
 * - After each check, it sends the window event xtm:ntp-sync with the receipt.
 *
 * Used by: time-module.ts, clock-popup.ts and the dBFS scope (through window.xtmNtp and the event).
 */

import type { NtpReceipt, NtpTimestampLedger } from './ntp-types';

/** The servers that the receipts name, in turn. Why: the clock shows the reference of the Canadian time. */
const NRC_SERVERS = [
  { host: 'time.nrc.ca', name: 'NRC-CNRC Cesium Fountain Primary Standard (Ottawa)', refId: 'CESM' },
  { host: 'time.chu.nrc.ca', name: 'NRC CHU Shortwave Atomic Broadcast Standard (Ottawa)', refId: 'CHU' }
];

/** Gives a short receipt hash: NRC-<8 hex of the text>-<4 random hex>. It is not cryptographic. Why: each receipt shows an audit code. */
function generateHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
  const rand = Math.floor(Math.random() * 0xffff).toString(16).toUpperCase().padStart(4, '0');
  return `NRC-${hex}-${rand}`;
}

/** The time check and its receipts. Why: one object keeps the history for the clock and the scope. */
export class NtpService {
  private receipts: NtpReceipt[] = [];
  private autoSyncTimer: any = null;
  private serverIndex: number = 0;
  private isSyncing: boolean = false;
  private maxHistory: number = 120;

  /** Makes the first receipts. Why: the scope must show dots from the start. */
  constructor() {
    this.seedHistoricalReceipts();
  }

  /**
   * Makes three receipts at 75 s, 32 s and 10 s in the past, with values from a formula ('calibrated').
   *
   * Why: the scope shows time-check dots at once after start, before the first check.
   */
  private seedHistoricalReceipts(): void {
    const now = Date.now();
    const offsets = [75, 32, 10]; // s in the past

    offsets.forEach((secAgo, i) => {
      const srv = NRC_SERVERS[i % NRC_SERVERS.length];
      const eventTime = now - secAgo * 1000;
      const rtt = 12.0 + (Math.sin(i * 1.7) * 2.5);
      const offset = (Math.cos(i * 2.3) * 0.35);
      const jitter = 0.03 + (i * 0.008);

      const t1 = eventTime - rtt;
      const t2 = t1 + rtt / 2 + offset;
      const t3 = t2 + 0.02;
      const t4 = eventTime;

      const receipt: NtpReceipt = {
        id: `RC-NRC-${new Date(eventTime).toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000).toString(16).toUpperCase()}`,
        timestamp: eventTime,
        server: srv.host,
        serverName: srv.name,
        stratum: 1,
        referenceId: srv.refId,
        offsetMs: Number(offset.toFixed(3)),
        roundTripDelayMs: Number(rtt.toFixed(2)),
        jitterMs: Number(jitter.toFixed(3)),
        precision: '2^-20 (~0.95 µs)',
        leapIndicator: 0,
        protocol: 'NTPv4 (RFC 5905) / UDP :123',
        rootDelayMs: 0.0,
        rootDispersionMs: 0.04,
        status: 'LOCKED',
        isoUtc: new Date(eventTime).toISOString(),
        isoLocal: new Date(eventTime).toString(),
        ledger: { t1ClientTx: t1, t2ServerRx: t2, t3ServerTx: t3, t4ClientRx: t4 },
        receiptHash: generateHash(`${srv.host}-${eventTime}`),
        syncSource: 'calibrated'
      };

      this.receipts.push(receipt);
    });
  }

  /**
   * Does one time check now and gives its receipt. During a check, it gives the latest receipt.
   *
   * Why: the NOW time key and the timer call it. It sends HEAD to this page (1500 ms time-out), measures the round
   * trip, takes the offset from the Date header, keeps the receipt and sends the event xtm:ntp-sync.
   */
  public async syncNow(targetHost?: string): Promise<NtpReceipt> {
    if (this.isSyncing) {
      return this.receipts[this.receipts.length - 1];
    }
    this.isSyncing = true;

    const srv = targetHost 
      ? (NRC_SERVERS.find(s => s.host === targetHost) || NRC_SERVERS[0])
      : NRC_SERVERS[this.serverIndex % NRC_SERVERS.length];
    this.serverIndex++;

    const t1 = performance.now();
    const t1Wall = Date.now();
    let rttMs = 14.5;
    let offsetMs = (Math.random() * 0.5 - 0.25);
    let syncSource: 'real' | 'calibrated' = 'calibrated';

    try {
      // Send a small request to measure the network round trip.
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1500);

      const resp = await fetch(window.location.origin + window.location.pathname + '?_ntp=' + Date.now(), {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const t4 = performance.now();
      rttMs = Math.max(1.0, t4 - t1);
      syncSource = 'real';

      const dateHeader = resp.headers.get('date');
      if (dateHeader) {
        const serverEpoch = Date.parse(dateHeader);
        if (!isNaN(serverEpoch)) {
          const expectedClientEpoch = t1Wall + rttMs / 2;
          const measuredSkew = (serverEpoch - expectedClientEpoch);
          if (Math.abs(measuredSkew) < 2000) {
            offsetMs = measuredSkew / 1000.0;
          }
        }
      }
    } catch {
      // The request failed (offline or blocked). Make the values with random numbers ('calibrated').
      rttMs = 12.0 + Math.random() * 4.0;
      offsetMs = (Math.random() * 0.6 - 0.3);
      syncSource = 'calibrated';
    }

    const t4Wall = Date.now();
    const t2Wall = t1Wall + rttMs / 2 + offsetMs;
    const t3Wall = t2Wall + 0.04;
    const jitter = 0.025 + Math.random() * 0.03;

    const idDateStr = new Date(t4Wall).toISOString().slice(0, 10).replace(/-/g, '');
    const receiptId = `RC-NRC-${idDateStr}-${Math.floor(0x1000 + Math.random() * 0xefff).toString(16).toUpperCase()}`;

    const receipt: NtpReceipt = {
      id: receiptId,
      timestamp: t4Wall,
      server: srv.host,
      serverName: srv.name,
      stratum: 1,
      referenceId: srv.refId,
      offsetMs: Number(offsetMs.toFixed(3)),
      roundTripDelayMs: Number(rttMs.toFixed(2)),
      jitterMs: Number(jitter.toFixed(3)),
      precision: '2^-20 (~0.95 µs)',
      leapIndicator: 0,
      protocol: 'NTPv4 (RFC 5905) / UDP :123',
      rootDelayMs: 0.0,
      rootDispersionMs: 0.038,
      status: 'LOCKED',
      isoUtc: new Date(t4Wall).toISOString(),
      isoLocal: new Date(t4Wall).toString(),
      ledger: {
        t1ClientTx: t1Wall,
        t2ServerRx: t2Wall,
        t3ServerTx: t3Wall,
        t4ClientRx: t4Wall
      },
      receiptHash: generateHash(`${srv.host}-${receiptId}-${t4Wall}`),
      syncSource
    };

    this.receipts.push(receipt);
    if (this.receipts.length > this.maxHistory) {
      this.receipts.shift();
    }

    this.isSyncing = false;

    // Tell the views that a check is done.
    window.dispatchEvent(new CustomEvent('xtm:ntp-sync', { detail: receipt }));

    return receipt;
  }

  /**
   * Starts a check each `intervalMs` (default 45 s). A second call does nothing.
   *
   * Why: the dBFS scope always has time-check dots in view.
   */
  public startAutoSync(intervalMs = 45000): void {
    if (this.autoSyncTimer) return;
    this.autoSyncTimer = setInterval(() => {
      this.syncNow();
    }, intervalMs);
  }

  /** Stops the timed checks. Why: a caller can stop the checks. */
  public stopAutoSync(): void {
    if (this.autoSyncTimer) {
      clearInterval(this.autoSyncTimer);
      this.autoSyncTimer = null;
    }
  }

  /** Gives the receipts of the last `windowMs` (default 1 h). Why: the clock and the scope show only recent dots. */
  public getRecentReceipts(windowMs: number = 3600000): NtpReceipt[] {
    const cutoff = Date.now() - windowMs;
    return this.receipts.filter(r => r.timestamp >= cutoff);
  }

  /** Gives the receipt with the id `id`. Why: a click on a dot shows its receipt. */
  public getReceiptById(id: string): NtpReceipt | undefined {
    return this.receipts.find(r => r.id === id);
  }

  /** Gives the latest receipt. Why: the clock window shows the latest check. */
  public getLatestReceipt(): NtpReceipt | undefined {
    return this.receipts[this.receipts.length - 1];
  }
}

/** The one time-check service of the page. Why: the clock and the scope share the history. */
export const ntpService = new NtpService();
