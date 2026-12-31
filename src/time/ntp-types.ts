/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The types of the time check: the time stamps, the receipt of one check, and a receipt dot on the clock.
 *
 * Why: the NTP (Network Time Protocol) service and the clock window share these types. A separate file, so that each can import the types
 * without the code.
 *
 * Used by: ntp-service.ts, ntp-receipts.ts, the dBFS scope (Loudness.WBSps.ca ntp-dots.ts, ntp-receipt-card.ts).
 */

/** The four time stamps of one HTTP (HyperText Transfer Protocol) check (milliseconds). Why: the card shows what the page measured. */
export interface NtpTimestampLedger {
  clientSentAt: number;  // T1: the time the page sent the request (milliseconds)
  serverReceivedAt: number;  // T2: the server time of the Date header (milliseconds, whole seconds)
  serverSentAt: number;  // T3: the same as T2 (a Date header has one time)
  clientReceivedAt: number;  // T4: the time the page received the response (milliseconds)
}

/** LOCKED: chrony on the Tap is synchronized. UNSYNCED: it is not. COARSE: an HTTP Date header (1 s). */
export type NtpStatus = 'LOCKED' | 'UNSYNCED' | 'COARSE';

/** The receipt of one real time answer. Why: the clock window and the scope show the receipts and their details. */
export interface NtpReceipt {
  id: string;                     // "<server>@<milliseconds since epoch>": the same answer has the same id
  timestamp: number;              // the time of the answer (milliseconds since epoch)
  server: string;                 // the server that answered, for example "173.206.97.100" or the page host
  serverName: string;             // "NRC-CNRC, Ottawa" for an NRC (National Research Council Canada time service) server, else the server
  nrc: boolean;                   // true when the server is an NRC-CNRC server
  stratum: number | null;         // the NTP stratum; null for an HTTP check
  referenceId: string | null;     // the reference id of the server, when the Tap knows it
  offsetMilliseconds: number | null;        // the offset of the clock (milliseconds, + or -)
  roundTripDelayMilliseconds: number | null; // the network round trip (milliseconds)
  jitterMilliseconds: number | null;        // the jitter (milliseconds)
  precision: string;              // 'chrony' or `±500 ms` (the on-screen text)
  protocol: string;               // 'NTP, by chrony on the Tap' or 'HTTP Date header (1 s)'
  status: NtpStatus;
  isoUtc: string;                 // ISO (International Organization for Standardization) 8601, UTC (Coordinated Universal Time)
  isoLocal: string;               // local time
  ledger?: NtpTimestampLedger;    // only an HTTP check has its own time stamps
  syncSource: 'tap' | 'http-date';
}

/** A receipt drawn as a dot on the clock, with its position, size and age (s). Why: the user can point at a dot to see its receipt. */
export interface VisibleNtpDot {
  receipt: NtpReceipt;
  horizontalPosition: number;
  verticalPosition: number;
  radius: number;
  ageSeconds: number;
}
