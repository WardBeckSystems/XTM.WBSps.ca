/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The types of the NTP check: the four time stamps, the receipt of one check, and a receipt dot on the clock.
 *
 * Why: the NTP service and the clock window share these types. A separate file, so that each can import the types
 * without the code.
 *
 * Used by: ntp-service.ts, clock-popup.ts.
 */

/** The four NTP time stamps of one check (ms). Why: the offset and the delay come from them. */
export interface NtpTimestampLedger {
  t1ClientTx: number;  // T1: the time the client sent the request (ms)
  t2ServerRx: number;  // T2: the time the server received the request (ms)
  t3ServerTx: number;  // T3: the time the server sent the response (ms)
  t4ClientRx: number;  // T4: the time the client received the response (ms)
}

/** The receipt of one time check. Why: the clock window shows the latest receipts and their details. */
export interface NtpReceipt {
  id: string;                     // e.g. "RC-NRC-20261122-8F3A"
  timestamp: number;              // the wall-clock time at the end of the check (ms since epoch)
  server: string;                 // e.g. "time.nrc.ca" | "time.chu.nrc.ca"
  serverName: string;             // e.g. "NRC-CNRC Primary Cesium Standard (Ottawa)"
  stratum: number;                // stratum 1 (primary atomic reference)
  referenceId: string;            // "CESM" / "NRC"
  offsetMs: number;               // the measured offset of the local clock (ms, + or -)
  roundTripDelayMs: number;       // the network round trip (ms)
  jitterMs: number;               // the dispersion / jitter (ms)
  precision: string;              // e.g. "2^-20 (~0.95 µs)"
  leapIndicator: number;          // 0 = no warning
  protocol: string;               // "NTPv4 (RFC 5905) / UDP :123"
  rootDelayMs: number;            // 0.00 ms
  rootDispersionMs: number;       // 0.04 ms
  status: 'LOCKED' | 'VERIFIED' | 'ACQUIRED';
  isoUtc: string;                 // ISO 8601, UTC
  isoLocal: string;               // ISO 8601, local time
  ledger: NtpTimestampLedger;     // the time stamps T1 to T4
  receiptHash: string;            // a hash of the receipt, for an audit
  syncSource: 'real' | 'calibrated';
}

/** A receipt drawn as a dot on the clock, with its position, size and age (s). Why: the user can point at a dot to see its receipt. */
export interface VisibleNtpDot {
  receipt: NtpReceipt;
  x: number;
  y: number;
  radius: number;
  ageSec: number;
}
