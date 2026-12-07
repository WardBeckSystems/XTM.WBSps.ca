/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
import { peakSensTrim } from "./state";

export function setPeakTrim(trimDb: f64): void {
  peakSensTrim = trimDb;
}
