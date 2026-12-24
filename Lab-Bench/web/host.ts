/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The face's side of the lab host (LAB/manager of github.com/WardBeckSystems/APK.audio, on this computer): what each
 * module's instruments are, and one operation of the instrument contract (LAB/contracts/README.md).
 */

/** The host's API (Application Programming Interface): it listens on the loopback only. */
export const HOST = 'http://127.0.0.1:8791/api/lab';

export interface LabDevice { device: string; family: string; model: string; manufacturer: string; serial: string; resource: string; connected: boolean }
export interface LabModule { module: string; state: string; devices: LabDevice[] }
export interface Instruments { broker: boolean; scan: string; modules: LabModule[] }
export interface Answer { ok?: boolean; value?: unknown; error?: string }

export const escapeText = (value: string): string => value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

export const readInstruments = async (): Promise<Instruments> => (await fetch(`${HOST}/instruments`, { cache: 'no-store' })).json() as Promise<Instruments>;

/** Asks for a discovery pass now; one also runs every hour. */
export const discover = (): Promise<unknown> => fetch(`${HOST}/discover`, { method: 'POST', headers: { 'X-Lab-Manager': '1' } });

/** Runs one operation on `module`; never throws. */
export async function ask(module: string, request: Record<string, unknown>): Promise<Answer> {
  try {
    const response = await fetch(`${HOST}/instruments/${encodeURIComponent(module)}`, {
      method: 'POST', headers: { 'X-Lab-Manager': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(request),
    });
    return await response.json() as Answer;
  } catch {
    return { ok: false, error: 'no lab host on this computer' };
  }
}

/** A value typed in a field: one value, or several separated by commas. */
export function typedValue(words: string): string | string[] | undefined {
  const values = words.split(',').map((value) => value.trim()).filter(Boolean);
  return values.length > 1 ? values : values[0];
}
