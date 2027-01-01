/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The questions of the ASSETS face to the Ward-Beck Audio Tap: one way to read, one way to act.
 *
 * Why a separate file: every panel asks the same way, through tapBase() and nothing else (the rule of the face in the
 * Audio Tap's docs/PAM-DESIGN.md, section 8). A GET reads; a POST is sent only from a click. A token, when a
 * privileged action needs one, goes with that one request and is kept nowhere.
 */
import { tapBase } from '../../src/core/tap-base';

/** What the Tap answered. status 0: no Tap. error '': it did as asked. */
export interface Answer<Body> { status: number; body: Body; error: string }

/** The words of an answer that is not a yes. */
function failureWords(status: number, body: unknown): string {
  const said = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const words = said.error ?? said.refused;
  return typeof words === 'string' && words ? words : `THE TAP ANSWERED ${status}`;
}

async function answerOf<Body>(request: Promise<Response>): Promise<Answer<Body>> {
  try {
    const response = await request;
    const body: unknown = await response.json().catch(() => ({}));
    return { status: response.status, body: body as Body, error: response.ok ? '' : failureWords(response.status, body) };
  } catch {
    return { status: 0, body: {} as Body, error: 'NO TAP' };
  }
}

/** Reads from the Tap. */
export function ask<Body>(path: string): Promise<Answer<Body>> {
  return answerOf<Body>(fetch(`${tapBase()}${path}`, { cache: 'no-store' }));
}

/** Acts on the Tap. Why the token is an argument: the caller asks a person for it each time, and nothing here keeps it. */
export function send<Body>(path: string, body: Record<string, unknown>, token = ''): Promise<Answer<Body>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return answerOf<Body>(fetch(`${tapBase()}${path}`, { method: 'POST', headers, body: JSON.stringify(body) }));
}

/** The address of a picture or a file of the Tap, for an element that loads it by itself. */
export const addressOf = (path: string): string => `${tapBase()}${path}`;
